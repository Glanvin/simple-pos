// Parse form and spreadsheet values at the edge. Store amounts as centavos.
export const methods = ['Cash', 'Card', 'GCash', 'Tap to Pay'];
const money = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });
export const format = (cents) => money.format(cents / 100);

export function cents(input) {
  const text = String(input).trim();
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(text))
    throw Error('Enter a valid amount with at most two decimal places.');
  return Math.round(Number(text) * 100);
}

export function parseProduct({ sku, name, category, price, stock }) {
  sku = String(sku ?? '')
    .trim()
    .toUpperCase();
  name = String(name ?? '').trim();
  category = String(category ?? '').trim();
  if (!/^[A-Z0-9][A-Z0-9_-]{0,23}$/.test(sku))
    throw Error(
      'Use 1–24 letters, digits, hyphens or underscores for the SKU. Start with a letter or digit.'
    );
  if (!name || name.length > 64) throw Error('Product name must be 1–64 characters.');
  if (!category || category.length > 32) throw Error('Category must be 1–32 characters.');
  if (!/^\d{1,6}$/.test(String(stock).trim())) throw Error('Stock must be a whole number from 0 to 999,999.');
  price = cents(price);
  if (price < 1 || price > 99999999) throw Error('Price must be between ₱0.01 and ₱999,999.99.');
  return { sku, name, category, price, stock: Number(stock) };
}

export function line(p, qty) {
  const { sku, name, category, price, photo } = p;
  return { sku, name, category, price, photo, qty };
}
export const sum = (items) => items.reduce((total, item) => total + item.qty * item.price, 0);
