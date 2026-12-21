// Round once to the nearest centavo, even for large imported quantities.
function portion(amount, numerator, denominator) {
  const product = BigInt(amount) * BigInt(numerator);
  return Number((product + BigInt(Math.floor(denominator / 2))) / BigInt(denominator));
}

export const vouchers = {
  SAVE10: { label: '10% off', amount: (subtotal) => portion(subtotal, 10, 100) },
  LESS50: { label: '₱50 off', amount: (subtotal) => Math.min(subtotal, 5000) },
};

export const concessionNames = ['Senior', 'PWD'];
const defaultRule = { rate: 20, limit: null };
const defaults = { Senior: defaultRule, PWD: defaultRule };

function validPercent(rate) {
  return Number.isFinite(rate) && rate >= 0 && rate <= 100 && Number(rate.toFixed(2)) === rate;
}

export class Pricing {
  constructor(vatRate = 12, vatMode = 'inclusive', concessions = defaults) {
    if (!validPercent(vatRate) || !['inclusive', 'exclusive'].includes(vatMode))
      throw Error('Choose a VAT mode and a rate from 0 to 100 with up to two decimals.');
    this.vatRate = vatRate;
    this.vatMode = vatMode;
    this.concessions = Pricing.rules(concessions);
  }

  static rules(input) {
    const rules = {};
    for (const name of concessionNames) {
      const { rate, limit } = input?.[name] ?? {};
      if (!validPercent(rate)) throw Error(name + ' rate must be 0–100% with up to two decimals.');
      if (limit !== null && (!Number.isSafeInteger(limit) || limit < 0 || limit > 9999999999))
        throw Error(name + ' limit must be a valid peso amount or blank.');
      rules[name] = Object.freeze({ rate, limit });
    }
    return Object.freeze(rules);
  }

  static concessionDiscount(base, { rate, limit }) {
    const amount = portion(base, Math.round(rate * 100), 10000);
    return Math.min(amount, limit ?? amount);
  }

  static discount(type, input = '') {
    if (type === 'none') return;
    if (type === 'senior' || type === 'pwd') return type === 'senior' ? 'Senior' : 'PWD';
    const code = input.trim().toUpperCase();
    if (type === 'voucher' && Object.hasOwn(vouchers, code)) return code;
    throw Error('Unknown voucher. Try SAVE10 or LESS50.');
  }

  quote(subtotal, discountName = '') {
    if (!Number.isSafeInteger(subtotal)) throw Error('Order exceeds the register limit.');
    const { vatRate, vatMode } = this;
    const rate = Math.round(vatRate * 100);
    const included = vatMode === 'inclusive';
    const exempt = Object.hasOwn(this.concessions, discountName);
    const rule = this.concessions[discountName];
    const vatRemoved = exempt && included ? portion(subtotal, rate, 10000 + rate) : 0;
    const discount = exempt
      ? Pricing.concessionDiscount(subtotal - vatRemoved, rule)
      : vouchers[discountName]?.amount(subtotal) ?? 0;
    const discounted = subtotal - vatRemoved - discount;
    const vat = exempt ? 0 : portion(discounted, rate, included ? 10000 + rate : 10000);
    const total = discounted + (included ? 0 : vat);
    if (!Number.isSafeInteger(total)) throw Error('Order exceeds the register limit.');
    return {
      subtotal,
      discountName,
      discount,
      vatRate,
      vatMode,
      vatRemoved,
      vat,
      exempt,
      total,
      ...(exempt ? { discountRate: rule.rate, discountLimit: rule.limit } : {}),
    };
  }

  // Split the final amount proportionally. Rounding cumulative totals keeps
  // the sum of all product and category amounts equal to the receipt.
  static allocate(items, { total, subtotal }) {
    let gross = 0;
    let allocated = 0;
    return items.map((item) => {
      gross += item.price * item.qty;
      const running = portion(total, gross, subtotal);
      const net = running - allocated;
      allocated = running;
      return { ...item, net };
    });
  }
}
