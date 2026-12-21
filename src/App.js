import { DiscountSettings } from './ui/DiscountSettings.js';
import { Checkout } from './ui/Checkout.js';
import { Receipt } from './ui/Receipt.js';
import { format } from './domain/products.js';
import { DashboardCharts } from './ui/DashboardCharts.js';
import { SalesView } from './ui/SalesView.js';
import { CatalogView } from './ui/CatalogView.js';
import { Layout, pages, adminPages } from './ui/Layout.js';
import { Filters } from './ui/Filters.js';
import { Dialogs } from './ui/Dialogs.js';
import { esc, empty, photo, primary, secondary } from './ui/markup.js';

export class App {
  #filters = new Filters();
  #charts = new DashboardCharts();
  #editing;
  #pendingImport;
  #receipt;

  constructor(document, store, sheets) {
    this.document = document;
    this.window = document.defaultView;
    this.store = store;
    this.sheets = sheets;
    this.dialogs = new Dialogs(document);
    this.checkout = new Checkout(store, this.dialogs);
    this.layout = new Layout(store);
    this.sales = new SalesView(store, this.#filters, this.#charts);
    this.catalog = new CatalogView(store, this.#filters);
  }

  find(selector) {
    return this.document.querySelector(selector);
  }

  start() {
    this.document.addEventListener('keydown', (event) => this.#key(event));
    this.document.addEventListener('click', (event) => this.#onClick(event));
    this.document.addEventListener('submit', (event) => this.#onSubmit(event));
    this.document.addEventListener('input', (event) => this.#onInput(event.target));
    this.document.addEventListener('change', (event) => this.#onChange(event.target));
    this.find('#chart-library')?.addEventListener('load', () => this.#charts.draw(this.document));
    this.#render();
  }

  #key(event) {
    if (
      !this.store.user ||
      event.isComposing ||
      event.defaultPrevented ||
      event.repeat ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      this.dialogs.dialog.open
    )
      return;
    const search = this.find('#search');
    if (event.key === 'F2') {
      event.preventDefault();
      this.#go('pos');
      this.find('#search').focus();
    } else if (
      event.key === '/' &&
      search &&
      !event.target.closest?.('input,select,textarea,[contenteditable]')
    ) {
      event.preventDefault();
      search.focus();
      search.select();
    } else if (this.layout.page === 'pos' && event.key === 'F4') {
      event.preventDefault();
      this.checkout.open(true);
    } else if (
      this.layout.page === 'pos' &&
      event.key === 'Enter' &&
      event.target === search &&
      search.value.trim()
    ) {
      event.preventDefault();
      const matches = this.document.querySelectorAll('[data-add]');
      const match =
        Array.from(matches).find((b) => b.dataset.add === search.value.trim().toUpperCase()) ??
        (matches.length === 1 ? matches[0] : null);
      if (match && !match.disabled) {
        match.click();
        search.value = '';
        this.#onInput(search);
      } else
        this.dialogs.notify(
          match ? 'No more stock available.' : 'Enter an exact SKU or narrow the search to one product.',
          true
        );
    }
  }

  #go(page, stock = '') {
    if (!Object.hasOwn(pages, page) || (adminPages.includes(page) && !this.store.isAdmin)) return;
    if (page === 'settings' && !this.store.canManageDiscounts) return;
    this.layout.page = page;
    this.#filters.reset();
    this.#filters.stock = stock;
    this.dialogs.close();
    this.#render();
    this.find('#main').focus({ preventScroll: true });
    this.window.scrollTo(0, 0);
  }

  #render() {
    this.#charts.destroy();
    const root = this.find('#app');
    if (!this.store.user) {
      this.document.title = 'Sign in · Counterpoint';
      root.innerHTML = this.layout.signInPage();
      return;
    }
    const views = {
      dashboard: () => this.sales.dashboard(),
      pos: () => this.catalog.pos(),
      transactions: () => this.sales.transactions(),
      inventory: () => this.catalog.inventory(),
      reports: () => this.sales.reports(),
      accounts: () => this.layout.accounts(),
      settings: () => this.layout.settings(),
    };
    const page = this.layout.page;
    this.document.title = pages[page][0] + ' · Counterpoint';
    root.innerHTML = this.layout.workspace(views[page]());
    this.#charts.draw(this.document);
  }

  #refreshResults(reset = true) {
    if (reset) this.#filters.page = 1;
    const list = {
      pos: () => this.catalog.matchingCards(),
      inventory: () => this.catalog.inventoryTable(),
      transactions: () => this.sales.transactionRows(),
    };
    this.find('#results').innerHTML = list[this.layout.page]();
  }

  #afterSave(message) {
    this.dialogs.close();
    if (this.layout.page === 'inventory') {
      this.#filters.page = 1;
      if (!this.store.categories.includes(this.#filters.category)) this.#filters.category = '';
    }
    this.#render();
    this.dialogs.notify(message);
  }

  #changeProfile(id) {
    this.store.selectProfile(id);
    this.sales.days = 7;
    this.sales.period = 'week';
    this.#go('dashboard');
  }

  #alerts() {
    const warnings = this.store.lowStock
      .map(
        (p) => `<li>${photo(p)}<span>${esc(p.name)}</span>
      <strong class="status ${p.stock ? 'caution' : 'danger'}">${
          p.stock ? p.stock + ' left' : 'Sold out'
        }</strong></li>`
      )
      .join('');
    this.dialogs.show(
      'Stock notifications',
      warnings
        ? `<ul class="product-list">${warnings}</ul>
      ${this.store.isAdmin ? primary('low-stock', 'Review inventory', 'box-seam') : ''}`
        : empty('All products are above the low-stock threshold.')
    );
  }

  #updateOrder() {
    const focus = this.document.activeElement;
    const attr = ['data-add', 'data-decrease', 'data-increase'].find((a) => focus.hasAttribute(a));
    const list = this.find('.cart-items');
    const scroll = list?.scrollTop ?? 0;
    this.find('#cart').innerHTML = this.catalog.cartContents();
    if (this.find('.cart-items')) this.find('.cart-items').scrollTop = scroll;
    this.find('#results').innerHTML = this.catalog.matchingCards();
    const mobile = this.find('.mobile-order');
    mobile.hidden = !this.store.cart.items.length;
    mobile.textContent = 'View order · ' + format(this.store.cart.total);
    if (attr) this.find(`[${attr}="${focus.getAttribute(attr)}"]`)?.focus({ preventScroll: true });
  }

  #showReceipt(receipt, success = false) {
    if (!receipt) return;
    this.#receipt = new Receipt(receipt, this.store);
    this.dialogs.show(
      success ? 'Sale complete' : 'Receipt #' + receipt.id,
      this.#receipt.dialog(
        this.store.isAdmin && !success && !receipt.refunded,
        !!this.window.navigator.share
      ),
      'receipt-modal'
    );
  }

