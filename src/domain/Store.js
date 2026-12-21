import { Pricing } from './Pricing.js';
import { Terminal } from './Terminal.js';
import { Cart } from './Cart.js';
import { SalesReport } from './SalesReport.js';
import { methods, parseProduct, sum } from './products.js';
import { demoAddress, manager, seed } from '../data/seed.js';

function freezeRecords(records) {
  if (Object.isFrozen(records)) return records;
  for (const record of records) {
    if (Object.isFrozen(record)) continue;
    if (record.items) freezeRecords(record.items);
    Object.freeze(record);
  }
  return Object.freeze(records);
}

export class Store {
  #repository;
  #state;
  #profile;
  #cart = new Cart();
  #pricing;
  #discount;

  constructor(repository, now = new Date()) {
    this.#repository = repository;
    const existing = repository.load();
    if (existing) {
      // Give older demo stores the new profile without reseeding their inventory or sales.
      if (existing.users.some((u) => u.role === 'Admin') && !existing.users.some((u) => u.id === manager.id))
        existing.users = [...existing.users, manager];
      this.#adopt(existing);
    } else this.#save(seed(now));
    this.#profile = repository.profile;
  }

  #adopt(data) {
    freezeRecords(data.products);
    freezeRecords(data.sales);
    freezeRecords(data.users);
    this.#state = data;
    this.#pricing = new Pricing(data.vatRate, data.vatMode, data.concessions);
    this.#cart.reconcile(data.products);
    if (!this.#cart.items.length) this.#discount = undefined;
  }

