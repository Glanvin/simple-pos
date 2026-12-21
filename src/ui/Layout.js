import { DiscountSettings } from './DiscountSettings.js';
import { icon } from './icons.js';
import { esc, avatar, logo, header, field } from './markup.js';
export const pages = {
  dashboard: ['Dashboard', 'grid-fill'],
  pos: ['Point of Sale', 'cart3'],
  transactions: ['Transactions', 'receipt'],
  inventory: ['Inventory', 'box-seam'],
  reports: ['Sales Reports', 'bar-chart-line'],
  accounts: ['Accounts', 'people'],
  settings: ['Settings', 'gear'],
};
export const adminPages = ['inventory', 'reports', 'accounts'];

export class Layout {
  constructor(store) {
    this.store = store;
  }
  page = 'dashboard';
  profiles() {
    return this.store.users
      .map(
        (u) => `<button class="profile-row" data-login="${u.id}">${avatar(u)}
    <span><strong>${esc(u.name)}</strong><small>${u.role}</small></span>
    ${u.id === this.store.user?.id ? icon('check2') : icon('chevron-right')}</button>`
      )
      .join('');
  }

  signInPage() {
    return `<main class="login" id="main"><section class="panel">${logo}
    <h1>Sign in</h1><p>Choose a demo account to explore the store.</p>
    <div class="profiles">${this.profiles()}</div>
    <form id="signin"><label for="username">Username</label>
      <input class="form-control" id="username" autocomplete="username" required>
      <label for="pin">PIN</label><input class="form-control" type="password" id="pin" inputmode="numeric" autocomplete="current-password" required>
      <div role="alert" class="error"></div><button class="btn btn-primary" type="submit">Sign in</button>
    </form><small>${this.store.users
      .map((u) => esc(u.id) + ' / ' + esc(u.pin))
      .join(' &nbsp; · &nbsp; ')}</small></section></main>`;
  }

  navLink(key) {
    const [name, symbol] = pages[key];
    return `<button class="nav-item" data-page="${key}" ${key === this.page ? 'aria-current="page"' : ''}>
    ${icon(symbol)}<span>${name}</span></button>`;
  }

  nav() {
    return `<nav aria-label="Main navigation">
    <div class="nav-group"><p>Workspace</p>${['dashboard', 'pos', 'transactions']
      .map((key) => this.navLink(key))
      .join('')}</div>
    ${
      this.store.isAdmin
        ? `<div class="nav-group"><p>Management</p>${adminPages
            .map((key) => this.navLink(key))
            .join('')}</div>`
        : ''
    }
    <div class="nav-bottom">${this.store.canManageDiscounts ? this.navLink('settings') : ''}
      <button class="nav-item" data-action="logout">${icon(
        'box-arrow-right'
      )}<span>Sign out</span></button></div>
  </nav>`;
  }

  workspace(content) {
    const user = this.store.user;
    return `<aside class="sidebar">${logo}${this.nav()}</aside>
  <div class="workspace">
    <header class="topbar">
      <button class="icon-btn menu-btn" data-action="menu" aria-label="Toggle navigation">${icon(
        'list'
      )}</button>
      <span class="divider"></span><span class="store">${icon('shop')}${esc(this.store.name)}</span>
      <button class="icon-btn bell" data-action="alerts" aria-label="Stock notifications, ${
        this.store.lowStock.length
      } alerts">${icon('bell')}${this.store.lowStock.length ? '<span></span>' : ''}</button>
      <span class="divider"></span><button class="profile" data-action="profile" aria-label="${esc(
        user.name
      )}, ${user.role}. Switch account">
        ${avatar(user)}<span class="profile-text"><strong>${esc(user.name)}</strong><small>${
      user.role
    }</small></span>${icon('chevron-down')}</button>
    </header>
    <main id="main" tabindex="-1">${content}</main>
  </div>`;
  }
  accounts() {
    return (
      header('Accounts', 'Demo profiles for this store') +
      `<div class="account-grid">${this.store.users
        .map(
          (u) => `
    <section class="panel account">${avatar(u)}<h2>${esc(u.name)}</h2><p>${u.role}</p>
      <p>${
        u.role === 'Admin'
          ? 'Manage inventory, review all sales and issue refunds.'
          : u.role === 'Manager'
          ? 'Set Senior and PWD discounts and use the register.'
          : 'Use the register and review personal transactions.'
      }</p>
      <div class="line"><span>Username</span><strong>${u.id}</strong></div>
      <div class="line"><span>Demo PIN</span><strong>${u.pin}</strong></div>
      <button class="btn btn-outline-secondary wide" data-login="${u.id}" ${
            u === this.store.user ? 'disabled' : ''
          }>${u === this.store.user ? 'Current account' : 'Switch to ' + u.role.toLowerCase()}</button>
    </section>`
        )
        .join('')}</div>`
    );
  }

  settings() {
    const title = header('Settings', 'Manage your local demo');
    const discounts = DiscountSettings.markup(this.store.concessions);
    if (!this.store.isAdmin) return title + discounts;
    return (
      title +
      `<div class="settings-grid">
    <section class="panel preferences"><h2>Store details</h2>
      <form id="settings-form">${field('store-name', 'Store name', this.store.name, 'maxlength="35"')}
        <div class="field">
          <label for="store-address">Store address on receipts</label>
          <textarea class="form-control" id="store-address" rows="2" maxlength="160"
            placeholder="Street, city and postal code">${esc(this.store.address)}</textarea>
        </div>
        ${field(
          'stock-limit',
          'Low-stock threshold',
          this.store.threshold,
          'type="number" min="0" max="9999"'
        )}
        <div class="fields">
          ${field(
            'vat-rate',
            'VAT rate (%)',
            this.store.vatRate,
            'type="number" step="0.01" min="0" max="100" inputmode="decimal"'
          )}
          <div class="field"><label for="vat-mode">Product prices</label>
            <select class="form-select" id="vat-mode">
              <option value="inclusive" ${
                this.store.vatMode === 'inclusive' ? 'selected' : ''
              }>Include VAT</option>
              <option value="exclusive" ${
                this.store.vatMode === 'exclusive' ? 'selected' : ''
              }>Exclude VAT</option>
            </select>
          </div>
        </div>
        <p class="help">Changes apply to open and future orders. New receipts keep these details when reprinted.</p>
        <button class="btn btn-primary" type="submit">Save changes</button></form></section>
    ${discounts}
    <section class="panel preferences"><h2>Demo data</h2>
      <p>This store saves its records in this browser. Resetting replaces all products, transactions and settings with fresh sample data.</p>
      <button class="btn btn-outline-danger" data-action="reset">Reset demo data</button></section></div>`
    );
  }
}
