import { Pricing } from '../domain/Pricing.js';
import { methods, line, sum } from '../domain/products.js';
import { relativeDate } from '../domain/SalesReport.js';

export const demoAddress = 'Unit 4, 18 Sample Street\nQuezon City, Metro Manila';
export const manager = Object.freeze({ id: 'manager', name: 'Sam Reyes', role: 'Manager', pin: '2468' });

export function seed(now = new Date()) {
  const users = [
    { id: 'admin', name: 'Alex Rivera', role: 'Admin', pin: '1234' },
    { id: 'cashier', name: 'Mia Santos', role: 'Cashier', pin: '5678' },
    manager,
  ];
  const products = [
    ['Iced Caramel Latte', 'Coffee', 165, 42],
    ['Butter Croissant', 'Pastries', 95, 24],
    ['Cappuccino', 'Coffee', 135, 34],
    ['Strawberry Cheesecake', 'Desserts', 185, 8],
    ['Chicken Club', 'Sandwiches', 210, 18],
    ['Iced Matcha Latte', 'Drinks', 155, 27],
    ['Chocolate Chip Cookie', 'Pastries', 65, 32],
    ['Iced Americano', 'Coffee', 120, 55],
    ['Cinnamon Roll', 'Pastries', 110, 5],
    ['Mango Smoothie', 'Drinks', 145, 20],
    ['Chocolate Cake', 'Desserts', 150, 12],
    ['Ham & Cheese Panini', 'Sandwiches', 185, 4],
    ['Hibiscus Iced Tea', 'Drinks', 105, 29],
    ['Blueberry Muffin', 'Pastries', 105, 16],
    ['Espresso', 'Coffee', 85, 48],
    ['Strawberry Shake', 'Drinks', 160, 0],
  ].map(([name, category, price, stock], photo) => ({
    sku: 'CP-' + (101 + photo),
    name,
    category,
    price: price * 100,
    stock,
    photo,
  }));

  // A repeatable two-month history ending at the moment the demo is opened.
  let state = 73,
    nextId = 1001;
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const popularity = [
    0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 5, 5, 5, 6, 7, 7, 8, 9, 10, 11, 12, 13, 14, 15,
  ];
  const counts = [21, 27, 24, 33, 28, 36, 30, 26, 38, 31, 49, 36, 45, 55];
  const sales = [];
  const pricing = new Pricing();
  for (let daysAgo = 59; daysAgo >= 0; daysAgo--) {
    const day = relativeDate(now, -daysAgo);
    const end = daysAgo ? day.setHours(20, 30) : +now;
    const start = Math.min(day.setHours(7, 0), end - 30 * 60000);
    const count = counts[13 - daysAgo] ?? 18 + Math.floor(random() * 20);
    for (let j = 1; j <= count; j++) {
      const at = new Date(start + ((end - start) * (j - random() * 0.8)) / count).toISOString();
      const owner = random();
      const user = owner < 0.65 ? 'cashier' : owner < 0.75 ? 'manager' : 'admin';
      const method = methods[[0, 0, 0, 1, 2][Math.floor(random() * 5)]];
      const n = 1 + Math.floor(random() * (daysAgo >= 7 ? 4.1 : 3.7));
      const items = [];
      for (let i = 0; i < n; i++) {
        const p = products[popularity[Math.floor(random() * popularity.length)]];
        const found = items.find((item) => item.sku === p.sku);
        if (found) found.qty++;
        else items.push(line(p, 1));
      }
      const total = sum(items);
      sales.push({
        id: nextId++,
        at,
        user,
        method,
        items,
        storeName: 'Main Store',
        storeAddress: demoAddress,
        cashierName: users.find((account) => account.id === user).name,
        ...pricing.quote(total),
        paid: total,
        change: 0,
        refunded: nextId % 53 === 0,
      });
    }
  }
  return {
    products,
    users,
    sales: sales.reverse(),
    nextId,
    storeName: 'Main Store',
    storeAddress: demoAddress,
    threshold: 8,
  };
}
