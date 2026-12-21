import { icon } from './icons.js';
export class Filters {
  constructor() {
    this.reset();
  }
  reset() {
    this.query = '';
    this.category = '';
    this.stock = '';
    this.payment = '';
    this.page = 1;
  }
  paginate(items, content) {
    const total = items.length,
      start = (this.page - 1) * 10;
    return (
      content(items.slice(start, start + 10)) +
      (total > 10
        ? `<div class="pager">
    <span>${start + 1}–${Math.min(total, start + 10)} of ${total}</span>
    <button class="icon-btn" aria-label="Previous page" data-action="prev" ${
      this.page === 1 ? 'disabled' : ''
    }>${icon('chevron-left')}</button>
    <button class="icon-btn" aria-label="Next page" data-action="next" ${
      start + 10 >= total ? 'disabled' : ''
    }>${icon('chevron-right')}</button></div>`
        : '')
    );
  }
}
