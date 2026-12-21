import { icon } from './icons.js';
export const esc = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
export const methodIcons = {
  Cash: 'cash-stack',
  Card: 'credit-card',
  GCash: 'wallet2',
  'Tap to Pay': 'wifi',
};
export const photo = (p) =>
  p.photo == null
    ? `<span class="photo placeholder-photo">${icon('bag')}</span>`
    : `<span class="photo" style="background-position:${((p.photo % 4) * 100) / 3}% ${
        (Math.floor(p.photo / 4) * 100) / 3
      }%" aria-hidden="true"></span>`;
export const appName = 'Simple POS';
export const logo =
  `<div class="brand"><img src="assets/logo.svg" width="37" height="37" alt="">${appName}</div>`;
export const avatar = (u) =>
  `<span class="avatar">${esc(
    u.name
      .split(' ')
      .map((n) => n[0])
      .join('')
  )}</span>`;
export const empty = (message) => `<p class="empty">${esc(message)}</p>`;
export const primary = (action, label, symbol = 'plus') =>
  `<button class="btn btn-primary" data-action="${action}">${icon(symbol)}${label}</button>`;
export const secondary = (action, label, symbol) =>
  `<button type="button" class="btn btn-outline-secondary" data-action="${action}">${
    symbol ? icon(symbol) : ''
  }${label}</button>`;
export const selectOptions = (values, active) =>
  values.map((v) => `<option${active === v ? ' selected' : ''}>${esc(v)}</option>`).join('');
export const range = (days) =>
  `<label class="range">${icon(
    'calendar3'
  )}<select class="form-select" aria-label="Reporting period" id="range">${[7, 14, 30]
    .map((n) => `<option value="${n}" ${days === n ? 'selected' : ''}>Last ${n} days</option>`)
    .join('')}</select>${icon('chevron-down')}</label>`;
export const search = (label, query) =>
  `<label class="search">${icon('search')}<input type="search" id="search" class="form-control" value="${esc(
    query
  )}" placeholder="${label}" aria-label="${label}"></label>`;
export const header = (title, subtitle, actions = '') =>
  `<div class="page-title"><div><h1>${title}</h1><p>${subtitle}</p></div><div class="actions">${actions}</div></div>`;

export function table(label, columns, body) {
  return `<div class="table-wrap" tabindex="0" role="region" aria-label="${label}"><table class="table">
    <caption class="visually-hidden">${label}</caption>
    <thead><tr>${columns
      .map((c) => `<th scope="col">${c}</th>`)
      .join('')}</tr></thead><tbody>${body}</tbody></table></div>`;
}

export function field(id, label, value = '', attrs = '') {
  return `<div class="field"><label for="${id}">${label}</label>
    <input class="form-control" id="${id}" name="${id}" value="${esc(value)}" required ${attrs}></div>`;
}
