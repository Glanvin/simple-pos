import { test } from 'node:test';
import assert from 'node:assert/strict';
import { browser, sheets } from './fixtures.js';

function app(storage) {
  const w = browser(storage);
  const find = (s) => w.document.querySelector(s);
  function click(s) {
    const button = find(s);
    assert.ok(button && !button.disabled, 'Expected available control ' + s);
    button.click();
  }
  function enter(selector, value) {
    const field = find(selector);
    field.value = value;
    field.dispatchEvent(new w.Event('input', { bubbles: true }));
    field.dispatchEvent(new w.Event('change', { bubbles: true }));
  }
  return { w, find, click, enter };
}

test('the initial dashboard shows real sales and its range changes all summaries', () => {
  const { find, enter } = app();
  assert.equal(find('main h1')?.textContent, 'Dashboard');
  assert.match(find('.stats').textContent, /₱/);
  assert.ok(find('.trend-chart svg, .trend-chart canvas'));
  assert.ok(find('.category-chart'));
  assert.match(find('.ranking').textContent, /sold/);
  const original = find('.stats').textContent;
  enter('#range', '30');
  assert.notEqual(find('.stats').textContent, original);
  assert.equal(find('.trend-chart tbody').rows.length, 30);
});

test('a cashier can sell from the catalog, print a receipt and keep their own history across a reload', () => {
  const { click, enter, find, w } = app();
  click('[data-action=profile]');
  click('[data-login=cashier]');
  assert.match(find('main').textContent, /My sales/i);
  assert.equal(find('[data-page=inventory]'), null);
  click('[data-page=pos]');
  enter('#search', 'caramel');
  assert.equal(w.document.querySelectorAll('[data-add]').length, 1);
  click('[data-add="CP-101"]');
  click('[data-increase="CP-101"]');
  assert.match(find('#cart').textContent, /₱330.00/);
  click('[data-action=checkout]');
  enter('#paid', '500');
  click('#payment button[type=submit]');
  assert.match(find('dialog[open]').textContent, /₱170.00/);
  assert.ok(find('[data-action=print]'));
  const next = app(w.localStorage);
  assert.match(next.find('main').textContent, /My sales/i);
  next.click('[data-page=transactions]');
  assert.match(next.find('tbody tr').textContent, /₱330.00/);
  assert.doesNotMatch(next.find('tbody').textContent, /Alex Rivera/);
  next.click('[data-page=pos]');
  assert.match(next.find('[data-add="CP-101"]').textContent, /40 left/);
});

test('inventory edits survive reload, escape input and update stock warnings', () => {
  const { click, enter, w } = app();
  click('[data-page=inventory]');
  click('[data-action=add-product]');
  for (const [key, value] of Object.entries({
    name: '<b>Jasmine</b>',
    sku: 'T01',
    price: '80.25',
    stock: '2',
    category: 'Tea',
  }))
    enter('#product-' + key, value);
  click('#product-form button[type=submit]');
  const next = app(w.localStorage);
  next.click('[data-action=alerts]');
  assert.match(next.find('dialog').textContent, /<b>Jasmine<\/b>/);
  assert.equal(next.find('dialog b')?.textContent === 'Jasmine', false);
  next.click('dialog [data-action=close]');
  next.click('[data-page=inventory]');
  next.enter('#search', 't01');
  assert.match(next.find('tbody').textContent, /80.25/);
  next.click('[data-edit="T01"]');
  next.enter('#product-stock', '45');
  next.click('#product-form button[type=submit]');
  assert.match(next.find('tbody').textContent, /45/);
  next.click('[data-edit="T01"]');
  next.click('[data-action=delete-product]');
  next.click('[data-action=confirm-delete]');
  next.enter('#search', 't01');
  assert.equal(next.find('[data-edit="T01"]'), null);
});

test('sign out persists and PIN entry rejects incorrect credentials', () => {
  const { click, w } = app();
  click('[data-action=logout]');
  const next = app(w.localStorage);
  assert.ok(next.find('#signin'));
  assert.equal(next.w.document.title, 'Sign in · Simple POS');
  assert.equal(next.find('.brand').textContent, 'Simple POS');
  next.enter('#username', 'cashier');
  next.enter('#pin', '9999');
  next.click('#signin button[type=submit]');
  assert.ok(next.find('#signin [role=alert]').textContent);
  next.enter('#pin', '5678');
  next.click('#signin button[type=submit]');
  assert.match(next.find('main').textContent, /My sales/i);
});

