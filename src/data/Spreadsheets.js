// Small, values-only XLSX adapter. JSZip handles the ZIP container. All text
// cells are explicitly strings, even when user input starts with "=".
import JSZip from 'jszip';
import { parseProduct } from '../domain/products.js';

const ns = 'http://schemas.openxmlformats.org/';
const main = ns + 'spreadsheetml/2006/main';
const rel = ns + 'officeDocument/2006/relationships';
const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const escape = (value) =>
  String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const col = (i) => String.fromCharCode(65 + i);
const relationships = (links) =>
  xml +
  '<Relationships xmlns="' +
  ns +
  'package/2006/relationships">' +
  links
    .map(
      ([type, target], i) =>
        '<Relationship Id="rId' + (i + 1) + '" Type="' + rel + '/' + type + '" Target="' + target + '"/>'
    )
    .join('') +
  '</Relationships>';

function worksheet(rows) {
  const cols = rows[0].map((_, i) => {
    const width = Math.min(45, Math.max(14, ...rows.slice(0, 100).map((row) => String(row[i]).length + 3)));
    return `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`;
  });
  const body = rows.map((row, y) => {
    const cells = row.map((v, x) => {
      const ref = col(x) + (y + 1);
      return typeof v === 'number'
        ? `<c r="${ref}"><v>${v}</v></c>`
        : `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escape(v)}</t></is></c>`;
    });
    return `<row r="${y + 1}">${cells.join('')}</row>`;
  });
  return (
    xml +
    `<worksheet xmlns="${main}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols.join(
      ''
    )}</cols><sheetData>${body.join('')}</sheetData><autoFilter ref="A1:${col(cols.length - 1)}${
      rows.length
    }"/></worksheet>`
  );
}