  #editProduct(sku) {
    this.#editing = this.store.products.find((p) => p.sku === sku);
    this.dialogs.show(
      this.#editing ? 'Edit product' : 'Add product',
      this.catalog.productForm(this.#editing)
    );
  }

  async #previewFile(input) {
    const file = input.files[0];
    this.#pendingImport = null;
    const apply = this.find('[data-action=apply]'),
      preview = this.find('#preview');
    apply.disabled = true;
    this.dialogs.dialog.querySelector('[role=alert]').replaceChildren();
    preview.replaceChildren();
    if (!file) return;
    if (!/\.xlsx$/i.test(file.name) || file.size > 2000000) throw Error('Choose an .xlsx file under 2 MB.');
    preview.textContent = 'Checking workbook…';
    const isActive = () => input.isConnected && this.dialogs.dialog.open && input.files[0] === file;
    try {
      const result = await this.sheets.importInventory(await file.arrayBuffer(), this.store.products);
      if (!isActive()) return;
      this.#pendingImport = result;
      preview.textContent = `${result.added} products to add · ${result.updated} to update`;
      apply.disabled = false;
    } catch (error) {
      if (!isActive()) return;
      preview.replaceChildren();
      throw error;
    }
  }

  async #download(name, workbook) {
    const blob = new this.window.Blob([await workbook], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    this.#saveFile('counterpoint-' + name + '.xlsx', blob);
  }

  #saveFile(filename, blob) {
    const link = this.document.createElement('a');
    link.href = this.window.URL.createObjectURL(blob);
    link.download = filename;
    this.document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => this.window.URL.revokeObjectURL(link.href), 30000);
  }

  #actions = {
    menu: () => {
      if (this.window.getComputedStyle(this.find('#app')).getPropertyValue('--drawer').trim() === '1')
        this.dialogs.show('Menu', this.layout.nav(), 'mobile-nav');
      else this.find('#app').classList.toggle('collapsed');
    },
    close: () => this.dialogs.close(),
    profile: () =>
      this.dialogs.show(
        'Switch account',
        `<div class="profiles">${this.layout.profiles()}</div>
      <p class="help">Demo accounts share this browser’s inventory.</p>${secondary(
        'logout',
        'Sign out',
        'box-arrow-right'
      )}`
      ),
    logout: () => this.#changeProfile(''),
    alerts: () => this.#alerts(),
    'new-sale': () => this.#go('pos'),
    ranking: () => this.dialogs.show('Best sellers', this.sales.bestSellers(true)),
    clear: () => {
      this.store.clearCart();
      this.#updateOrder();
    },
    'view-cart': () => this.find('#cart').scrollIntoView({ block: 'start' }),
    discount: () => this.checkout.discounts(),
    checkout: () => this.checkout.open(),
    ereceipt: () =>
      this.#saveFile(
        'counterpoint-receipt-' + this.#receipt.sale.id + '.html',
        new this.window.Blob([this.#receipt.html], { type: 'text/html;charset=utf-8' })
      ),
    share: () => this.#receipt.share(this.window),
    print: () => this.window.print(),
    prev: () => {
      this.#filters.page--;
      this.#refreshResults(false);
    },
    next: () => {
      this.#filters.page++;
      this.#refreshResults(false);
    },
    'export-sales': () => {
      const receipts =
        this.layout.page === 'reports'
          ? this.store.report(this.sales.days).receipts
          : this.sales.filteredSales();
      if (!receipts.length) throw Error('There are no transactions to export.');
      return this.#download('sales', this.sheets.sales(receipts, this.store.users));
    },
  };

  #management = {
    'low-stock': () => this.#go('inventory', 'low'),
    'add-product': () => this.#editProduct(),
    'delete-product': () =>
      this.dialogs.confirm(
        'Delete product?',
        `Remove ${esc(this.#editing.name)} from the catalog? Past receipts will be kept.`,
        'confirm-delete',
        'Delete product'
      ),
    'confirm-delete': () => {
      this.store.deleteProduct(this.#editing.sku);
      this.#afterSave('Product deleted.');
    },
    refund: () =>
      this.dialogs.confirm(
        'Refund #' + this.#receipt.sale.id + '?',
        'This restores stock and reverses the local sale. Refund external payments separately on the reader.',
        'confirm-refund',
        'Refund sale'
      ),
    'confirm-refund': () => {
      this.store.refund(this.#receipt.sale.id);
      this.#afterSave('Sale refunded.');
    },
    'export-inventory': () => this.#download('inventory', this.sheets.inventory(this.store.products)),
    template: () => this.#download('template', this.sheets.inventory([])),
    import: () => {
      this.#pendingImport = null;
      this.dialogs.show('Import inventory', this.catalog.importForm());
    },
    apply: () => {
      if (!this.#pendingImport) return;
      this.store.applyImport(this.#pendingImport);
      this.#pendingImport = null;
      this.#filters.reset();
      this.#afterSave('Inventory imported.');
    },
    reset: () =>
      this.dialogs.confirm(
        'Reset demo data?',
        'All local changes will be lost, including completed sales and inventory updates.',
        'confirm-reset',
        'Reset demo'
      ),
    'confirm-reset': () => {
      this.store.reset();
      this.sales.days = 7;
      this.#go('dashboard');
      this.dialogs.notify('Sample data restored.');
    },
  };

  #applyDiscount(type, code) {
    this.store.applyDiscount(type, code);
    this.dialogs.close();
    this.#updateOrder();
    this.find('[data-action=discount]').focus({ preventScroll: true });
  }

  #setPeriod(period) {
    this.sales.period = period;
    const modal = this.dialogs.dialog.open;
    this.find('.ranking .best-sellers').outerHTML = this.sales.bestSellers();
    if (modal) this.find('dialog .best-sellers').outerHTML = this.sales.bestSellers(true);
    this.find((modal ? 'dialog' : '.ranking') + ' [data-period="' + period + '"]').focus({
      preventScroll: true,
    });
  }

  async #onClick(event) {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    const d = button.dataset;
    try {
      if (d.login) return this.#changeProfile(d.login);
      if (!this.store.user) return;
      if (d.period) return this.#setPeriod(d.period);
      if (d.discount || d.voucher) return this.#applyDiscount(d.discount || 'voucher', d.voucher);
      if (button.closest('#payment') && d.action !== 'close') return this.checkout.press(button);
      if (d.page) return this.#go(d.page);
      if (d.receipt) return this.#showReceipt(this.store.sales.find((s) => s.id === Number(d.receipt)));
      if (d.edit && this.store.isAdmin) return this.#editProduct(d.edit);
      if (d.add || d.increase || d.decrease) {
        this.store.adjust(d.add || d.increase || d.decrease, d.decrease ? -1 : 1);
        return this.#updateOrder();
      }
      if (Object.hasOwn(this.#actions, d.action)) await this.#actions[d.action]();
      else if (this.store.isAdmin && Object.hasOwn(this.#management, d.action))
        await this.#management[d.action]();
    } catch (error) {
      this.dialogs.error(error);
    }
  }

  #onSubmit(event) {
    event.preventDefault();
    const form = event.target;
    try {
      if (form.id === 'signin') {
        if (this.store.signIn(this.find('#username').value, this.find('#pin').value)) this.#go('dashboard');
        else form.querySelector('[role=alert]').textContent = 'Incorrect username or PIN.';
      } else if (form.id === 'voucher-form' && this.dialogs.dialog.open) {
        this.#applyDiscount('voucher', this.find('#voucher').value);
      } else if (form.id === 'payment' && this.dialogs.dialog.open) {
        const receipt = this.checkout.submit();
        this.#render();
        this.#showReceipt(receipt, true);
      } else if (form.id === 'product-form') {
        const fields = Object.fromEntries(
          ['name', 'category', 'sku', 'price', 'stock'].map((k) => [k, this.find('#product-' + k).value])
        );
        this.store.saveProduct(fields, this.#editing?.sku);
        if (!this.#editing) this.#filters.reset();
        this.#afterSave('Product saved.');
      } else if (form.id === 'discount-form') {
        this.store.updateDiscounts(DiscountSettings.read(form));
        this.#afterSave('Senior and PWD discounts saved.');
      } else if (form.id === 'settings-form') {
        this.store.updateSettings(
          this.find('#store-name').value,
          Number(this.find('#stock-limit').value),
          Number(this.find('#vat-rate').value),
          this.find('#vat-mode').value,
          this.find('#store-address').value
        );
        this.#afterSave('Store settings saved.');
      }
    } catch (error) {
      this.dialogs.error(error);
    }
  }

  #onInput(target) {
    if (target.closest('#discount-form')) {
      DiscountSettings.preview(target.closest('[data-rule]'));
    } else if (target.id === 'search') {
      this.#filters.query = target.value;
      this.#refreshResults();
    } else if (target.id === 'paid') {
      this.checkout.changeDue(true);
    } else if (target.id === 'reference') {
      this.checkout.editReference();
    }
  }

  async #onChange(target) {
    try {
      const filters = { category: 'category', stock: 'stock', 'filter-payment': 'payment' };
      if (Object.hasOwn(filters, target.id)) {
        this.#filters[filters[target.id]] = target.value;
        this.#refreshResults();
      } else if (target.id === 'range') {
        this.sales.days = Number(target.value);
        this.#render();
        this.find('#range').focus({ preventScroll: true });
      } else if (target.id === 'file') await this.#previewFile(target);
      else if (
        target.closest('#payment') &&
        (['reader', 'method'].includes(target.name) || target.id === 'confirmed')
      )
        this.checkout.change(target);
    } catch (error) {
      this.dialogs.error(error);
    }
  }
}
