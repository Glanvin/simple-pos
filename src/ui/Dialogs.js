import { icon } from './icons.js';

export class Dialogs {
  #timer;
  constructor(document) {
    this.dialog = document.querySelector('#modal');
    this.notice = document.querySelector('#notice');
  }

  notify(message, warning = false) {
    clearTimeout(this.#timer);
    this.notice.textContent = message;
    this.notice.className = warning ? 'warning' : '';
    this.#timer = setTimeout(() => this.notice.replaceChildren(), 4000);
  }

  error(error) {
    const message =
      error.name === 'QuotaExceededError'
        ? 'Browser storage is full. Export your records before resetting the demo.'
        : error.message;
    const box = this.dialog.open && this.dialog.querySelector('[role=alert]');
    if (box) box.textContent = message;
    else this.notify(message, true);
  }

  show(title, body, kind = '') {
    const dialog = this.dialog;
    dialog.className = kind;
    dialog.innerHTML = `<div class="modal-heading"><h1 id="modal-title">${title}</h1>
      <button type="button" class="icon-btn" data-action="close" aria-label="Close">${icon(
        'x'
      )}</button></div>
      ${body}<div role="alert" class="error"></div>`;
    dialog.scrollTop = 0;
    if (!dialog.open) dialog.showModal();
    else dialog.querySelector('[autofocus]')?.focus();
  }

  confirm(title, message, action, label) {
    this.show(
      title,
      `<p>${message}</p><div class="actions end">
      <button type="button" class="btn btn-outline-secondary" autofocus data-action="close">Cancel</button>
      <button type="button" class="btn btn-danger" data-action="${action}">${label}</button></div>`
    );
  }

  close() {
    if (this.dialog.open) this.dialog.close();
  }
}
