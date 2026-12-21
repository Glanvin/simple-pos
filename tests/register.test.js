import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import JSZip from 'jszip';
import { LocalStore } from '../src/data/LocalStore.js';
import { Store } from '../src/domain/Store.js';
import { seed } from '../src/data/seed.js';
import { Receipt } from '../src/ui/Receipt.js';
import { sheets } from './fixtures.js';

const now = new Date(2026, 3, 2, 12);
function register() {
  const data = seed(now);
  data.sales = [];
  data.products[0].price = 11200;
  const repository = new LocalStore(new JSDOM('', { url: 'https://pos.test/' }).window.localStorage);
  repository.save(data);
  const store = new Store(repository);
  store.adjust('CP-101', 1);
  return store;
}

test('a VAT-inclusive sale calculates change on the final total and snapshots the settings', () => {
  const store = register();
  assert.equal(store.cart.vat, 1200);
  const sale = store.checkout('Cash', 15000, now);
  assert.equal(sale.change, 3800);
  store.updateSettings('Corner', 3, 10, 'exclusive');
  store.adjust('CP-101', 1);
  assert.equal(store.cart.vat, 1120);
  assert.equal(store.cart.total, 12320);
  assert.equal(sale.vatRate, 12);
  assert.equal(sale.storeName, 'Main Store');
  assert.throws(() => store.updateSettings('Corner', 3, -5, 'inclusive'), /VAT/);
  assert.throws(() => store.updateSettings('Corner', 3, 10.011, 'inclusive'), /VAT/);
  assert.throws(() => store.updateSettings('Corner', 3, 10, 'unknown'), /VAT/);
  store.selectProfile('cashier');
  assert.throws(() => store.updateSettings('Corner', 3, 0, 'inclusive'), /Admin/);
});

test('senior and PWD replace other discounts, remove included VAT and take 20% off the base', () => {
  const store = register();
  for (const type of ['senior', 'pwd']) {
    store.applyDiscount('voucher', 'SAVE10');
    store.applyDiscount(type);
    assert.equal(store.cart.discount, 2000);
    assert.equal(store.cart.vatRemoved, 1200);
    assert.equal(store.cart.vat, 0);
    assert.equal(store.cart.total, 8000);
    assert.equal(store.checkout('Cash', 10000, now).change, 2000);
    store.adjust('CP-101', 1);
    assert.equal(store.cart.total, 11200);
  }
  store.updateSettings('Corner', 3, 12, 'exclusive');
  store.applyDiscount('pwd');
  assert.equal(store.cart.total, 8960);
  assert.equal(store.cart.vatRemoved, 0);
  store.adjust('CP-101', -1);
  store.adjust('CP-101', 1);
  assert.equal(store.cart.total, 12544);
});

test('vouchers validate, cap at the subtotal, and recalculate VAT when quantities change', () => {
  const store = register();
  store.applyDiscount('voucher', ' save10 ');
  assert.equal(store.cart.total, 10080);
  assert.equal(store.cart.vat, 1080);
  assert.throws(() => store.applyDiscount('voucher', 'NOPE'), /voucher/i);
  assert.equal(store.cart.discount, 1120);
  store.adjust('CP-101', 1);
  assert.equal(store.cart.discount, 2240);
  store.applyDiscount('voucher', 'LESS50');
  assert.equal(store.cart.discount, 5000);
  store.applyDiscount('none');
  assert.equal(store.cart.total, 22400);
  store.clearCart();
  store.saveProduct({ sku: 'TEST', name: 'Tea', category: 'Drink', price: '20', stock: 2 });
  store.adjust('TEST', 1);
  store.applyDiscount('voucher', 'LESS50');
  assert.equal(store.cart.total, 0);
  assert.equal(store.checkout('Cash', 0, now).discount, 2000);
});

test('calendar best sellers count completed quantities, scope by cashier and reconcile discounted totals', () => {
  const store = register();
  store.adjust('CP-101', 6);
  store.checkout('Card', 0, new Date(2026, 1, 1));
  store.adjust('CP-102', 4);
  store.checkout('Card', 0, new Date(2026, 2, 30)); // Monday
  store.adjust('CP-101', 8);
  store.refund(store.checkout('Card', 0, now).id);
  store.selectProfile('cashier');
  store.adjust('CP-103', 3);
  store.adjust('CP-102', 1);
  store.adjust('CP-101', 1);
  store.applyDiscount('pwd');
  const sale = store.checkout('Card', 0, now);
  assert.equal(store.bestSellers('all', now)[0].sku, 'CP-103');
  store.selectProfile('admin');
  assert.equal(store.bestSellers('week', now)[0].sku, 'CP-102');
  assert.equal(store.bestSellers('month', now)[0].sku, 'CP-103');
  assert.equal(store.bestSellers('all', now)[0].qty, 8);
  const r = store.report(1, now);
  for (const rows of [r.top, r.categories, store.bestSellers('month', now)]) {
    assert.equal(
      rows.reduce((sum, row) => sum + row.total, 0),
      sale.total
    );
  }
});

