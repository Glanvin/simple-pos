import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import JSZip from 'jszip';
import { sheets } from './fixtures.js';
import { seed } from '../src/data/seed.js';
import { workbook } from '../src/data/Spreadsheets.js';
const excel = sheets();
const inventory = seed().products;
const columns = ['SKU', 'Name', 'Category', 'Price', 'Stock'];
const xlsx = (rows) => workbook([{ name: 'Products', rows }]);

test('exported inventory round trips with unchanged stock, cents and image associations', async () => {
  const bytes = await excel.inventory(inventory);
  const result = await excel.importInventory(bytes, inventory);
  assert.deepEqual(result.products, inventory);
  assert.equal(result.added, 0);
  assert.equal(result.updated, 16);
});

test('imports update by SKU, handle arbitrary column order and keep products absent from the workbook', async () => {
  const bytes = await xlsx([
    ['name', 'SKU', 'Price', 'Stock', 'Category'],
    ['Crème & Tea', 'cp-101', 123.45, 0, 'Tea'],
    ['<New>', 'ABC', 15, 7, 'Desserts'],
  ]);
  const { products, added, updated } = await excel.importInventory(bytes, inventory);
  assert.equal(added, 1);
  assert.equal(updated, 1);
  assert.equal(products.length, 17);
  assert.equal(products[0].name, 'Crème & Tea');
  assert.equal(products[0].price, 12345);
  assert.equal(products[0].photo, 0);
  assert.equal(products.at(-1).name, '<New>');
  assert.equal(inventory[0].name, 'Iced Caramel Latte');
});

test('duplicate or malformed rows fail the whole import and identify the error', async () => {
  const valid = ['CP-101', 'Tea', 'Drinks', 45, 6];
  const copy = JSON.stringify(inventory);
  for (const [rows, error] of [
    [[columns, valid, ['cp-101', 'B', 'C', 5, 6]], /row 3.*duplicate/i],
    [[columns, valid, ['ABC', 'B', 'C', 2, -2]], /row 3.*stock/i],
    [[columns, valid, ['DEF', 'B', 'C', 0, 4]], /row 3.*price/i],
    [[columns.slice(1)], /sku/i],
    [[columns], /no product/i],
  ]) {
    await assert.rejects(excel.importInventory(await xlsx(rows), inventory), error);
    assert.equal(JSON.stringify(inventory), copy);
  }
});

test('reads Excel shared strings, including rich text, and rejects live formulas', async () => {
  const zip = await JSZip.loadAsync(await xlsx([columns]));
  const filename = 'xl/worksheets/sheet1.xml';
  const sheet = await zip.file(filename).async('string');
  zip.file(
    'xl/sharedStrings.xml',
    '<sst><si><t>CP-101</t></si><si><r><t>Black </t></r><r><t>tea</t></r></si><si><t>Drinks</t></si></sst>'
  );
  const row =
    '<row r="2"><c r="A2" t="s"><v>0</v></c><c r="B2" t="s"><v>1</v></c><c r="C2" t="s"><v>2</v></c><c r="D2"><v>35</v></c><c r="E2"><v>6</v></c></row>';
  const data = sheet.replace('</sheetData>', row + '</sheetData>');
  zip.file(filename, data);
  const file = () => zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  assert.equal((await excel.importInventory(await file(), inventory)).products[0].name, 'Black tea');
  zip.file(filename, data.replace('<v>35', '<f>1+34</f><v>35'));
  await assert.rejects(excel.importInventory(await file(), inventory), /formula/i);
});

test('the sales workbook has separate receipt and line item tables with numeric totals', async () => {
  const db = seed();
  const receipt = {
    id: 55,
    at: new Date().toISOString(),
    user: 'admin',
    method: 'Cash',
    total: 12000,
    paid: 15000,
    change: 3000,
    items: [{ sku: 'AM', name: 'Iced Americano', qty: 1, price: 12000 }],
  };
  const zip = await JSZip.loadAsync(await excel.sales([receipt], db.users));
  assert.match(await zip.file('xl/worksheets/sheet1.xml').async('string'), /<v>120<\/v>/);
  assert.match(await zip.file('xl/worksheets/sheet2.xml').async('string'), /Iced Americano/);
});

test('the included portfolio sample adds two products and restocks the croissant', async () => {
  const file = readFileSync('examples/products.xlsx');
  const result = await excel.importInventory(file, inventory);
  assert.equal(result.added, 2);
  assert.equal(result.updated, 1);
  assert.equal(result.products.find((p) => p.sku === 'CP-102').stock, 37);
});
