import {
  esc,
  methodIcons,
  photo,
  empty,
  primary,
  secondary,
  selectOptions,
  range,
  search,
  header,
  table,
} from './markup.js';
import { icon } from './icons.js';
import { format, methods } from '../domain/products.js';
const pct = (v, prev) => (prev ? ((v - prev) / prev) * 100 : 0);
const time = (at) => new Date(at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const date = (at) => new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const longDate = () =>
  new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

export class SalesView {
  constructor(store, filters, charts) {
    this.store = store;
    this.filters = filters;
    this.charts = charts;
  }
  days = 7;
  period = 'week';
  stats(current, previous) {
    const values = [
      ['total', this.store.isAdmin ? 'Total sales' : 'My sales', 'cash-stack', 'blue'],
      ['orders', 'Transactions', 'receipt', 'green'],
      ['units', 'Items sold', 'bag', 'purple'],
      ['average', 'Avg. sale value', 'wallet2', 'orange'],
    ];
    return `<section class="stats" aria-label="Sales summary">${values
      .map(([key, label, symbol, tone]) => {
        const diff = pct(current[key], previous[key]);
        const value =
          key === 'total' || key === 'average' ? format(current[key]) : current[key].toLocaleString('en-US');
        return `<div class="panel metric"><div class="metric-label"><span class="tile ${tone}">${icon(
          symbol
        )}</span>${label}</div>
      <strong class="value">${value}</strong><div class="comparison">
      <span class="${diff < 0 ? 'down' : diff > 0 ? 'up' : ''}">${
          diff
            ? icon(diff < 0 ? 'arrow-down-right' : 'arrow-up-right') +
              '<span class="visually-hidden">' +
              (diff < 0 ? 'Down ' : 'Up ') +
              '</span>'
            : ''
        }${previous[key] ? Math.abs(diff).toFixed(1) + '%' : current[key] ? 'New' : '0%'}</span>
      <span>vs prior ${this.days} days</span></div></div>`;
      })
      .join('')}</section>`;
  }

  dashboard() {
    const now = new Date();
    const r = this.store.report(this.days, now);
    const prev = this.store.report(this.days, now, this.days);
    return (
      header('Dashboard', longDate(), range(this.days) + primary('new-sale', 'New sale')) +
      this.stats(r, prev) +
      `<div class="analytics">${this.charts.markup(r, prev)}
      <section class="panel recent"><div class="panel-title"><h2>Recent transactions</h2>
        <button data-page="transactions" class="text-btn" aria-label="View all transactions">View all</button></div>
        ${this.transactionTable(r.receipts.slice(0, 5), true)}
      </section>
      <section class="panel ranking"><div class="panel-title"><h2>Best sellers</h2>
        <button data-action="ranking" class="text-btn" aria-label="View all top products">View all</button></div>
        ${this.bestSellers()}
      </section></div>`
    );
  }

  bestSellers(full = false) {
    const products = this.store.bestSellers(this.period);
    const periods = { week: 'This week', month: 'This month', all: 'All time' };
    return `<div class="best-sellers"><div class="periods" role="group" aria-label="Best sellers by units sold">
    ${Object.entries(periods)
      .map(
        ([key, label]) =>
          `<button type="button" data-period="${key}" aria-pressed="${key === this.period}">${label}</button>`
      )
      .join('')}
    </div><div aria-live="polite">${this.ranking(full ? products : products.slice(0, 4))}</div></div>`;
  }

  ranking(items) {
    return items.length
      ? `<ol class="product-list">${items
          .map(
            (p) => `<li>${photo(p)}
    <span><strong>${esc(p.name)}</strong><small>${p.qty} sold</small></span><strong>${format(
              p.total
            )}</strong></li>`
          )
          .join('')}</ol>`
      : empty('No products sold in this period.');
  }

  transactionTable(receipts, compact = false) {
    if (!receipts.length) return empty('No transactions found.');
    const today = new Date().toDateString();
    const rows = receipts
      .map(
        (r) => `<tr>
    <th scope="row"><button data-receipt="${r.id}" class="text-btn">#${r.id}</button></th>
    <td>${
      compact && new Date(r.at).toDateString() === today
        ? time(r.at)
        : date(r.at) + (compact ? '' : ' · ' + time(r.at))
    }</td>
    ${compact ? '' : `<td>${esc(r.cashierName ?? this.store.cashier(r.user))}</td>`}
    <td><span class="method">${icon(methodIcons[r.method])}${r.method}</span></td>
    <td><strong>${format(r.total)}</strong></td>
    <td>${
      r.refunded
        ? '<span class="status neutral">Refunded</span>'
        : '<span class="status success">Completed</span>'
    }</td>
    </tr>`
      )
      .join('');
    return table(
      'Transactions',
      [
        'Receipt',
        compact ? 'Time' : 'Date & time',
        ...(compact ? [] : ['Cashier']),
        'Payment',
        'Total',
        'Status',
      ],
      rows
    );
  }

  filteredSales() {
    return this.store.sales.filter(
      (s) =>
        (!this.filters.payment || s.method === this.filters.payment) &&
        (
          '#' +
          s.id +
          ' ' +
          (s.cashierName ?? this.store.cashier(s.user)) +
          ' ' +
          (s.reference ?? '') +
          ' ' +
          (s.discountName ?? '') +
          ' ' +
          (s.refunded ? 'refunded' : 'completed')
        )
          .toLowerCase()
          .includes(this.filters.query.toLowerCase())
    );
  }

  transactions() {
    return (
      header(
        'Transactions',
        this.store.isAdmin ? 'Store sales and refunds' : 'Your sales and refunds',
        secondary('export-sales', 'Export XLSX', 'download')
      ) +
      `<section class="panel"><div class="toolbar">${search(
        'Search receipt, reference, cashier or status',
        this.filters.query
      )}
      <select class="form-select" aria-label="Payment method" id="filter-payment"><option value="">All payments</option>${selectOptions(
        methods,
        this.filters.payment
      )}</select>
      </div><div id="results">${this.transactionRows()}</div></section>`
    );
  }

  transactionRows() {
    return this.filters.paginate(this.filteredSales(), (receipts) => this.transactionTable(receipts));
  }
  reports() {
    const r = this.store.report(this.days);
    const rows = r.byDay
      .toReversed()
      .map(
        (day) =>
          `<tr><th scope="row">${date(day.date)}</th><td>${day.orders}</td>${methods
            .map((method) => '<td>' + format(day.payments[method] ?? 0) + '</td>')
            .join('')}<td><strong>${format(day.total)}</strong></td></tr>`
      )
      .join('');
    return (
      header(
        'Sales Reports',
        'Completed sales by day and payment method',
        range(this.days) + primary('export-sales', 'Export XLSX', 'download')
      ) +
      `<section class="panel"><div class="panel-title"><h2>Daily sales</h2><strong>${format(
        r.total
      )}</strong></div>
      <div class="tax-summary">
        <span>Discounts <strong>${format(r.discounts)}</strong></span>
        <span>VAT removed <strong>${format(r.vatRemoved)}</strong></span>
        <span>VAT collected <strong>${format(r.vat)}</strong></span>
        ${
          r.legacy
            ? '<small>Older sales without a VAT breakdown are excluded from these figures.</small>'
            : ''
        }
      </div>
      ${table('Daily sales', ['Date', 'Transactions', ...methods, 'Total'], rows)}</section>
      <section class="panel"><div class="panel-title"><h2>Products sold</h2></div>${this.ranking(
        r.top
      )}</section>`
    );
  }
}
