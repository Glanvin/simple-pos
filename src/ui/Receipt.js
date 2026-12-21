import { appName, esc, secondary, primary } from './markup.js';
import { format, sum } from '../domain/products.js';
import { receiptStyles } from './receiptStyles.js';

function breakdown(order, receipt = false) {
  const rows = [['Subtotal', format(order.subtotal ?? sum(order.items))]];
  if (order.vatRemoved) rows.push(['VAT removed', '−' + format(order.vatRemoved)]);
  if (order.discountName) {
    let label = (receipt ? 'Discount · ' : '') + order.discountName;
    if (order.exempt) {
      label += ' · ' + (order.discountRate ?? 20) + '%';
      if (order.discountLimit != null) label += ' · max ' + format(order.discountLimit);
    }
    rows.push([label, '−' + format(order.discount)]);
  } else if (receipt && order.discount != null) {
    rows.push(['Discount', format(order.discount)]);
  }
  if (order.vat !== undefined) {
    const vatLabel = order.exempt
      ? 'VAT exempt'
      : `VAT ${order.vatRate}% · ${order.vatMode === 'inclusive' ? 'included' : 'added'}`;
    rows.push([vatLabel, format(order.vat)]);
  }
  return rows;
}

const line = ([label, value]) =>
  `<div class="line"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`;

export const totals = (order, label = 'Total') =>
  `<div class="breakdown-lines">${breakdown(order).map(line).join('')}</div>
   <div class="line due"><strong>${label}</strong><strong>${format(order.total)}</strong></div>`;

const receiptRows = (rows, section) =>
  `<dl class="${section}">${rows
    .map(([label, value]) => `<div><dt>${esc(label)}</dt> <dd>${esc(value)}</dd></div>`)
    .join('')}</dl>`;

const divider = '-'.repeat(32);
const textRow = ([label, value]) =>
  label + ' '.repeat(Math.max(2, divider.length - label.length - value.length)) + value;

export class Receipt {
  constructor(sale, store) {
    this.sale = sale;
    this.storeName = sale.storeName ?? store.name;
    this.address = sale.storeAddress ?? store.address ?? '';
    this.title = this.storeName + ' · Receipt #' + sale.id;
    this.heading = sale.refunded ? 'Refunded sale' : 'Sales receipt';
    const when = new Date(sale.at);
    this.details = [
      ['Receipt no.', '#' + sale.id],
      ['Date', when.toLocaleDateString('en-PH', { dateStyle: 'medium' })],
      ['Time', when.toLocaleTimeString('en-PH', { timeStyle: 'short' })],
      ['Cashier', sale.cashierName ?? store.cashier(sale.user)],
    ];
    this.items = sale.items.map((p) => ({
      name: p.name,
      quantity: p.qty + ' × ' + format(p.price),
      amount: format(p.qty * p.price),
    }));
    const count = sale.items.reduce((total, item) => total + item.qty, 0);
    this.columns = [`Items (${count})`, 'Amount'];
    this.summary = [
      ...breakdown(sale, true),
      [sale.refunded ? 'Original total' : 'Total due', format(sale.total)],
    ];
    this.payment = [['Payment method', sale.method]];
    if (sale.terminal) {
      this.payment.push(['Terminal', sale.terminal === 'demo' ? 'Demo terminal' : 'External terminal']);
      this.payment.push(['Reference', sale.reference]);
    }
    if (sale.method === 'Cash') {
      if (sale.paid != null) this.payment.push(['Amount given', format(sale.paid)]);
      if (sale.change != null) this.payment.push(['Change', format(sale.change)]);
    } else {
      this.payment.push(['Amount paid', format(sale.paid ?? sale.total)]);
    }
    this.footer = appName + ' · Demo receipt';
  }

  markup() {
    return `<article class="receipt">
      <header><h2>${esc(this.storeName)}</h2>
        ${this.address ? '<p>' + esc(this.address) + '</p>' : ''}
        <strong>${this.heading}</strong></header>
      <hr>
      ${receiptRows(this.details, 'receipt-details')}
      <hr>
      <table aria-label="Items purchased">
        <thead><tr>${this.columns.map((label) => `<th scope="col">${esc(label)}</th>`).join('')}</tr></thead>
        <tbody>${this.items
          .map(
            (item) => `<tr>
          <th scope="row">${esc(item.name)} <small>${esc(item.quantity)}</small></th>
          <td>${item.amount}</td>
        </tr>`
          )
          .join('')}</tbody>
      </table>
      <hr>
      ${receiptRows(this.summary, 'receipt-totals')}
      <hr>
      ${receiptRows(this.payment, 'receipt-payment')}
      <hr>
      <footer>${this.footer}</footer>
    </article>`;
  }

  dialog(canRefund, canShare) {
    return (
      this.markup() +
      `<div class="actions delivery">
    ${secondary('print', 'Print', 'printer')}
    ${secondary('ereceipt', 'E-receipt', 'download')}
    ${secondary('share', canShare ? 'Share' : 'Email', canShare ? 'share' : 'envelope')}</div>
    <div class="actions end">
    ${canRefund ? '<button class="remove" data-action="refund">Refund</button>' : ''}
    ${primary('close', 'Done', 'check2')}</div>`
    );
  }

  get text() {
    return [
      [this.storeName, this.address, this.heading].filter(Boolean),
      this.details.map(textRow),
      [
        textRow(this.columns),
        ...this.items.flatMap((item) => [item.name, textRow([item.quantity, item.amount])]),
      ],
      this.summary.map(textRow),
      this.payment.map(textRow),
      [this.footer],
    ]
      .map((section) => section.join('\n'))
      .join('\n' + divider + '\n');
  }

  get html() {
    return `<!doctype html><html lang="en"><head><meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(this.title)}</title>
      <style>body{margin:auto;padding:1rem;max-width:26rem}@media print{body{padding:0}}
      ${receiptStyles}</style></head><body>${this.markup()}</body></html>`;
  }

  async share(window) {
    if (window.navigator.share) {
      try {
        await window.navigator.share({ title: this.title, text: this.text });
      } catch (error) {
        if (error.name !== 'AbortError')
          throw Error('Sharing failed. Download the e-receipt to send it manually.');
      }
    } else {
      window.location.href =
        'mailto:?subject=' + encodeURIComponent(this.title) + '&body=' + encodeURIComponent(this.text);
    }
  }
}