test('an admin can refund completed receipts and filter the transaction history', () => {
  const { click, find, enter } = app();
  click('[data-page=transactions]');
  const id = find('[data-receipt]').dataset.receipt;
  click('[data-receipt]');
  click('[data-action=refund]');
  click('[data-action=confirm-refund]');
  enter('#search', id);
  assert.match(find('tbody').textContent, /Refunded/);
});

test('reports and accounts let an admin inspect sales and enter either demo profile', () => {
  const { click, find } = app();
  click('[data-page=reports]');
  assert.match(find('table').textContent, /₱/);
  assert.ok(find('[data-action=export-sales]'));
  click('[data-page=accounts]');
  assert.match(find('main').textContent, /Mia Santos/);
  click('main [data-login=cashier]');
  assert.equal(find('[data-page=accounts]'), null);
});

test('changing unrelated inventory preserves an open order and reducing available stock caps quantities', () => {
  const { click, enter, find } = app();
  click('[data-page=pos]');
  click('[data-add="CP-101"]');
  click('[data-add="CP-101"]');
  click('[data-page=inventory]');
  click('[data-edit="CP-102"]');
  enter('#product-stock', 12);
  click('#product-form button[type=submit]');
  click('[data-page=pos]');
  assert.match(find('#cart').textContent, /₱330.00/);
  click('[data-page=inventory]');
  click('[data-edit="CP-101"]');
  enter('#product-stock', 1);
  click('#product-form button[type=submit]');
  click('[data-page=pos]');
  assert.match(find('#cart').textContent, /₱165.00/);
});

test('a declined cash payment keeps the order available for a different method', () => {
  const { click, enter, find } = app();
  click('[data-page=pos]');
  click('[data-add="CP-101"]');
  click('[data-action=checkout]');
  enter('#paid', '50');
  click('#payment button[type=submit]');
  assert.match(find('dialog [role=alert]').textContent, /cash/i);
  click('input[value=GCash]');
  click('#payment button[type=submit]');
  assert.match(find('dialog').textContent, /GCash/);
  assert.equal(find('[data-add="CP-101"]').textContent.includes('41 left'), true);
});

test('XLSX import previews changes without saving until confirmed', async () => {
  const { click, w, find, enter } = app();
  const bytes = await sheets().inventory([
    { sku: 'J-10', name: 'Peach juice', category: 'Juice', price: 6580, stock: 30 },
  ]);
  click('[data-page=inventory]');
  click('[data-action=import]');
  const file = {
    name: 'fruit.xlsx',
    size: bytes.length,
    arrayBuffer: async () => new w.Uint8Array(bytes).buffer,
  };
  Object.defineProperty(find('#file'), 'files', { value: [file] });
  find('#file').dispatchEvent(new w.Event('change', { bubbles: true }));
  for (let i = 0; i < 50 && find('[data-action=apply]').disabled; i++)
    await new Promise((resolve) => setTimeout(resolve, 10));
  assert.match(find('#preview').textContent, /1 product/);
  assert.equal(w.localStorage.getItem('simple-pos.store.v1').includes('Peach juice'), false);
  click('[data-action=apply]');
  enter('#search', 'peach');
  assert.match(find('tbody').textContent, /65.80/);
});

test('narrow date ranges keep chart labels spaced and cover the final day', () => {
  const { find, enter } = app();
  enter('#range', '14');
  const ticks = [...find('#trend').querySelectorAll('.plot-date')].map((t) => parseFloat(t.style.left));
  assert.equal(ticks.at(-1), 100);
  assert.ok(ticks.slice(1).every((n, i) => n - ticks[i] > 10));
});

test('inventory XLSX export is available from the admin toolbar and retains SKU and price', async () => {
  const { click, w } = app();
  click('[data-page=inventory]');
  let file, filename;
  w.URL.createObjectURL = (blob) => {
    file = blob;
    return 'blob:test';
  };
  w.document.addEventListener('click', (e) => {
    if (e.target.download) {
      filename = e.target.download;
      e.preventDefault();
    }
  });
  click('[data-action=export-inventory]');
  for (let i = 0; i < 50 && !file; i++) await new Promise((resolve) => setTimeout(resolve, 10));
  assert.ok(file && file.size > 0);
  assert.equal(filename, 'simple-pos-inventory.xlsx');
  const data = await sheets().importInventory(new Uint8Array(await file.arrayBuffer()), []);
  assert.equal(data.products[0].sku, 'CP-101');
  assert.equal(data.products[0].price, 16500);
});

