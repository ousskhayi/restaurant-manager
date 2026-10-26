import { getDb } from './db.js';
import { hashPin, shiftFor, localParts, zonedDate } from './lib.js';

const AGENTS = [
  { name: 'Salma Bennani', role: 'manager', pin: '1111' },
  { name: 'Youssef El Amrani', role: 'waiter', pin: '2222' },
  { name: 'Imane Tazi', role: 'waiter', pin: '3333' },
  { name: 'Hamza Ait Lahcen', role: 'waiter', pin: '4444' },
  { name: 'Karim Ouazzani', role: 'waiter', pin: '5555' },
];

// agent index, label, zones, start, end
const SHIFTS = [
  [1, 'Day', ['Ground floor', 'Terrace'], '08:00', '16:00'],
  [2, 'Day', ['Upstairs'], '08:00', '16:00'],
  [3, 'Evening', ['Ground floor'], '16:00', '24:00'],
  [4, 'Evening', ['Upstairs', 'Terrace'], '16:00', '24:00'],
  [0, 'Night cover', ['Ground floor', 'Upstairs', 'Terrace'], '00:00', '08:00'],
];

// Fixed tokens so printed QR codes survive a demo reset.
const TABLES = [
  ['G1', 'Ground floor', 'By the front window', 2, 'g1-wndw'],
  ['G2', 'Ground floor', 'By the front window', 2, 'g2-wndw'],
  ['G3', 'Ground floor', 'Centre, under the lantern', 4, 'g3-lntn'],
  ['G4', 'Ground floor', 'Centre, under the lantern', 4, 'g4-lntn'],
  ['G5', 'Ground floor', 'Back corner, near the fountain', 6, 'g5-fntn'],
  ['G6', 'Ground floor', 'Next to the bar', 2, 'g6-bar0'],
  ['U1', 'Upstairs', 'Top of the stairs, on the left', 4, 'u1-stlf'],
  ['U2', 'Upstairs', 'Top of the stairs, on the right', 4, 'u2-strt'],
  ['U3', 'Upstairs', 'Salon with cushions', 8, 'u3-saln'],
  ['U4', 'Upstairs', 'Balcony over the patio', 2, 'u4-blcn'],
  ['T1', 'Terrace', 'Under the olive tree', 4, 't1-oliv'],
  ['T2', 'Terrace', 'Under the olive tree', 4, 't2-oliv'],
  ['T3', 'Terrace', 'Shaded corner by the wall', 6, 't3-shad'],
  ['T4', 'Terrace', 'Street side', 2, 't4-strt'],
];

const MENU = [
  ['Starters', [
    ['Harira', 'Tomato, lentil and chickpea soup with dates and chebakia on the side', 25],
    ['Zaalouk', 'Smoky aubergine and tomato, olive oil, warm khobz', 30],
    ['Taktouka', 'Roasted peppers and tomato with garlic and cumin', 28],
    ['Briouates kefta', 'Four crisp pastry triangles, spiced beef, harissa mayo', 45],
  ]],
  ['Tagines', [
    ['Chicken, preserved lemon and olives', 'Slow-cooked free-range chicken, violet olives', 85],
    ['Lamb with prunes and almonds', 'Shoulder of lamb, honeyed prunes, toasted almonds, sesame', 120],
    ['Kefta with eggs', 'Beef meatballs in tomato sauce, two eggs, parsley', 75],
    ['Seasonal vegetables', 'Carrot, courgette, potato, peas, ras el hanout', 65],
  ]],
  ['Couscous', [
    ['Couscous with seven vegetables', 'Hand-rolled semolina, slow broth, chickpeas', 80],
    ['Couscous tfaya', 'Lamb, caramelised onions and raisins, cinnamon', 115],
  ]],
  ['Grill and pastilla', [
    ['Mixed brochettes', 'Beef, chicken and kefta skewers, fries, salade marocaine', 110],
    ['Sea bream chermoula', 'Whole grilled fish, coriander and lemon marinade', 140],
    ['Chicken pastilla', 'Flaky warqa, almonds, cinnamon and icing sugar', 95],
    ['Seafood pastilla', 'Shrimp, calamari and vermicelli, mildly spicy', 120],
  ]],
  ['Desserts', [
    ['Orange and cinnamon', 'Sliced oranges, orange blossom water', 25],
    ['Pastilla au lait', 'Crisp layers, vanilla custard, almonds', 40],
    ['Chebakia and sellou', 'Honey sesame pastries, toasted flour and almond', 30],
  ]],
  ['Drinks', [
    ['Mint tea, small pot', 'Gunpowder green tea, fresh mint, sugar on the side', 20],
    ['Fresh orange juice', 'Squeezed to order', 18],
    ['Avocado and date smoothie', 'With milk and a little honey', 30],
    ['Nous-nous', 'Half coffee, half milk', 15],
    ['Still water 50 cl', '', 10],
    ['Sparkling water 50 cl', '', 12],
  ]],
];