test('tap payments require approval, keep the cart on failure, and reject duplicate external references', async () => {
  const store = register();
  const tap = (approval) => store.checkout('Tap to Pay', 0, now, approval);
  assert.throws(() => tap(), /approval/i);
  assert.throws(() => tap({ mode: 'external', approved: false, reference: 'RF-123' }), /approval/i);
  assert.throws(() => tap({ mode: 'external', approved: true, reference: '' }), /reference/i);
  assert.equal(store.sales.length, 0);
  assert.equal(store.cart.items.length, 1);
  const sale = tap({ mode: 'external', approved: true, reference: 'RF-123' });
  assert.equal(sale.reference, 'RF-123');
  assert.equal(sale.paid, sale.total);
  store.adjust('CP-102', 1);
  assert.throws(() => tap({ mode: 'external', approved: true, reference: 'rf-123' }), /already/);
  const demo = tap({ mode: 'demo', approved: true });
  assert.match(demo.reference, /^DEMO-/);
  const zip = await JSZip.loadAsync(await sheets().sales(store.sales, store.users));
  const xml = await zip.file('xl/worksheets/sheet1.xml').async('string');
  for (const label of ['RF-123', 'VAT', 'Discount', 'Tap to Pay']) assert.ok(xml.includes(label), label);
});

test('revenue, VAT and discounts reconcile after changing tax settings and refunding an order', () => {
  const store = register();
  store.applyDiscount('voucher', 'save10');
  const prior = store.checkout('Card', 0, now);
  store.updateSettings('Corner', 3, 0, 'exclusive');
  store.adjust('CP-101', 1);
  store.applyDiscount('voucher', 'LESS50');
  const current = store.checkout('Cash', 10000, now);
  const report = store.report(1, now);
  assert.equal(report.total, prior.total + current.total);
  assert.equal(report.vat, 1080);
  assert.equal(report.discounts, 6120);
  store.refund(prior.id);
  assert.equal(store.report(1, now).vat, 0);
  assert.equal(store.report(1, now).discounts, 5000);
  assert.equal(store.bestSellers('week', now)[0].total, 6200);
});

test('old receipts stay printable and e-receipts escape store and item text without inventing VAT', () => {
  const receipt = new Receipt(
    {
      id: 3,
      user: 'admin',
      method: 'Card',
      at: now.toISOString(),
      refunded: true,
      items: [{ name: 'Tea <script>test</script>', qty: 1, price: 5000 }],
      total: 5000,
    },
    { name: '</title><img src=x>', cashier: () => 'Alex' }
  );
  const doc = new JSDOM(receipt.html).window.document;
  assert.equal(doc.querySelector('script,img'), null);
  assert.match(doc.body.textContent, /Tea <script>/);
  assert.match(receipt.text, /Refunded/);
  assert.doesNotMatch(receipt.text, /VAT/);
  assert.match(receipt.text, /₱50.00/);
});

const sampleRules = () => ({ Senior: { rate: 20, limit: 5000 }, PWD: { rate: 12.5, limit: null } });

test('a discount limit caps the entire order after VAT removal, independent of the other discount', async () => {
  const store = register();
  store.adjust('CP-101', 5);
  store.applyDiscount('senior');
  assert.equal(store.cart.discount, 12000);
  store.updateDiscounts(sampleRules());
  assert.equal(store.cart.vatRemoved, 7200);
  assert.equal(store.cart.discount, 5000);
  assert.equal(store.cart.total, 55000);
  store.applyDiscount('pwd');
  assert.equal(store.cart.discount, 7500);
  store.applyDiscount('senior');
  const sale = store.checkout('Cash', 60000, now);
  assert.equal(sale.change, 5000);
  assert.equal(sale.discountRate, 20);
  assert.equal(sale.discountLimit, 5000);
  store.updateDiscounts({ Senior: { rate: 15, limit: null }, PWD: { rate: 5, limit: 2500 } });
  const receipt = new Receipt(sale, store);
  assert.match(receipt.text, /Senior.*20%.*₱50.00/);
  assert.match(receipt.html, /₱550.00/);
  const zip = await JSZip.loadAsync(await sheets().sales([sale], store.users));
  const xml = await zip.file('xl/worksheets/sheet1.xml').async('string');
  assert.match(xml, /Discount rate/);
  assert.match(xml, /Discount limit/);
  assert.match(xml, /<v>20<\/v>/);
  store.adjust('CP-101', 6);
  store.applyDiscount('senior');
  assert.equal(store.cart.discount, 9000);
});

test('the manager can change only the discount rules and cashiers cannot override them', () => {
  const store = register();
  assert.equal(store.signIn('manager', '2468'), true);
  const rules = sampleRules();
  store.updateDiscounts(rules);
  rules.Senior.rate = 90;
  assert.equal(store.concessions.Senior.rate, 20);
  assert.throws(() => store.updateSettings('Other shop', 2), /Admin/);
  assert.throws(() => store.reset(), /Admin/);
  assert.throws(() => store.refund(1), /Admin/);
  store.selectProfile('cashier');
  assert.throws(() => store.updateDiscounts(rules), /access/i);
  assert.throws(() => {
    store.concessions.PWD.rate = 1;
  }, TypeError);
  store.adjust('CP-101', 1);
  store.applyDiscount('senior');
  assert.equal(store.cart.discount, 2000);
});