test('store preferences update the stock notifications and reset brings back the sample store', () => {
  const { click, enter, find } = app();
  click('[data-page=settings]');
  enter('#store-name', 'Central Café');
  enter('#stock-limit', '0');
  click('#settings-form button[type=submit]');
  assert.match(find('.store').textContent, /Central Café/);
  click('[data-action=alerts]');
  assert.equal(find('dialog .product-list').children.length, 1);
  click('dialog [data-action=close]');
  click('[data-action=reset]');
  click('[data-action=confirm-reset]');
  assert.match(find('.store').textContent, /Main Store/);
  assert.equal(find('h1').textContent, 'Dashboard');
});

test('a stale checkout cannot overwrite a newer store version', () => {
  const { w, click, find } = app();
  click('[data-page=pos]');
  click('[data-add="CP-101"]');
  click('[data-action=checkout]');
  const db = JSON.parse(w.localStorage.getItem('simple-pos.store.v1'));
  db.products[0].stock = 0;
  w.localStorage.setItem('simple-pos.store.v1', JSON.stringify(db));
  click('#payment button[type=submit]');
  assert.match(find('dialog [role=alert]').textContent, /another tab/);
  assert.equal(JSON.parse(w.localStorage.getItem('simple-pos.store.v1')).products[0].stock, 0);
});

test('a product edit that fails validation leaves inventory intact', () => {
  const { w, click, find, enter } = app();
  click('[data-page=inventory]');
  click('[data-action=add-product]');
  for (const [k, v] of Object.entries({
    name: 'Latte',
    sku: 'cp-101',
    price: '18.25',
    stock: '2',
    category: 'Coffee',
  }))
    enter('#product-' + k, v);
  const before = w.localStorage.getItem('simple-pos.store.v1');
  click('#product-form button[type=submit]');
  assert.match(find('dialog [role=alert]').textContent, /already exists/);
  assert.equal(w.localStorage.getItem('simple-pos.store.v1'), before);
});

test('best-seller period controls drive the dashboard and the full list independently of chart range', () => {
  const { click, find, enter } = app();
  const original = find('.ranking .product-list').textContent;
  click('.ranking [data-period=all]');
  assert.notEqual(find('.ranking .product-list').textContent, original);
  enter('#range', '14');
  assert.equal(find('[data-period=all]').getAttribute('aria-pressed'), 'true');
  click('[data-action=ranking]');
  assert.match(find('dialog').textContent, /All time/i);
  assert.ok(find('dialog .product-list').children.length > 4);
  click('dialog [data-period=month]');
  assert.equal(find('.ranking [data-period=month]').getAttribute('aria-pressed'), 'true');
});

test('a cashier applies a voucher, uses the cash keypad and prints, downloads or shares the same receipt', async () => {
  const { w, click, enter, find } = app();
  click('[data-page=pos]');
  click('[data-add="CP-101"]');
  click('[data-action=discount]');
  enter('#voucher', 'bogus');
  click('#voucher-form button[type=submit]');
  assert.match(find('dialog [role=alert]').textContent, /voucher/i);
  click('[data-voucher=SAVE10]');
  assert.match(find('#cart').textContent, /₱148.50/);
  click('[data-action=checkout]');
  assert.match(find('#payment').textContent, /VAT/);
  click('[data-digit="2"]');
  click('[data-digit="0"]');
  click('[data-digit="0"]');
  assert.equal(find('#change').textContent, '₱51.50');
  click('[data-action=backspace]');
  assert.match(find('#change').textContent, /short/);
  click('[data-tender="500"]');
  assert.equal(find('#change').textContent, '₱351.50');
  click('#payment button[type=submit]');
  assert.match(find('.receipt').textContent, /SAVE10/);
  let printed = false;
  w.print = () => (printed = true);
  click('[data-action=print]');
  assert.equal(printed, true);
  let blob, filename;
  w.URL.createObjectURL = (file) => {
    blob = file;
    return 'blob:test';
  };
  w.document.addEventListener('click', (e) => {
    if (e.target.download) {
      filename = e.target.download;
      e.preventDefault();
    }
  });
  click('[data-action=ereceipt]');
  assert.match(filename, /^simple-pos-receipt-\d+\.html$/);
  const html = await blob.text();
  for (const label of ['Simple POS', 'SAVE10', 'VAT', '148.50', '351.50', 'Iced Caramel Latte'])
    assert.ok(html.includes(label));
  let shared;
  w.navigator.share = async (payload) => (shared = payload);
  click('[data-action=share]');
  assert.match(shared.text, /₱148.50/);
  assert.match(shared.text, /SAVE10/);
});

