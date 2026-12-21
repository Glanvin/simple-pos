import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { LocalStore } from '../src/data/LocalStore.js';
import { seed } from '../src/data/seed.js';
import { Store } from '../src/domain/Store.js';
import { SalesReport } from '../src/domain/SalesReport.js';
import { parseProduct } from '../src/domain/products.js';

const now = new Date(2026, 2, 1, 14, 5);
function open(data = seed(now)) {
  const { localStorage } = new JSDOM('', { url: 'https://pos.test/' }).window;
  const repository = new LocalStore(localStorage);
  repository.save(data);
  return new Store(repository);
}

test('the seed spans two comparison periods and has sales for both roles', () => {
  const db = seed(now);
  assert.ok(db.products.length >= 12);
  assert.ok(db.sales.every((s) => new Date(s.at) <= now));
  for (const u of db.users)
    assert.ok(
      new SalesReport(
        db.sales.filter((s) => s.user === u.id),
        7,
        now
      ).orders > 0
    );
  assert.ok(new SalesReport(db.sales, 7, now, 7).total > 0);
});

test('checkout combines duplicate items, deducts stock and preserves receipt prices', () => {
  const data = seed(now);
  Object.assign(data.products[0], { price: 12550, stock: 3 });
  const store = open(data);
  store.selectProfile('cashier');
  store.adjust('CP-101', 1);
  store.adjust('CP-101', 1);
  const sale = store.checkout('Cash', 30000, now);
  assert.equal(sale.items.length, 1);
  assert.equal(sale.total, 25100);
  assert.equal(sale.change, 4900);
  assert.equal(sale.user, 'cashier');
  assert.equal(store.products[0].stock, 1);
  store.selectProfile('admin');
  store.saveProduct({ ...store.products[0], price: '10.00' }, 'CP-101');
  assert.equal(store.sales[0].items[0].price, 12550);
  assert.equal(store.products[0].price, 1000);
});

test('invalid payments, quantities and missing stock cannot create partial sales', () => {
  const store = open();
  const sales = store.sales;
  const p = store.products[1];
  assert.throws(() => store.checkout('Cash', 30000), /product/);
  for (const [sku, qty] of [
    [p.sku, p.stock + 1],
    ['missing', 1],
    [p.sku, 1.5],
  ]) {
    assert.throws(() => store.adjust(sku, qty));
    assert.equal(store.cart.total, 0);
  }
  store.adjust(p.sku, 1);
  assert.throws(() => store.checkout('Cash', 1), /cover/);
  assert.throws(() => store.checkout('other'), /payment/);
  assert.equal(store.products[1].stock, p.stock);
  assert.deepEqual(store.sales, sales);
});

test('a refund restores inventory once and excludes the receipt from revenue', () => {
  const store = open();
  const before = store.report(7, now).total;
  const p = store.products[0];
  store.adjust(p.sku, 1);
  const sale = store.checkout('Card', 0, now);
  assert.equal(store.report(7, now).total, before + p.price);
  store.refund(sale.id);
  assert.equal(store.products[0].stock, p.stock);
  assert.equal(store.report(7, now).total, before);
  assert.throws(() => store.refund(sale.id));
});
test('daily totals use local calendar boundaries, include zero days and group quantities', () => {
  const sales = [new Date(2026, 1, 26, 23, 59), new Date(2026, 1, 27), now].map((date, i) => ({
    at: date.toISOString(),
    total: [5000, 2020, 4000][i],
    items: [{ sku: 'M', name: 'Matcha', category: 'Tea', price: [5000, 1010, 2000][i], qty: i ? 2 : 1 }],
  }));
  const r = new SalesReport(sales, 3, now);
  assert.deepEqual([...r.daily], [2020, 0, 4000]);
  assert.equal(r.total, 6020);
  assert.equal(r.units, 4);
  assert.equal(r.average, 3010);
  assert.equal(r.categories[0].total, 6020);
  assert.equal(r.top[0].qty, 4);
});

test('product validation rejects ambiguous SKUs, invalid money and fractional stock', () => {
  const row = { sku: 'abc', name: 'Mocha', category: 'Coffee', price: '25.35', stock: 0 };
  assert.equal(parseProduct(row).price, 2535);
  assert.equal(parseProduct(row).sku, 'ABC');
  for (const bad of [
    { price: '1.001' },
    { price: 0 },
    { stock: -1 },
    { stock: 1.1 },
    { name: ' ' },
    { sku: '<s>' },
    { category: '' },
    { stock: '' },
  ]) {
    assert.throws(() => parseProduct({ ...row, ...bad }));
  }
});