test('invalid rates and limits leave both previous settings intact, including after ordinary store edits', () => {
  const store = register();
  store.updateDiscounts(sampleRules());
  for (const rule of [
    { rate: 101, limit: null },
    { rate: -1, limit: null },
    { rate: 0.001, limit: null },
    { rate: NaN, limit: null },
    { rate: 10, limit: -1 },
    { rate: 10, limit: 1.25 },
  ]) {
    assert.throws(
      () => store.updateDiscounts({ Senior: { rate: 3, limit: null }, PWD: rule }),
      /rate|limit/i
    );
  }
  store.updateSettings('Central', 2, 0, 'exclusive');
  assert.deepEqual(store.concessions, sampleRules());
  store.adjust('CP-101', 5);
  store.applyDiscount('senior');
  assert.equal(store.cart.discount, 5000);
  store.applyDiscount('voucher', 'SAVE10');
  assert.equal(store.cart.discount, 6720);
});

test('cash receipts separate store, sale, items, totals and payment across HTML and shared text', () => {
  const store = register();
  const address = '42 Sample St. & Plaza\nQuezon City';
  store.updateSettings('Corner Café', 3, 12, 'inclusive', address);
  store.selectProfile('cashier');
  store.adjust('CP-101', 2);
  store.applyDiscount('voucher', 'SAVE10');
  const sale = store.checkout('Cash', 25000, now);
  store.selectProfile('admin');
  store.updateSettings('Another shop', 3, 12, 'inclusive', 'New street');
  assert.equal(sale.storeAddress, address);
  assert.equal(sale.cashierName, 'Mia Santos');
  const receipt = new Receipt(sale, store);
  const doc = new JSDOM(receipt.html).window.document;
  const article = doc.querySelector('.receipt');
  assert.ok(article.querySelectorAll('hr').length >= 4);
  assert.ok(receipt.text.split('\n').filter((row) => /^-{12,}$/.test(row)).length >= 4);
  for (const content of [article.textContent, receipt.text]) {
    const text = content.replace(/\s+/g, ' ');
    assert.match(text, /Corner Café.*42 Sample St. & Plaza Quezon City/);
    assert.doesNotMatch(text, /New street|Another shop/);
    assert.match(text, /Receipt no\..*#\d+.*Date.*Cashier.*Mia Santos/i);
    assert.match(text, /Iced Caramel Latte.*2 × ₱112.00.*₱224.00/);
    assert.match(text, /Subtotal.*₱224.00.*Discount.*SAVE10.*−₱22.40.*VAT.*₱21.60.*Total due.*₱201.60/i);
    assert.match(text, /Payment method.*Cash.*Amount given.*₱250.00.*Change.*₱48.40/i);
  }
});

test('electronic tenders show amount paid and terminal details without cash change', () => {
  const store = register();
  const sale = store.checkout('Tap to Pay', 0, now, {
    mode: 'external',
    approved: true,
    reference: 'REF-325',
  });
  const receipt = new Receipt(sale, store);
  assert.match(receipt.text, /Discount +₱0.00/);
  assert.match(receipt.text, /Payment method +Tap to Pay/);
  assert.match(receipt.text, /Amount paid +₱112.00/);
  assert.match(receipt.text, /Reference +REF-325/);
  assert.doesNotMatch(receipt.text, /Amount given|Change|undefined|NaN/);
});

test('store address changes validate before saving and preserve intentional empty addresses', () => {
  const store = register();
  assert.throws(() => store.updateSettings('Oversized', 3, 12, 'inclusive', 'a'.repeat(161)), /address/);
  assert.equal(store.name, 'Main Store');
  store.updateSettings('Cafe', 3, 12, 'inclusive', '  ');
  const sale = store.checkout('Card', 0, now);
  store.updateSettings('Cafe', 3, 12, 'inclusive', 'New address');
  assert.doesNotMatch(new Receipt(sale, store).text, /New address/);
});

test('a historical cash sale keeps unknown tender values blank and uses separate date and time labels', () => {
  const sale = {
    id: 23,
    user: 'cashier',
    at: now.toISOString(),
    method: 'Cash',
    total: 11200,
    items: [{ name: 'Tea', qty: 1, price: 11200 }],
  };
  const receipt = new Receipt(sale, { name: 'Shop', cashier: () => 'Mia Santos' });
  assert.doesNotMatch(receipt.text, /NaN|undefined/);
  assert.match(receipt.text, /^Date +.*2026$/m);
  assert.match(receipt.text, /^Time +.+$/m);
  assert.match(receipt.text, /^Payment method +Cash$/m);
  assert.doesNotMatch(receipt.text, /Amount given|Change/);
});