test('keyboard order entry respects the admin VAT setting and the selected concession', () => {
  const { w, click, enter, find } = app();
  const key = (key) =>
    w.document.activeElement.dispatchEvent(
      new w.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
    );
  click('[data-page=settings]');
  enter('#vat-rate', '10');
  enter('#vat-mode', 'exclusive');
  click('#settings-form button[type=submit]');
  key('F2');
  key('/');
  assert.equal(w.document.activeElement.id, 'search');
  enter('#search', 'CP-101');
  key('Enter');
  assert.match(find('#cart').textContent, /181.50/);
  click('[data-action=discount]');
  click('[data-discount=senior]');
  assert.match(find('#cart').textContent, /132.00/);
  click('[data-action=discount]');
  click('[data-discount=pwd]');
  key('F4');
  assert.equal(find('#paid').value, '132.00');
  click('#payment button[type=submit]');
  assert.match(find('.receipt').textContent, /PWD/);
  assert.match(find('.receipt').textContent, /VAT.exempt/i);
  click('dialog [data-action=close]');
  click('[data-add="CP-101"]');
  assert.match(find('#cart').textContent, /181.50/);
});

test('a declined tap retains the order and a demo approval creates one clearly marked receipt', () => {
  const { w, click, find } = app();
  click('[data-page=pos]');
  click('[data-add="CP-101"]');
  click('[data-action=checkout]');
  click('input[value="Tap to Pay"]');
  const before = w.localStorage.getItem('simple-pos.store.v1');
  click('[data-action=decline]');
  assert.match(find('#terminal').textContent, /declined/i);
  assert.equal(find('#payment button[type=submit]').disabled, true);
  assert.equal(w.localStorage.getItem('simple-pos.store.v1'), before);
  click('[data-action=approve]');
  click('#payment button[type=submit]');
  assert.match(find('.receipt').textContent, /DEMO-/);
  assert.match(find('[data-add="CP-101"]').textContent, /41 left/);
});

test('a separately approved terminal payment is searchable by reference and reprints after reload', () => {
  const { w, click, enter, find } = app();
  click('[data-page=pos]');
  click('[data-add="CP-102"]');
  click('[data-action=checkout]');
  click('input[value="Tap to Pay"]');
  click('input[value=external]');
  enter('#reference', 'TAP-234');
  assert.equal(find('#payment button[type=submit]').disabled, true);
  click('#confirmed');
  click('#payment button[type=submit]');
  assert.match(find('.receipt').textContent, /TAP-234/);
  const next = app(w.localStorage);
  next.click('[data-page=transactions]');
  next.enter('#search', 'tap-234');
  next.click('tbody [data-receipt]');
  assert.match(next.find('.receipt').textContent, /TAP-234/);
  assert.match(next.find('.receipt').textContent, /External terminal/);
});

test('desktop checkout focuses the tender, and approval cannot carry over from an edited or cancelled payment', () => {
  const { click, find, enter, w } = app();
  click('[data-page=pos]');
  click('[data-add="CP-101"]');
  click('[data-action=checkout]');
  assert.equal(w.document.activeElement.id, 'paid');
  assert.equal(find('#paid').selectionEnd, find('#paid').value.length);
  click('input[value="Tap to Pay"]');
  click('input[value=external]');
  enter('#reference', 'TX-123');
  click('#confirmed');
  assert.equal(find('#payment button[type=submit]').disabled, false);
  enter('#reference', 'TX-678');
  assert.equal(find('#confirmed').checked, false);
  click('input[value=demo]');
  click('[data-action=approve]');
  click('#payment [data-action=close]');
  assert.match(find('#cart').textContent, /₱165.00/);
  click('[data-action=checkout]');
  click('input[value="Tap to Pay"]');
  assert.equal(find('#payment button[type=submit]').disabled, true);
});

