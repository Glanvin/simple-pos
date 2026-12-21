import { cents, format, methods } from '../domain/products.js';
import { vouchers, concessionNames } from '../domain/Pricing.js';
import { esc, field, methodIcons, secondary } from './markup.js';
import { icon } from './icons.js';
import { totals } from './Receipt.js';

export class Checkout {
  #replace = true;
  #approved = false;
  constructor(store, dialogs) {
    this.store = store;
    this.dialogs = dialogs;
  }

  find(selector) {
    return this.dialogs.dialog.querySelector(selector);
  }

  discounts() {
    const { discountName } = this.store.cart;
    this.dialogs.show(
      'Order discount',
      `
      <p>Choose one discount for this order.</p>
      <div class="discount-grid">
        ${Object.entries(vouchers)
          .map(
            ([code, v]) => `<button data-voucher="${code}" aria-pressed="${discountName === code}">
          ${code}<small>${v.label}</small></button>`
          )
          .join('')}
      </div>
      <form id="voucher-form">
        ${field(
          'voucher',
          'Voucher code',
          '',
          'maxlength="32" autocomplete="off" autocapitalize="characters"'
        )}
        <button type="submit" class="btn btn-primary">Apply</button>
      </form>
      <div class="concession"><h2>Senior &amp; PWD</h2>
      <p>Use a separate order for the eligible diner. Discounts apply after removing VAT.</p>
      <div class="discount-grid">
        ${concessionNames
          .map((name) => {
            const { rate, limit } = this.store.concessions[name];
            return `<button data-discount="${name.toLowerCase()}" aria-pressed="${discountName === name}">
            ${name}<small>${rate}% · ${limit == null ? 'No limit' : 'max ' + format(limit)}</small></button>`;
          })
          .join('')}
      </div></div>
      ${
        discountName
          ? `<button class="remove" data-discount="none">Remove ${esc(discountName)} discount</button>`
          : ''
      }
      `,
      'discount-modal'
    );
  }

  open(fromKeyboard = false) {
    const order = this.store.cart;
    if (!order.items.length) return;
    this.#replace = true;
    this.#approved = false;
    this.dialogs.show(
      'Checkout',
      `<form id="payment">
      <div class="payment-grid">
      <div><div class="order-summary">${totals(order, 'Amount due')}</div>
      <fieldset><legend>Payment method</legend><div class="payment-methods">
        ${methods
          .map(
            (m) =>
              `<label><input type="radio" name="method" value="${m}" ${m === 'Cash' ? 'checked' : ''}>${icon(
                methodIcons[m]
              )}${m}</label>`
          )
          .join('')}
      </div></fieldset></div>
      <div class="tender-panel">
        ${this.#cash(order)}
        <div id="simulated" hidden>${icon(
          'credit-card'
        )}<strong>Demo payment</strong><p>No money will be transferred.</p></div>
        ${this.#terminal(order)}
      </div></div>
      <div class="actions end">${secondary('close', 'Cancel')}
      <button type="submit" class="btn btn-primary">Complete sale</button></div></form>`,
      'checkout-modal'
    );
    const field = this.find('#paid');
    const touch = field.ownerDocument.defaultView.matchMedia?.('(any-pointer: coarse)').matches;
    if (fromKeyboard || !touch) {
      field.focus({ preventScroll: true });
      field.select();
    }
  }

