import {
  esc,
  photo,
  empty,
  primary,
  secondary,
  selectOptions,
  search,
  header,
  table,
  field,
} from './markup.js';
import { icon } from './icons.js';
import { totals } from './Receipt.js';
import { format } from '../domain/products.js';
export class CatalogView {
  constructor(store, filters) {
    this.store = store;
    this.filters = filters;
  }
  filteredProducts() {
    const { category, query, stock: stockFilter } = this.filters;
    return this.store.products.filter(
      (p) =>
        (!category || p.category === category) &&
        (p.name + ' ' + p.sku).toLowerCase().includes(query.toLowerCase()) &&
        (!stockFilter || (stockFilter === 'low' ? p.stock <= this.store.threshold : p.stock === 0))
    );
  }

  inventoryTable() {
    return this.filters.paginate(this.filteredProducts(), (items) => {
      if (!items.length) return empty('No matching products.');
      const rows = items
        .map(
          (p) => `<tr>
      <th scope="row"><span class="product-name">${photo(p)}${esc(p.name)}</span></th>
      <td>${p.sku}</td><td>${esc(p.category)}</td><td>${format(p.price)}</td>
      <td>${p.stock}</td><td>${
            !p.stock
              ? '<span class="status danger">Out of stock</span>'
              : p.stock <= this.store.threshold
              ? '<span class="status caution">Low stock</span>'
              : '<span class="status success">In stock</span>'
          }</td>
      <td><button class="icon-btn" data-edit="${p.sku}" aria-label="Edit ${esc(p.name)}">${icon(
            'pencil'
          )}</button></td></tr>`
        )
        .join('');
      return table('Inventory', ['Product', 'SKU', 'Category', 'Price', 'Stock', 'Status', 'Edit'], rows);
    });
  }

  inventory() {
    const { stock: stockFilter } = this.filters;
    return (
      header(
        'Inventory',
        this.store.products.length + ' products · ' + this.store.lowStock.length + ' low or out of stock',
        secondary('import', 'Import XLSX', 'upload') +
          secondary('export-inventory', 'Export XLSX', 'download') +
          primary('add-product', 'Add product')
      ) +
      `<section class="panel"><div class="toolbar">${search(
        'Search name or SKU',
        this.filters.query
      )}${this.categorySelect()}
      <select id="stock" aria-label="Stock level" class="form-select">
        <option value="">All stock</option><option value="low" ${
          stockFilter === 'low' ? 'selected' : ''
        }>Low or out of stock</option>
        <option value="out" ${stockFilter === 'out' ? 'selected' : ''}>Out of stock</option>
      </select></div><div id="results">${this.inventoryTable()}</div></section>`
    );
  }

  categorySelect() {
    return `<select id="category" class="form-select" aria-label="Category"><option value="">All categories</option>${selectOptions(
      this.store.categories,
      this.filters.category
    )}</select>`;
  }
  productForm(editing) {
    const p = editing || {};
    return `<form id="product-form">
${field('product-name', 'Product name', p.name, 'maxlength="64" autofocus')}
<div class="fields">${field('product-sku', 'SKU', p.sku, editing ? 'readonly' : 'maxlength="24"')}
${field('product-category', 'Category', p.category, 'list="categories" maxlength="32"')}</div>
<datalist id="categories">${selectOptions(this.store.categories)}</datalist>
<div class="fields">${field(
      'product-price',
      'Price (₱)',
      editing ? (p.price / 100).toFixed(2) : '',
      'type="number" min="0.01" max="999999.99" step="0.01"'
    )}
${field('product-stock', 'Stock', p.stock, 'type="number" min="0" max="999999"')}</div>
<div class="actions end">${
      editing ? '<button type="button" class="remove" data-action="delete-product">Delete</button>' : ''
    }
  ${secondary('close', 'Cancel')}<button type="submit" class="btn btn-primary">Save product</button>
</div></form>`;
  }
  matchingCards() {
    const items = this.filteredProducts();
    return items.length
      ? items
          .map((p) => {
            const qty = this.store.quantityInCart(p.sku);
            const left = p.stock - qty;
            return `<button class="panel product" data-add="${p.sku}" ${left <= 0 ? 'disabled' : ''}>
      ${photo(p)}${
              qty ? `<span class="in-order"><span class="visually-hidden">In order </span>${qty}</span>` : ''
            }<span class="product-info"><strong>${esc(p.name)}</strong>
        <span class="price">${format(p.price)}</span>
        <small>${left > 0 ? left + ' left' : p.stock ? 'All in cart' : 'Sold out'}</small></span></button>`;
          })
          .join('')
      : empty('No matching products.');
  }

  cartContents() {
    const order = this.store.cart;
    const { items } = order;
    return `<div class="panel-title"><h2>Current order</h2>${
      items.length ? '<button class="text-btn" data-action="clear">Clear</button>' : ''
    }</div>
    ${
      items.length
        ? `<ul class="cart-items">${items
            .map(
              (p) => `<li>
      ${photo(p)}<div><strong>${esc(p.name)}</strong>
      <div class="stepper"><button data-decrease="${p.sku}" aria-label="Decrease ${esc(p.name)}">${icon(
                'dash'
              )}</button>${p.qty}
        <button data-increase="${p.sku}" aria-label="Increase ${esc(p.name)}" ${
                p.qty >= p.stock ? 'disabled' : ''
              }>${icon('plus')}</button></div></div>
      <strong>${format(p.price * p.qty)}</strong>
    </li>`
            )
            .join('')}</ul>`
        : `<div class="empty">${icon(
            'cart3'
          )}<strong>Your cart is empty</strong>Choose a product to begin.</div>`
    }
    <div class="cart-total">
    ${
      items.length
        ? `<button class="discount-btn" data-action="discount">${icon('tag')}${
            order.discountName ? 'Change discount' : 'Add discount'
          }${icon('chevron-right')}</button>
      ${totals(order)}`
        : '<div class="line"><strong>Total</strong><strong>' + format(0) + '</strong></div>'
    }
    <button class="btn btn-primary wide" data-action="checkout" aria-keyshortcuts="F4" ${
      items.length ? '' : 'disabled'
    }>Checkout<kbd>F4</kbd></button></div>`;
  }

  pos() {
    return (
      header(
        'Point of Sale',
        esc(this.store.name) + ' · ' + esc(this.store.user.name),
        '<small class="shortcuts"><kbd>/</kbd> Search &nbsp; <kbd>Enter</kbd> Add match</small>'
      ) +
      `
    <div class="register"><section class="catalog">
      <div class="toolbar">${search(
        'Search products or SKU',
        this.filters.query
      )}${this.categorySelect()}</div>
      <div id="results" class="products">${this.matchingCards()}</div></section>
      <section class="panel" id="cart" aria-live="polite">${this.cartContents()}</section></div>
      <button class="mobile-order btn btn-primary" data-action="view-cart" ${
        this.store.cart.items.length ? '' : 'hidden'
      }>View order · ${format(this.store.cart.total)}</button>`
    );
  }

  importForm() {
    return `<p>Choose a .xlsx file with SKU, Name, Category, Price and Stock columns. Matching SKUs update existing products. Other products stay unchanged.</p>
${secondary('template', 'Download template', 'download')}
<div class="field"><label for="file">Excel workbook (up to 2 MB)</label>
<input class="form-control" type="file" id="file" accept=".xlsx"></div>
<p id="preview" aria-live="polite"></p><div class="actions end">${secondary('close', 'Cancel')}
<button class="btn btn-primary" disabled data-action="apply">Import products</button></div>`;
  }
}