const NOTES = [
  'No onions please', 'Bring the tea with the food', 'Allergic to nuts', 'Extra bread',
  'Two plates for sharing', 'Birthday, a candle if possible', 'Less spicy', 'Separate bills',
];

// Photos from Wikimedia Commons (free licences, credited on each photo). Dishes left out have no photo on purpose.
const COMMONS = (file) => ({
  url: `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=960`,
  credit: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, '_'))}`,
});
const IMAGES = {
  'Harira': ['Harira.JPG', 'Harira vegetarisch.jpg'],
  'Zaalouk': ['Zaalouk-01.JPG', 'Zaalook.jpg'],
  'Briouates kefta': ['Briouat (cropped).jpg'],
  'Chicken, preserved lemon and olives': ['Tajine poulet olives.jpg', 'Tajine Djaj zitoune maroc.jpg'],
  'Lamb with prunes and almonds': ['Moroccan tagine.jpg', 'Moroccan food tagine.jpg'],
  'Kefta with eggs': ['Tajine kefta (8348397161).jpg'],
  'Seasonal vegetables': ['Vegetable Tagine.jpg'],
  'Couscous with seven vegetables': ['Moroccan cuisine-Couscous with vegetables.jpg', 'Couscous marocain avec des legumes.jpg', 'Couscous of Fes.JPG'],
  'Couscous tfaya': ['Moroccan cuscus, from Casablanca, September 2018.jpg'],
  'Mixed brochettes': ['Brochettes braise2.jpg'],
  'Chicken pastilla': ['Pastilla au poulet et amandes.jpg', 'Pastilla marocaine recouverte de sucre glace.jpg'],
  'Chebakia and sellou': ['Chebakia.jpg'],
  'Mint tea, small pot': ['Moroccan Mint Tea - 1.jpg', 'Moroccan tea glasses.jpg'],
  'Fresh orange juice': ['Orange juice 1.jpg'],
};
export const HERO_IMAGE = COMMONS('Moroccan traditional dishes.jpg');

async function seedImages(db) {
  const { rows } = await db.query('select id, name from items');
  for (const it of rows) {
    for (const [pos, file] of (IMAGES[it.name] || []).entries()) {
      const c = COMMONS(file);
      await db.query('insert into item_images (item_id, url, credit_url, position) values ($1,$2,$3,$4)', [it.id, c.url, c.credit, pos]);
    }
  }
}

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export async function resetDemo() {
  const db = await getDb();
  await db.exec('truncate item_images, order_items, orders, items, categories, dining_tables, shifts, agents restart identity cascade');
  await seed(db);
}

export async function seedIfEmpty() {
  const db = await getDb();
  const { rows } = await db.query('select count(*)::int as n from agents');
  if (rows[0].n === 0) return seed(db);
  // Databases seeded before photos existed get them once.
  const imgs = await db.query('select count(*)::int as n from item_images');
  if (imgs.rows[0].n === 0) await seedImages(db);
}

async function seed(db) {
  const agentIds = [];
  for (const a of AGENTS) {
    const { rows } = await db.query(
      'insert into agents (name, role, pin_hash, demo_pin) values ($1,$2,$3,$4) returning id',
      [a.name, a.role, hashPin(a.pin), a.pin]);
    agentIds.push(rows[0].id);
  }
  const shifts = [];
  for (const [ai, label, zones, start, end] of SHIFTS) {
    await db.query(
      'insert into shifts (agent_id, label, zones, start_time, end_time) values ($1,$2,$3,$4,$5)',
      [agentIds[ai], label, zones, start, end]);
    shifts.push({ agent_id: agentIds[ai], agent_name: AGENTS[ai].name, zones, start_time: start, end_time: end, days: [0, 1, 2, 3, 4, 5, 6] });
  }
  const tables = [];
  for (const [i, [code, zone, desc, seats, tok]] of TABLES.entries()) {
    const { rows } = await db.query(
      'insert into dining_tables (code, zone, description, seats, token, position) values ($1,$2,$3,$4,$5,$6) returning id',
      [code, zone, desc, seats, tok, i]);
    tables.push({ id: rows[0].id, zone });
  }
  const items = [];
  for (const [ci, [cat, list]] of MENU.entries()) {
    const { rows } = await db.query('insert into categories (name, position) values ($1,$2) returning id', [cat, ci]);
    for (const [ii, [name, desc, price]] of list.entries()) {
      const r = await db.query(
        'insert into items (category_id, name, description, price, position) values ($1,$2,$3,$4,$5) returning id',
        [rows[0].id, name, desc, price, ii]);
      items.push({ id: r.rows[0].id, name, price, drink: cat === 'Drinks' });
    }
  }
  await seedImages(db);
  await seedOrders(db, tables, items, shifts);
}

async function seedOrders(db, tables, items, shifts) {
  const rand = rng(20261026);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const food = items.filter((i) => !i.drink);
  const drinks = items.filter((i) => i.drink);
  const now = Date.now();
  const services = [[12, 15], [19, 23]];

  for (let day = 7; day >= 0; day--) {
    const base = new Date(now - day * 86400000);
    const ymd = localParts(base).ymd;
    const count = day === 0 ? 0 : 12 + Math.floor(rand() * 10);
    const stamps = [];
    for (let i = 0; i < count; i++) {
      const [from, to] = pick(services);
      const hour = from + Math.floor(rand() * (to - from));
      const minute = Math.floor(rand() * 60);
      stamps.push(zonedDate(ymd, hour, minute));
    }
    if (day === 0) {
      // Today: a few finished orders plus a live queue across every status.
      for (const [minsAgo] of [[290], [250], [200], [140], [95], [61], [38], [22], [14], [6], [2]]) {
        stamps.push(new Date(now - minsAgo * 60000));
      }
    }
    stamps.sort((a, b) => a - b);
    for (const [i, at] of stamps.entries()) {
      const table = pick(tables);
      const shift = shiftFor(shifts, table.zone, at);
      const lines = new Map();
      const nFood = 1 + Math.floor(rand() * 3);
      for (let k = 0; k < nFood; k++) { const it = pick(food); lines.set(it, (lines.get(it) || 0) + 1); }
      const nDrinks = Math.floor(rand() * 3);
      for (let k = 0; k < nDrinks; k++) { const it = pick(drinks); lines.set(it, (lines.get(it) || 0) + 1 + Math.floor(rand() * 2)); }
      const total = [...lines].reduce((s, [it, q]) => s + it.price * q, 0);

      let status = 'paid';
      if (day === 0) {
        const left = stamps.length - i;
        status = left <= 3 ? 'new' : left <= 5 ? 'preparing' : left <= 7 ? 'served' : 'paid';
      } else if (rand() < 0.04) status = 'cancelled';
      const paidAt = status === 'paid' ? new Date(at.getTime() + (35 + rand() * 50) * 60000) : null;
      const note = rand() < 0.3 ? pick(NOTES) : null;

      const { rows } = await db.query(
        `insert into orders (table_id, agent_id, agent_name, status, note, total, created_at, updated_at, paid_at)
         values ($1,$2,$3,$4,$5,$6,$7,$7,$8) returning id`,
        [table.id, shift?.agent_id ?? null, shift?.agent_name ?? null, status, note, total, at, paidAt]);
      for (const [it, q] of lines) {
        await db.query('insert into order_items (order_id, item_id, name, qty, unit_price) values ($1,$2,$3,$4,$5)',
          [rows[0].id, it.id, it.name, q, it.price]);
      }
    }
  }
}