  #cash({ total }) {
    const denominations = [100, 200, 500, 1000].filter((n) => n * 100 >= total);
    return `<div id="cash">
      <div class="line cash-label"><label for="paid">Cash received (₱)</label><button class="text-btn" type="button" data-action="clear-paid">Clear</button></div>
      <input class="form-control" id="paid" type="text" inputmode="none" autocomplete="off" required value="${(
        total / 100
      ).toFixed(2)}">
      <div class="tenders"><button type="button" data-tender="exact">Exact</button>
      ${denominations.map((n) => `<button type="button" data-tender="${n}">₱${n}</button>`).join('')}</div>
      <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '.', 0]
        .map((n) => `<button type="button" data-digit="${n}">${n}</button>`)
        .join('')}
        <button type="button" data-action="backspace" aria-label="Backspace">${icon('backspace')}</button>
      </div>
      <div class="line balance"><span>Change</span><strong id="change" aria-live="polite">${format(
        0
      )}</strong></div>
    </div>`;
  }

  #terminal({ total }) {
    return `<div id="terminal" hidden>
      <fieldset><legend>Contactless payment</legend>
        <div class="payment-methods">
          <label><input type="radio" name="reader" value="demo" checked>Demo</label>
          <label><input type="radio" name="reader" value="external">External terminal</label>
        </div>
      </fieldset>
      <div id="demo-reader">
        <div class="tap-symbol">${icon('wifi')}</div>
        <strong id="tap-status" role="status">Ready for a simulated tap</strong>
        <p>No card is read or charged.</p>
        <div class="actions">
          ${secondary('decline', 'Decline')}
          <button type="button" class="btn btn-primary" data-action="approve">Simulate tap</button>
        </div>
      </div>
      <fieldset id="external-reader" hidden disabled>
        <legend class="visually-hidden">Record a separate payment</legend>
        <p>Charge ${format(
          total
        )} on a separate reader. Enter only the approval reference. Never enter card details.</p>
        ${field(
          'reference',
          'Terminal reference',
          '',
          'maxlength="32" autocapitalize="characters" autocomplete="off"'
        )}
        <label class="confirmation"><input type="checkbox" id="confirmed" required> Reader approved ${format(
          total
        )}</label>
      </fieldset>
    </div>`;
  }

  press(button) {
    const { digit, tender, action } = button.dataset;
    if (action === 'approve' || action === 'decline') {
      this.#approved = action === 'approve';
      this.find('#tap-status').textContent = this.#approved
        ? 'Demo tap approved'
        : 'Tap declined. Try again or switch methods.';
      this.find('#demo-reader').classList.toggle('approved', this.#approved);
      this.find('[data-action=approve]').textContent = this.#approved ? 'Approved' : 'Retry tap';
      this.find('[data-action=approve]').disabled = this.#approved;
      this.find('[data-action=decline]').disabled = this.#approved;
      this.#syncSubmit();
      if (this.#approved) this.find('button[type=submit]').focus();
      return;
    }
    const field = this.find('#paid');
    if (tender) {
      field.value = (tender === 'exact' ? this.store.cart.total / 100 : Number(tender)).toFixed(2);
      this.#replace = true;
    } else if (digit) {
      let value = this.#replace ? '' : field.value;
      if (digit === '.' && !value) value = '0';
      if (!/^\d{1,8}(\.\d{0,2})?$/.test(value + digit)) return;
      field.value = value + digit;
      this.#replace = false;
    } else if (action === 'backspace' || action === 'clear-paid') {
      field.value = action === 'backspace' ? field.value.slice(0, -1) : '';
      this.#replace = false;
    } else return;
    this.changeDue();
  }

  changeDue(manual = false) {
    if (manual) this.#replace = false;
    const value = this.find('#paid').value;
    const change = this.find('#change');
    try {
      const diff = cents(value.replace(/\.$/, '') || '0') - this.store.cart.total;
      change.textContent = diff < 0 ? format(-diff) + ' short' : format(diff);
      change.classList.toggle('short', diff < 0);
    } catch {
      change.textContent = 'Check amount';
      change.classList.add('short');
    }
    this.find('[role=alert]').replaceChildren();
  }

  editReference() {
    this.find('#confirmed').checked = false;
    this.find('[role=alert]').replaceChildren();
    this.#syncSubmit();
  }

  change(target) {
    if (target.id === 'confirmed') return this.#syncSubmit();
    const form = this.find('#payment');
    const method = form.elements.method.value;
    const tap = method === 'Tap to Pay';
    const external = tap && form.elements.reader.value === 'external';
    this.find('#cash').hidden = this.find('#paid').disabled = method !== 'Cash';
    this.find('#simulated').hidden = tap || method === 'Cash';
    this.find('#terminal').hidden = !tap;
    this.find('#external-reader').hidden = this.find('#external-reader').disabled = !external;
    this.find('#demo-reader').hidden = external;
    this.find('#confirmed').checked = false;
    this.#approved = false;
    this.find('#demo-reader').classList.remove('approved');
    this.find('#tap-status').textContent = 'Ready for a simulated tap';
    this.find('[data-action=approve]').textContent = 'Simulate tap';
    this.find('[data-action=approve]').disabled = this.find('[data-action=decline]').disabled = false;
    this.find('[role=alert]').replaceChildren();
    this.#syncSubmit();
  }

  #approval() {
    const mode = this.find('#payment').elements.reader.value;
    return {
      mode,
      approved: mode === 'demo' ? this.#approved : this.find('#confirmed').checked,
      reference: this.find('#reference').value,
    };
  }

  #syncSubmit() {
    const tap = this.find('#payment').elements.method.value === 'Tap to Pay';
    const approval = this.#approval();
    const submit = this.find('button[type=submit]');
    submit.disabled = tap && !approval.approved;
    submit.textContent = tap && approval.mode === 'external' ? 'Record sale' : 'Complete sale';
  }

  submit() {
    const method = this.find('#payment').elements.method.value;
    const paid = method === 'Cash' ? cents(this.find('#paid').value.replace(/\.$/, '')) : 0;
    return this.store.checkout(method, paid, new Date(), this.#approval());
  }
}