  #save(next) {
    // A failed write leaves the visible store and pending order intact.
    this.#repository.save(next);
    this.#adopt(next);
  }

  get user() {
    return this.users.find((u) => u.id === this.#profile);
  }
  get isAdmin() {
    return this.user?.role === 'Admin';
  }
  get canManageDiscounts() {
    return this.isAdmin || this.user?.role === 'Manager';
  }
  get concessions() {
    return this.#pricing.concessions;
  }
  get users() {
    return this.#state.users;
  }
  get name() {
    return this.#state.storeName;
  }
  get address() {
    return this.#state.storeAddress ?? demoAddress;
  }
  get threshold() {
    return this.#state.threshold;
  }
  get products() {
    return this.#state.products;
  }
  get lowStock() {
    return this.products.filter((p) => p.stock <= this.threshold);
  }
  get categories() {
    return [...new Set(this.products.map((p) => p.category))].sort();
  }
  get vatMode() {
    return this.#pricing.vatMode;
  }
  get vatRate() {
    return this.#pricing.vatRate;
  }

  get cart() {
    const { items, total } = this.#cart.summary;
    return { items, ...this.#pricing.quote(total, this.#discount) };
  }
  applyDiscount(type, code) {
    if (!this.#cart.items.length) throw Error('Add a product first.');
    this.#discount = Pricing.discount(type, code);
  }

  quantityInCart(sku) {
    return this.#cart.quantity(sku);
  }
  clearCart() {
    this.#discount = undefined;
    this.#cart.clear();
  }
  get sales() {
    if (!this.user) return [];
    if (this.isAdmin) return this.#state.sales;
    return this.#state.sales.filter((s) => s.user === this.#profile);
  }

  #requireAdmin() {
    if (!this.isAdmin) throw Error('Admin access required.');
  }

  selectProfile(id) {
    if (id && !this.users.some((u) => u.id === id)) throw Error('Unknown profile.');
    this.#repository.profile = id;
    this.#profile = id;
    this.clearCart();
  }

  signIn(username, pin) {
    const user = this.users.find((u) => u.id === username.trim().toLowerCase() && u.pin === pin);
    if (!user) return false;
    this.selectProfile(user.id);
    return true;
  }

  cashier(id) {
    return this.users.find((u) => u.id === id)?.name ?? 'Former employee';
  }

  report(days, now = new Date(), offset = 0) {
    return new SalesReport(this.sales, days, now, offset);
  }

  bestSellers(period, now = new Date()) {
    return SalesReport.bestSellers(this.sales, period, now);
  }

  adjust(sku, change) {
    if (!this.user) throw Error('Sign in to start a sale.');
    const product = this.products.find((p) => p.sku === sku);
    if (!product) throw Error('Unknown product.');
    this.#cart.adjust(product, change);
    if (!this.#cart.items.length) this.#discount = undefined;
  }

  checkout(method, paid, now = new Date(), approval) {
    if (!this.user || !methods.includes(method)) throw Error('Select an account and payment method.');
    const items = this.#cart.snapshot();
    const quote = this.#pricing.quote(sum(items), this.#discount);
    const { total } = quote;
    const terminal =
      method === 'Tap to Pay' ? Terminal.record(approval, this.#state.sales, this.#state.nextId) : {};
    if (method !== 'Cash') paid = total;
    if (!Number.isSafeInteger(paid) || paid < total) throw Error('Cash received must cover the total.');
    const receipt = {
      id: this.#state.nextId,
      at: now.toISOString(),
      user: this.#profile,
      storeName: this.name,
      storeAddress: this.address,
      cashierName: this.user.name,
      items: Pricing.allocate(items, quote),
      method,
      ...terminal,
      ...quote,
      paid,
      change: paid - total,
    };
    const products = this.products.map((p) => ({ ...p, stock: p.stock - this.#cart.quantity(p.sku) }));
    this.#save({ ...this.#state, products, sales: [receipt, ...this.#state.sales], nextId: receipt.id + 1 });
    this.clearCart();
    return receipt;
  }

  refund(id) {
    this.#requireAdmin();
    const sale = this.#state.sales.find((s) => s.id === id);
    if (!sale || sale.refunded) throw Error('This sale cannot be refunded.');
    const products = this.products.map((p) => {
      const item = sale.items.find((i) => i.sku === p.sku);
      return item ? { ...p, stock: p.stock + item.qty } : p;
    });
    const sales = this.#state.sales.map((s) => (s === sale ? { ...s, refunded: true } : s));
    this.#save({ ...this.#state, products, sales });
  }

  saveProduct(fields, originalSku) {
    this.#requireAdmin();
    const product = parseProduct(fields);
    const existing = this.products.find((p) => p.sku === product.sku);
    if (originalSku && (originalSku !== product.sku || !existing))
      throw Error('The product SKU cannot change.');
    if (!originalSku && existing) throw Error('A product with that SKU already exists.');
    const products = existing
      ? this.products.map((p) => (p === existing ? { ...p, ...product } : p))
      : [product, ...this.products];
    this.#save({ ...this.#state, products });
  }

  deleteProduct(sku) {
    this.#requireAdmin();
    this.#save({ ...this.#state, products: this.products.filter((p) => p.sku !== sku) });
  }

  applyImport(preview) {
    this.#requireAdmin();
    if (preview.source !== this.products)
      throw Error('Inventory changed. Preview the file again before importing.');
    this.#save({ ...this.#state, products: preview.products });
  }

  updateDiscounts(rules) {
    if (!this.canManageDiscounts) throw Error('Admin or manager access required.');
    this.#save({ ...this.#state, concessions: Pricing.rules(rules) });
  }

  updateSettings(name, threshold, vatRate = this.vatRate, vatMode = this.vatMode, address = this.address) {
    this.#requireAdmin();
    const storeName = name.trim();
    const storeAddress = address.replace(/\r\n?/g, '\n').trim();
    if (storeAddress.length > 160) throw Error('Enter a store address of up to 160 characters.');
    if (!storeName || storeName.length > 35) throw Error('Enter a store name of up to 35 characters.');
    if (!Number.isInteger(threshold) || threshold < 0 || threshold > 9999)
      throw Error('Invalid low-stock threshold.');
    const pricing = new Pricing(vatRate, vatMode, this.concessions);
    this.#save({ ...this.#state, storeName, storeAddress, threshold, ...pricing });
  }

  reset() {
    this.#requireAdmin();
    this.#save(seed());
    this.clearCart();
  }
}