export function workbook(sheets) {
  const zip = new JSZip();
  const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const types = ['<Override PartName="/xl/workbook.xml" ContentType="' + mime + 'sheet.main+xml"/>'];
  const links = [];
  const tabs = sheets.map(({ name, rows }, i) => {
    const id = i + 1,
      path = 'worksheets/sheet' + id + '.xml';
    types.push(`<Override PartName="/xl/${path}" ContentType="${mime}worksheet+xml"/>`);
    links.push(['worksheet', path]);
    zip.file('xl/' + path, worksheet(rows));
    return `<sheet name="${escape(name)}" sheetId="${id}" r:id="rId${id}"/>`;
  });
  zip.file(
    '[Content_Types].xml',
    xml +
      `<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${types.join(
        ''
      )}</Types>`
  );
  zip.file('_rels/.rels', relationships([['officeDocument', 'xl/workbook.xml']]));
  zip.file(
    'xl/workbook.xml',
    xml + `<workbook xmlns="${main}" xmlns:r="${rel}"><sheets>${tabs.join('')}</sheets></workbook>`
  );
  zip.file('xl/_rels/workbook.xml.rels', relationships(links));
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

export class Spreadsheets {
  #parser;
  constructor(parser) {
    this.#parser = parser;
  }
  #headers = ['SKU', 'Name', 'Category', 'Price', 'Stock'];
  inventory(products) {
    return workbook([
      {
        name: 'Products',
        rows: [this.#headers, ...products.map((p) => [p.sku, p.name, p.category, p.price / 100, p.stock])],
      },
    ]);
  }

  sales(receipts, users) {
    const tx = [
      [
        'Receipt',
        'Time (UTC)',
        'Cashier',
        'Payment',
        'Status',
        'Total (PHP)',
        'Paid',
        'Change',
        'Net (PHP)',
        'Subtotal (PHP)',
        'Discount type / voucher',
        'Discount (PHP)',
        'VAT rate (%)',
        'Price mode',
        'VAT removed (PHP)',
        'VAT (PHP)',
        'VAT exempt',
        'Terminal',
        'Reference',
        'Discount rate (%)',
        'Discount limit (PHP)',
      ],
    ];
    const lines = [
      [
        'Receipt',
        'SKU',
        'Product',
        'Category',
        'Quantity',
        'Unit price (PHP)',
        'Subtotal (PHP)',
        'Net (PHP)',
      ],
    ];
    for (const r of receipts) {
      tx.push([
        r.id,
        r.at,
        r.cashierName ?? users.find((u) => u.id === r.user)?.name,
        r.method,
        r.refunded ? 'Refunded' : 'Completed',
        r.total / 100,
        r.paid / 100,
        r.change / 100,
        r.refunded ? 0 : r.total / 100,
        (r.subtotal ?? r.total) / 100,
        r.discountName,
        (r.discount ?? 0) / 100,
        r.vatRate,
        r.vatMode,
        r.vatRemoved === undefined ? '' : r.vatRemoved / 100,
        r.vat === undefined ? '' : r.vat / 100,
        r.exempt === undefined ? '' : r.exempt ? 'Yes' : 'No',
        r.terminal,
        r.reference,
        r.exempt ? r.discountRate ?? 20 : '',
        r.discountLimit == null ? '' : r.discountLimit / 100,
      ]);
      for (const p of r.items)
        lines.push([
          r.id,
          p.sku,
          p.name,
          p.category,
          p.qty,
          p.price / 100,
          (p.qty * p.price) / 100,
          r.refunded ? 0 : (p.net ?? p.qty * p.price) / 100,
        ]);
    }
    return workbook([
      { name: 'Transactions', rows: tx },
      { name: 'Items', rows: lines },
    ]);
  }

  // Bound expansion while reading, including when the archive's size metadata is wrong.
  async #documentFrom(zip, path) {
    const file = zip.file(path);
    if (!file) throw Error('Missing worksheet data. Use the inventory template.');
    const content = await new Promise((resolve, reject) => {
      const stream = file.internalStream('string');
      let data = '';
      stream
        .on('data', (chunk) => {
          data += chunk;
          if (data.length > 4_000_000) {
            stream.pause();
            reject(Error('This worksheet is too large.'));
          }
        })
        .on('error', reject)
        .on('end', () => resolve(data))
        .resume();
    });
    if (/<!DOCTYPE/i.test(content)) throw Error('Unsupported workbook XML.');
    const doc = this.#parser.parseFromString(content, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw Error('Invalid workbook XML.');
    return doc;
  }

  #tags = (doc, name) => [...doc.getElementsByTagNameNS('*', name)];
  #strings = (node) =>
    this.#tags(node, 't')
      .map((t) => t.textContent)
      .join('');
  async #readRows(bytes) {
    if (bytes.byteLength > 2_000_000) throw Error('Choose an XLSX file under 2 MB.');
    let zip;
    try {
      zip = await JSZip.loadAsync(bytes);
    } catch (cause) {
      throw Error('Cannot read this file. Choose an unencrypted .xlsx workbook.', { cause });
    }
    const book = await this.#documentFrom(zip, 'xl/workbook.xml');
    const tabs = this.#tags(book, 'sheet');
    const tab = tabs.find((t) => t.getAttribute('name') === 'Products') || tabs[0];
    const links = this.#tags(await this.#documentFrom(zip, 'xl/_rels/workbook.xml.rels'), 'Relationship');
    const id = tab?.getAttributeNS(rel, 'id');
    const path = links.find((l) => l.getAttribute('Id') === id)?.getAttribute('Target') || '';
    if (!/^(?:\/xl\/)?worksheets\/[\w.-]+\.xml$/.test(path))
      throw Error('Choose a workbook with a Products sheet.');
    const sheet = await this.#documentFrom(zip, path.startsWith('/') ? path.slice(1) : 'xl/' + path);
    const shared = zip.file('xl/sharedStrings.xml')
      ? this.#tags(await this.#documentFrom(zip, 'xl/sharedStrings.xml'), 'si').map(this.#strings)
      : [];
    return this.#tags(sheet, 'row')
      .map((row, i) => {
        const values = [],
          number = row.getAttribute('r') || i + 1;
        for (const cell of this.#tags(row, 'c')) {
          const ref = cell.getAttribute('r');
          if (ref && !/^[A-Z]\d+$/.test(ref)) continue;
          const colIndex = ref ? ref.charCodeAt(0) - 65 : values.length;
          if (this.#tags(cell, 'f').length)
            throw Error('Row ' + number + ' contains a formula. Paste values only.');
          const type = cell.getAttribute('t');
          const raw = this.#tags(cell, 'v')[0]?.textContent ?? '';
          if (['b', 'e', 'd'].includes(type))
            throw Error('Row ' + number + ' contains an unsupported value.');
          values[colIndex] =
            type === 's' ? shared[Number(raw)] : type === 'inlineStr' ? this.#strings(cell) : raw;
        }
        return { number, values };
      })
      .filter((r) => r.values.some((v) => v?.trim()));
  }

  async importInventory(bytes, current) {
    const [header, ...rows] = await this.#readRows(bytes);
    const keys = header?.values.map((v) => v.trim().toLowerCase()) || [];
    for (const key of this.#headers) {
      if (keys.filter((k) => k === key.toLowerCase()).length !== 1)
        throw Error('Include exactly one ' + key + ' column.');
    }
    if (!rows.length) throw Error('No product rows found.');
    if (rows.length > 2000) throw Error('Import up to 2,000 products at a time.');
    const seen = new Set(),
      products = new Map(current.map((p) => [p.sku, p]));
    for (const { number, values } of rows) {
      try {
        const row = {};
        for (const key of this.#headers) row[key.toLowerCase()] = values[keys.indexOf(key.toLowerCase())];
        const p = parseProduct(row);
        if (seen.has(p.sku)) throw Error('Duplicate SKU ' + p.sku + '.');
        seen.add(p.sku);
        products.set(p.sku, { ...products.get(p.sku), ...p });
      } catch (error) {
        throw Error('Row ' + number + ' — ' + error.message, { cause: error });
      }
    }
    const added = products.size - current.length;
    return { source: current, products: [...products.values()], added, updated: rows.length - added };
  }
}
