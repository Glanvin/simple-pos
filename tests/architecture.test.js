import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { sheets } from './fixtures.js';
import { Store } from '../src/domain/Store.js';
import { LocalStore } from '../src/data/LocalStore.js';
import { readFileSync, existsSync } from 'node:fs';

const storage = () => new JSDOM('', { url: 'https://demo.test' }).window.localStorage;

function open(data = storage()) {
  return new Store(new LocalStore(data));
}

test('a store resumes the existing v1 records and selected cashier without reseeding', () => {
  const data = storage();
  const records = {
    products: [{ sku: 'AAA', name: 'Tea', price: 15000, stock: 5, category: 'Tea' }],
    users: [{ id: 'cashier', role: 'Cashier', name: 'Mia' }],
    sales: [],
    nextId: 78,
    storeName: 'Old café',
    threshold: 5,
  };
  data.setItem('counterpoint.store.v1', JSON.stringify(records));
  data.setItem('counterpoint.profile', 'cashier');
  const store = open(data);
  assert.equal(store.name, 'Old café');
  assert.equal(store.user.id, 'cashier');
  assert.deepEqual(JSON.parse(data.getItem('simple-pos.store.v1')), records);
  assert.equal(data.getItem('simple-pos.profile'), 'cashier');
  assert.equal(data.length, 2);
  store.adjust('AAA', 2);
  assert.equal(store.checkout('Cash', 35000).id, 78);
  const next = open(data);
  assert.equal(next.sales[0].change, 5000);
  assert.equal(next.products[0].stock, 3);
  assert.equal(next.cart.total, 0);
});

test('a saved Simple POS store and signed-out session take priority over older data', () => {
  const data = storage();
  const store = open(data);
  const original = data.getItem('simple-pos.store.v1');
  store.updateSettings('Current café', 4);
  store.selectProfile('');
  data.setItem('counterpoint.store.v1', original);
  data.setItem('counterpoint.profile', 'admin');
  const next = open(data);
  assert.equal(next.name, 'Current café');
  assert.equal(next.user, undefined);
});

test('two register instances have independent carts and a failed save keeps the pending order', () => {
  const data = storage();
  const first = open(data);
  const second = open(data);
  first.adjust('CP-101', 1);
  assert.equal(second.cart.total, 0);
  second.adjust('CP-102', 2);
  second.checkout('Card');
  assert.throws(() => first.checkout('Card'), /another tab/);
  assert.equal(first.cart.total, 16500);
  assert.equal(first.products[0].stock, 42);
  assert.equal(open(data).sales[0].total, 19000);
});

test('cashier restrictions hold without UI guards, and switching profiles clears the cart', () => {
  const store = open();
  const receipt = store.sales[0];
  store.adjust('CP-101', 2);
  store.selectProfile('cashier');
  assert.equal(store.cart.total, 0);
  assert.ok(store.sales.every((s) => s.user === 'cashier'));
  assert.throws(() => store.refund(receipt.id), /admin/i);
  assert.throws(() => store.deleteProduct('CP-101'), /admin/i);
  assert.throws(() => store.updateSettings('Other', 3), /admin/i);
  store.selectProfile('');
  assert.deepEqual(store.sales, []);
  assert.throws(() => store.adjust('CP-101', 1), /sign in/i);
});

test('the production bundle boots without leaking shared state on window', () => {
  assert.ok(existsSync('dist/index.html'), 'Missing Vercel build');
  const w = new JSDOM(readFileSync('dist/index.html', 'utf8'), {
    url: 'https://demo.test',
    runScripts: 'outside-only',
  }).window;
  assert.equal(w.document.title, 'Simple POS');
  for (const node of w.document.querySelectorAll('script[src],link[href]')) {
    const url = new URL(node.src || node.href);
    if (url.origin !== w.location.origin) continue;
    const file = 'dist' + url.pathname;
    assert.ok(existsSync(file), file);
    if (node.tagName === 'SCRIPT') w.eval(readFileSync(file, 'utf8'));
  }
  assert.equal(w.document.querySelector('main h1')?.textContent, 'Dashboard');
  assert.equal(w.document.title, 'Dashboard · Simple POS');
  assert.equal(w.document.querySelector('.brand').textContent, 'Simple POS');
  for (const key of ['POS', 'Sheets', 'Charts', 'icon', 'JSZip']) assert.equal(w[key], undefined);
  w.close();
});

test('cart read access cannot inject an unlisted item or override a price at checkout', () => {
  const store = open();
  store.adjust('CP-101', 1);
  const view = store.cart;
  view.items[0].price = 1;
  view.adjust?.({ sku: 'UNLISTED', stock: 1, price: 1 }, 1);
  const sale = store.checkout('Card');
  assert.equal(sale.items.length, 1);
  assert.equal(sale.total, 16500);
});

test('a delayed inventory preview cannot roll back a completed sale', async () => {
  const store = open();
  const preview = await sheets().importInventory(readFileSync('examples/products.xlsx'), store.products);
  store.adjust('CP-101', 1);
  store.checkout('Card');
  assert.throws(() => store.applyImport(preview), /changed/);
  assert.equal(store.products[0].stock, 41);
});