test('a tablet checkout leaves the keyboard closed and supports exact cash after a fractional entry', () => {
  const { w, click, find } = app();
  w.matchMedia = (query) => ({ matches: query.includes('coarse') });
  click('[data-page=pos]');
  click('[data-add="CP-102"]');
  click('[data-action=checkout]');
  assert.notEqual(w.document.activeElement.id, 'paid');
  for (const key of ['1', '0', '0', '.', '0', '5']) click('[data-digit="' + key + '"]');
  assert.equal(find('#change').textContent, '₱5.05');
  click('[data-tender=exact]');
  click('#payment button[type=submit]');
  assert.match(find('.receipt').textContent, /₱0.00/);
});

test('manager discount settings persist, show the cap at checkout, and stay read-only for a cashier', () => {
  const { w, click, find, enter } = app();
  click('[data-page=settings]');
  assert.ok(find('#discount-form'));
  assert.equal(find('#senior-limit').value, '');
  click('[data-action=profile]');
  click('[data-login=manager]');
  click('[data-page=settings]');
  assert.equal(find('#settings-form'), null);
  assert.equal(find('[data-action=reset]'), null);
  assert.equal(find('[data-page=inventory]'), null);
  enter('#senior-rate', '15');
  enter('#senior-limit', '50');
  enter('#pwd-rate', '12.5');
  enter('#pwd-limit', '30.75');
  assert.match(find('#senior-example').textContent, /550.00/);
  click('#discount-form button[type=submit]');
  const next = app(w.localStorage);
  next.click('[data-page=settings]');
  assert.equal(Number(next.find('#pwd-limit').value), 30.75);
  next.click('[data-action=profile]');
  next.click('[data-login=cashier]');
  assert.equal(next.find('[data-page=settings]'), null);
  next.click('[data-page=pos]');
  for (let i = 0; i < 5; i++) next.click('[data-add="CP-108"]');
  next.click('[data-action=discount]');
  assert.match(next.find('[data-discount=senior]').textContent, /15%.*₱50.00/);
  assert.match(next.find('[data-discount=pwd]').textContent, /12.5%.*₱30.75/);
  next.click('[data-discount=senior]');
  assert.match(next.find('#cart').textContent, /₱485.71/);
  next.click('[data-action=checkout]');
  next.click('#payment button[type=submit]');
  assert.match(next.find('.receipt').textContent, /Senior.*15%.*₱50.00/);
});

test('an existing store gets the manager profile and keeps the old receipt rate after settings change', () => {
  const { w, click } = app();
  click('[data-page=pos]');
  click('[data-add="CP-101"]');
  click('[data-action=discount]');
  click('[data-discount=pwd]');
  click('[data-action=checkout]');
  click('#payment button[type=submit]');
  const key = 'simple-pos.store.v1';
  const old = JSON.parse(w.localStorage.getItem(key));
  old.users = old.users.filter((u) => u.role !== 'Manager');
  delete old.concessions;
  delete old.sales[0].discountRate;
  delete old.sales[0].discountLimit;
  const prior = app({ [key]: JSON.stringify(old) });
  prior.click('[data-action=profile]');
  prior.click('[data-login=manager]');
  prior.click('[data-page=settings]');
  prior.enter('#pwd-rate', '5');
  prior.click('#discount-form button[type=submit]');
  prior.click('[data-action=profile]');
  prior.click('[data-login=admin]');
  prior.click('[data-page=transactions]');
  prior.click('tbody [data-receipt]');
  assert.match(prior.find('.receipt').textContent, /PWD.*20%/);
});

test('admin address appears safely on the receipt and retains its saved value on reprint', () => {
  const { w, click, enter, find } = app();
  click('[data-page=settings]');
  assert.ok(find('#store-address')?.value);
  const address = 'Unit 10 <Annex>\nEast Avenue, Quezon City';
  enter('#store-address', address);
  click('#settings-form button[type=submit]');
  click('[data-page=pos]');
  click('[data-add="CP-102"]');
  click('[data-action=checkout]');
  enter('#paid', '100');
  click('#payment button[type=submit]');
  const original = find('.receipt').textContent;
  assert.ok(original.includes(address));
  assert.equal(find('.receipt annex'), null);
  assert.match(original.replace(/\s+/g, ' '), /Cashier.*Alex Rivera.*Amount given.*₱100.00.*Change.*₱5.00/);
  const next = app(w.localStorage);
  next.click('[data-page=settings]');
  assert.equal(next.find('#store-address').value, address);
  next.enter('#store-address', 'New location');
  next.click('#settings-form button[type=submit]');
  next.click('[data-page=transactions]');
  next.click('tbody [data-receipt]');
  assert.equal(next.find('.receipt').textContent, original);
});
