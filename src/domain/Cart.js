import { line, sum } from './products.js';

export class Cart {
  #entries = new Map();

  get items() {
    return Array.from(this.#entries.values(), ({ product, qty }) => ({ ...product, qty }));
  }

  get summary() {
    const items = this.items;
    return { items, total: sum(items) };
  }

  quantity(sku) {
    return this.#entries.get(sku)?.qty ?? 0;
  }

  adjust(product, change) {
    const qty = this.quantity(product.sku) + change;
    if (!Number.isInteger(change) || qty < 0 || qty > product.stock) {
      throw Error('Check the available stock for ' + product.sku + '.');
    }
    if (qty === 0) this.#entries.delete(product.sku);
    else this.#entries.set(product.sku, { product, qty });
  }

  // Reprice open orders after inventory edits, without touching historical receipts.
  reconcile(products) {
    for (const [sku, entry] of this.#entries) {
      const product = products.find((p) => p.sku === sku);
      if (!product?.stock) this.#entries.delete(sku);
      else this.#entries.set(sku, { product, qty: Math.min(entry.qty, product.stock) });
    }
  }

  snapshot() {
    if (!this.#entries.size) throw Error('Add a product first.');
    return this.items.map((item) => line(item, item.qty));
  }

  clear() {
    this.#entries.clear();
  }
}
