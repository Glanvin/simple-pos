export function relativeDate(now, offset) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
}

function countProduct(products, item) {
  const product = products.get(item.sku) ?? { ...item, qty: 0, total: 0 };
  product.qty += item.qty;
  product.total += item.net ?? item.qty * item.price;
  products.set(item.sku, product);
}

const rank = (products) =>
  [...products.values()].sort((a, b) => b.qty - a.qty || b.total - a.total || a.sku.localeCompare(b.sku));

// Calendar days follow the register's local time, including DST changes.
export class SalesReport {
  static bestSellers(sales, period, now) {
    const starts = {
      week: relativeDate(now, -((now.getDay() + 6) % 7)),
      month: new Date(now.getFullYear(), now.getMonth(), 1),
      all: -Infinity,
    };
    if (!Object.hasOwn(starts, period)) throw Error('Choose a best-seller period.');
    const products = new Map();
    for (const sale of sales) {
      const at = new Date(sale.at);
      if (sale.refunded || at < starts[period] || at > now) continue;
      for (const item of sale.items) countProduct(products, item);
    }
    return rank(products);
  }

  constructor(sales, days, now = new Date(), offset = 0) {
    this.dates = Array.from({ length: days }, (_, i) => relativeDate(now, 1 - days - offset + i));
    this.byDay = this.dates.map((date) => ({ date, total: 0, orders: 0, payments: {} }));
    const index = new Map(this.byDay.map((day) => [day.date.toDateString(), day]));
    const products = new Map(),
      categories = new Map();
    this.receipts = [];
    this.total = this.units = this.orders = this.discounts = this.vat = this.vatRemoved = 0;
    this.legacy = false;

    for (const sale of sales) {
      const day = index.get(new Date(sale.at).toDateString());
      if (!day) continue;
      this.receipts.push(sale);
      if (sale.refunded) continue;
      day.total += sale.total;
      day.orders++;
      day.payments[sale.method] = (day.payments[sale.method] ?? 0) + sale.total;
      this.total += sale.total;
      this.orders++;
      this.vat += sale.vat ?? 0;
      this.vatRemoved += sale.vatRemoved ?? 0;
      this.discounts += sale.discount ?? 0;
      if (sale.vat === undefined) this.legacy = true;
      for (const item of sale.items) {
        const amount = item.net ?? item.qty * item.price;
        this.units += item.qty;
        countProduct(products, item);
        categories.set(item.category, (categories.get(item.category) ?? 0) + amount);
      }
    }
    this.categories = Array.from(categories, ([name, total]) => ({ name, total })).sort(
      (a, b) => b.total - a.total
    );
    this.top = rank(products);
    this.daily = this.byDay.map((day) => day.total);
  }

  get average() {
    return this.orders ? Math.round(this.total / this.orders) : 0;
  }
}
