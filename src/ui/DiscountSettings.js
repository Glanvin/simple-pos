import { Pricing, concessionNames } from '../domain/Pricing.js';
import { cents, format } from '../domain/products.js';
import { field } from './markup.js';

const exampleBase = 60000;

export class DiscountSettings {
  static #example(rule) {
    const discount = Pricing.concessionDiscount(exampleBase, rule);
    return `${format(discount)} off · ${format(exampleBase - discount)} due`;
  }

  static #group(name, rule) {
    const key = name.toLowerCase();
    return `<fieldset data-rule="${name}">
      <legend>${name}</legend>
      <div class="fields">
        ${field(
          key + '-rate',
          'Discount (%)',
          rule.rate,
          'type="number" step="0.01" min="0" max="100" inputmode="decimal"'
        )}
        <div class="field">
          <label for="${key}-limit">Max discount (₱)</label>
          <input class="form-control" type="number" id="${key}-limit" min="0" max="99999999.99" step="0.01"
            inputmode="decimal" placeholder="No limit" value="${
              rule.limit == null ? '' : (rule.limit / 100).toFixed(2)
            }">
        </div>
      </div>
      <div class="discount-example"><span>${format(exampleBase)} VAT-free</span>
      <output id="${key}-example" for="${key}-rate ${key}-limit">${this.#example(rule)}</output></div>
    </fieldset>`;
  }

  static markup(rules) {
    return `<section class="panel preferences discount-settings">
      <h2>Senior &amp; PWD discounts</h2>
      <p>Set the maximum discount per order. Leave the limit blank for no cap. VAT removal is separate.</p>
      <form id="discount-form">
        ${concessionNames.map((name) => this.#group(name, rules[name])).join('')}
        <small>Demo only. Custom rates and limits may fall below required benefits.</small>
        <button type="submit" class="btn btn-primary">Save discounts</button>
      </form>
    </section>`;
  }

  static #read(group) {
    const [rate, limit] = group.querySelectorAll('input');
    return { rate: rate.valueAsNumber, limit: limit.value === '' ? null : cents(limit.value) };
  }

  static preview(group) {
    const output = group.querySelector('output');
    if (group.querySelector('input:invalid')) {
      output.textContent = 'Check the values above';
      return;
    }
    try {
      output.textContent = this.#example(this.#read(group));
    } catch {
      output.textContent = 'Enter up to two decimal places';
    }
  }

  static read(form) {
    return Object.fromEntries(
      Array.from(form.querySelectorAll('[data-rule]'), (group) => [group.dataset.rule, this.#read(group)])
    );
  }
}
