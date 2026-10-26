import express from 'express';
import QRCode from 'qrcode';
import { getDb } from './db.js';
import { seedIfEmpty, resetDemo, HERO_IMAGE } from './seed.js';
import {
  checkPin, sign, unsign, shiftFor, localParts, fmtTime, TZ, NEXT_STATUS, STATUSES, STATUS_LABEL, ACTION_LABEL,
} from './lib.js';
import * as V from './views.js';
import { publicDir } from './assets.js';

const PORT = Number(process.env.PORT || 3000);
const BASE_URL = (process.env.BASE_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const SECURE_COOKIE = BASE_URL.startsWith('https://');

const db = await getDb();
if (process.env.SEED_DEMO !== 'false') await seedIfEmpty();

const app = express();
app.set('trust proxy', true);
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));
app.use(express.urlencoded({ extended: false, limit: '16kb' }));
// Hashed asset URLs never change content, so they can be cached forever; anything else only briefly.
app.use((req, res, next) => {
  if ((req.method === 'GET' || req.method === 'HEAD') && /\.(css|js|svg|woff2)$/.test(req.path)) {
    res.setHeader('Cache-Control', req.query.v ? 'public, max-age=31536000, immutable' : 'public, max-age=300');
  }
  next();
});
app.use(express.static(publicDir, { cacheControl: false }));
// HTML pages always revalidate, so a deploy shows up right away.
app.use((req, res, next) => { res.setHeader('Cache-Control', 'no-cache'); next(); });

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/* ---------- helpers ---------- */

function cookies(req) {
  return Object.fromEntries((req.headers.cookie || '').split(';').map((c) => c.trim().split('=').map(decodeURIComponent)).filter((p) => p[0]));
}

async function currentAgent(req) {
  const id = unsign(cookies(req).sid);
  if (!id) return null;
  const { rows } = await db.query('select id, name, role from agents where id = $1 and active', [Number(id)]);
  return rows[0] || null;
}

const requireStaff = wrap(async (req, res, next) => {
  const me = await currentAgent(req);
  if (!me) {
    if (req.path.startsWith('/api/')) return res.status(401).json({ error: 'Sign in again to continue.' });
    return res.redirect('/login');
  }
  req.me = me;
  next();
});

async function loadShifts() {
  const { rows } = await db.query(
    `select s.*, a.name as agent_name from shifts s join agents a on a.id = s.agent_id where a.active order by s.start_time, a.name`);
  return rows;
}

async function tableByToken(tokenValue) {
  const { rows } = await db.query('select * from dining_tables where token = $1', [tokenValue]);
  return rows[0] || null;
}

async function orderLines(orderIds) {
  if (!orderIds.length) return new Map();
  const { rows } = await db.query(
    'select order_id, name, qty, unit_price from order_items where order_id = any($1::int[]) order by id', [orderIds]);
  const map = new Map();
  for (const r of rows) {
    if (!map.has(r.order_id)) map.set(r.order_id, []);
    map.get(r.order_id).push(r);
  }
  return map;
}

const qrSvg = (url) => QRCode.toString(url, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#14211C', light: '#0000' } });

async function loadMenu() {
  const cats = (await db.query('select * from categories order by position, id')).rows;
  const items = (await db.query('select * from items order by position, id')).rows;
  const imgs = (await db.query('select id, item_id, url, credit_url from item_images order by item_id, position, id')).rows;
  for (const it of items) it.images = imgs.filter((g) => g.item_id === it.id).map((g) => ({ id: g.id, url: g.url, credit: g.credit_url }));
  return cats.map((c) => ({ ...c, items: items.filter((i) => i.category_id === c.id) })).filter((c) => c.items.length);
}

// Dishes ordered most in the last 7 days, photographed ones first.
async function popularItems(categories, limit = 6) {
  const { rows } = await db.query(
    `select oi.item_id, sum(oi.qty)::int as n from order_items oi join orders o on o.id = oi.order_id
      where o.status <> 'cancelled' and o.created_at > now() - interval '7 days' and oi.item_id is not null
      group by oi.item_id order by n desc limit 20`);
  const byId = new Map(categories.flatMap((c) => c.items.map((i) => [i.id, { ...i, category: c.name }])));
  const ranked = rows.map((r) => byId.get(r.item_id)).filter((i) => i && i.available);
  return [...ranked.filter((i) => i.images.length), ...ranked.filter((i) => !i.images.length)].slice(0, limit);
}

/* ---------- public ---------- */

app.get('/healthz', (req, res) => res.type('text').send('ok'));

app.get('/', wrap(async (req, res) => {
  const categories = await loadMenu();
  const tables = (await db.query('select code, zone, description, token from dining_tables order by position')).rows;
  res.send(V.homePage({ categories, popular: await popularItems(categories), tables, hero: HERO_IMAGE }));
}));

app.get('/t/:token', wrap(async (req, res) => {
  const table = await tableByToken(req.params.token);
  if (!table) return res.status(404).send(V.notFoundPage('This table code is not valid. Ask your waiter for help.'));
  res.send(V.guestMenuPage({ table, categories: await loadMenu() }));
}));

app.post('/api/t/:token/orders', wrap(async (req, res) => {
  const table = await tableByToken(req.params.token);
  if (!table) return res.status(404).json({ error: 'This table code is not valid.' });
  const wanted = Array.isArray(req.body?.items) ? req.body.items : [];
  const qtyById = new Map();
  for (const w of wanted.slice(0, 40)) {
    const id = Number(w?.id); const qty = Math.floor(Number(w?.qty));
    if (Number.isInteger(id) && qty > 0) qtyById.set(id, Math.min(20, (qtyById.get(id) || 0) + qty));
  }
  if (!qtyById.size) return res.status(400).json({ error: 'Add at least one dish before sending the order.' });
  const { rows: items } = await db.query('select id, name, price, available from items where id = any($1::int[])', [[...qtyById.keys()]]);
  const unavailable = items.filter((i) => !i.available).map((i) => i.name);
  if (unavailable.length) return res.status(409).json({ error: `${unavailable.join(', ')} just sold out. Remove it and send again.` });
  if (items.length !== qtyById.size) return res.status(400).json({ error: 'The menu changed. Reload the page and try again.' });

  const note = String(req.body?.note || '').trim().slice(0, 240) || null;
  const total = items.reduce((s, i) => s + i.price * qtyById.get(i.id), 0);
  const shift = shiftFor(await loadShifts(), table.zone);
  const { rows } = await db.query(
    `insert into orders (table_id, agent_id, agent_name, note, total) values ($1,$2,$3,$4,$5) returning id`,
    [table.id, shift?.agent_id ?? null, shift?.agent_name ?? null, note, total]);
  const orderId = rows[0].id;
  const values = []; const params = [];
  items.forEach((it, i) => {
    values.push(`($1,$${i * 4 + 2},$${i * 4 + 3},$${i * 4 + 4},$${i * 4 + 5})`);
    params.push(it.id, it.name, qtyById.get(it.id), it.price);
  });
  await db.query(`insert into order_items (order_id, item_id, name, qty, unit_price) values ${values.join(',')}`, [orderId, ...params]);
  res.status(201).json({ id: orderId, url: `/t/${table.token}/orders/${orderId}` });
}));

async function guestOrder(req) {
  const table = await tableByToken(req.params.token);
  if (!table) return {};
  const { rows } = await db.query('select * from orders where id = $1 and table_id = $2', [Number(req.params.id), table.id]);
  return { table, order: rows[0] };
}

app.get('/t/:token/orders/:id', wrap(async (req, res) => {
  const { table, order } = await guestOrder(req);
  if (!order) return res.status(404).send(V.notFoundPage('We could not find this order for this table.'));
  const lines = (await orderLines([order.id])).get(order.id) || [];
  res.send(V.guestOrderPage({ table, order, lines }));
}));

app.get('/api/t/:token/orders/:id', wrap(async (req, res) => {
  const { order } = await guestOrder(req);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  res.json({ status: order.status });
}));

/* ---------- auth ---------- */

async function loginAgents() {
  return (await db.query('select id, name, role, demo_pin from agents where active order by role desc, name')).rows;
}

app.get('/login', wrap(async (req, res) => {
  if (await currentAgent(req)) return res.redirect('/staff');
  res.send(V.loginPage({ agents: await loginAgents() }));
}));

app.post('/login', wrap(async (req, res) => {
  const id = Number(req.body.agentId);
  const { rows } = await db.query('select id, pin_hash from agents where id = $1 and active', [id]);
  if (!rows[0] || !checkPin(req.body.pin || '', rows[0].pin_hash)) {
    return res.status(401).send(V.loginPage({ agents: await loginAgents(), error: 'That PIN does not match. Check the name and try again.' }));
  }
  res.setHeader('Set-Cookie', `sid=${encodeURIComponent(sign(String(id)))}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 14}${SECURE_COOKIE ? '; Secure' : ''}`);
  res.redirect('/staff');
}));

app.post('/logout', (req, res) => {
  res.setHeader('Set-Cookie', 'sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
  res.redirect('/login');
});

/* ---------- staff ---------- */

app.use(['/staff', '/api/staff'], requireStaff);

app.get('/staff', (req, res) => res.send(V.boardPage({ me: req.me })));

app.get('/api/staff/orders', wrap(async (req, res) => {
  const mine = req.query.scope === 'mine';
  const { rows } = await db.query(
    `select o.*, t.code as table_code, t.zone, t.description
       from orders o join dining_tables t on t.id = o.table_id
      where o.status in ('new','preparing','served') ${mine ? 'and (o.agent_id = $1 or o.agent_id is null)' : ''}
      order by o.created_at`, mine ? [req.me.id] : []);
  const lines = await orderLines(rows.map((r) => r.id));
  const shifts = await loadShifts();
  const zones = [...new Set((await db.query('select zone from dining_tables order by position')).rows.map((r) => r.zone))];
  res.json({
    now: Date.now(),
    onShift: zones.map((z) => ({ zone: z, agent: shiftFor(shifts, z)?.agent_name || null })),
    orders: rows.map((o) => ({
      id: o.id, status: o.status, statusLabel: STATUS_LABEL[o.status], next: NEXT_STATUS[o.status] || null,
      action: ACTION_LABEL[o.status] || null, table: o.table_code, zone: o.zone, description: o.description,
      agentId: o.agent_id, agent: o.agent_name, note: o.note, total: o.total,
      createdAt: new Date(o.created_at).getTime(), time: fmtTime(o.created_at),
      lines: (lines.get(o.id) || []).map((l) => ({ qty: l.qty, name: l.name })),
    })),
  });
}));

app.post('/api/staff/orders/:id/status', wrap(async (req, res) => {
  const status = String(req.body?.status || '');
  if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Unknown status.' });
  const { rows } = await db.query('select * from orders where id = $1', [Number(req.params.id)]);
  const order = rows[0];
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  const allowed = status === 'cancelled' ? ['new', 'preparing'].includes(order.status) : NEXT_STATUS[order.status] === status;
  if (!allowed) return res.status(409).json({ error: `This order is already ${STATUS_LABEL[order.status].toLowerCase()}. Refresh the board.` });
  // An unassigned order belongs to whoever moves it first.
  const claim = order.agent_id == null;
  await db.query(
    `update orders set status = $1, updated_at = now(), paid_at = case when $1 = 'paid' then now() else paid_at end
       ${claim ? ', agent_id = $3, agent_name = $4' : ''} where id = $2`,
    claim ? [status, order.id, req.me.id, req.me.name] : [status, order.id]);
  res.json({ ok: true });
}));

app.get('/staff/orders', wrap(async (req, res) => {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(req.query.day || '') ? req.query.day : localParts().ymd;
  const agent = /^\d+$/.test(req.query.agent || '') ? Number(req.query.agent) : '';
  const status = STATUSES.includes(req.query.status) ? req.query.status : '';
  const where = [`(o.created_at at time zone '${TZ}')::date = $1::date`];
  const params = [day];
  if (agent) { params.push(agent); where.push(`o.agent_id = $${params.length}`); }
  if (status) { params.push(status); where.push(`o.status = $${params.length}`); }
  const { rows: orders } = await db.query(
    `select o.*, t.code as table_code, t.zone from orders o join dining_tables t on t.id = o.table_id
      where ${where.join(' and ')} order by o.created_at desc`, params);
  const lines = await orderLines(orders.map((o) => o.id));
  for (const o of orders) o.summary = (lines.get(o.id) || []).map((l) => `${l.qty} × ${l.name}`).join(', ');
  const { rows: summary } = await db.query(
    `select o.agent_name, count(*)::int as n,
            count(*) filter (where o.status = 'paid')::int as paid,
            coalesce(sum(o.total) filter (where o.status = 'paid'), 0)::int as takings
       from orders o where (o.created_at at time zone '${TZ}')::date = $1::date
      group by o.agent_name order by takings desc`, [day]);
  const agents = (await db.query('select id, name from agents order by name')).rows;
  res.send(V.ordersPage({ me: req.me, orders, agents, summary, filters: { day, agent, status } }));
}));

app.get('/staff/orders/:id/print', wrap(async (req, res) => {
  const { rows } = await db.query(
    `select o.*, t.code as table_code, t.zone, t.description from orders o join dining_tables t on t.id = o.table_id where o.id = $1`,
    [Number(req.params.id)]);
  if (!rows[0]) return res.status(404).send(V.notFoundPage('This order does not exist.'));
  const lines = (await orderLines([rows[0].id])).get(rows[0].id) || [];
  res.send(V.printPage({ order: rows[0], lines, copy: req.query.copy === 'kitchen' ? 'kitchen' : 'bill' }));
}));

async function tablesWithQr() {
  const { rows } = await db.query(
    `select t.*, (select count(*)::int from orders o where o.table_id = t.id and o.status in ('new','preparing','served')) as open
       from dining_tables t order by t.position`);
  for (const t of rows) t.svg = await qrSvg(`${BASE_URL}/t/${t.token}`);
  return rows;
}

app.get('/staff/tables', wrap(async (req, res) => {
  res.send(V.tablesPage({ me: req.me, tables: await tablesWithQr(), baseUrl: BASE_URL }));
}));

app.get('/staff/tables/print', wrap(async (req, res) => {
  res.send(V.tableCardsPrint({ tables: await tablesWithQr() }));
}));

app.get('/staff/team', wrap(async (req, res) => {
  const shifts = await loadShifts();
  const zones = [...new Set((await db.query('select zone from dining_tables order by position')).rows.map((r) => r.zone))];
  const { rows: stats } = await db.query(
    `select a.id, a.name, a.role,
            count(o.id)::int as n,
            count(o.id) filter (where o.status in ('new','preparing','served'))::int as open,
            coalesce(sum(o.total) filter (where o.status = 'paid'), 0)::int as takings
       from agents a
       left join orders o on o.agent_id = a.id and (o.created_at at time zone '${TZ}')::date = $1::date
      where a.active group by a.id order by takings desc, a.name`, [localParts().ymd]);
  res.send(V.teamPage({
    me: req.me, shifts, stats, isManager: req.me.role === 'manager',
    onNow: zones.map((z) => ({ zone: z, agent: shiftFor(shifts, z)?.agent_name })),
    nowLabel: `at ${localParts().hhmm}`,
  }));
}));

/* ---------- menu and photos ---------- */

app.get('/staff/menu', wrap(async (req, res) => {
  res.send(V.menuAdminPage({ me: req.me, categories: await loadMenu(), error: req.query.error }));
}));

const backTo = (res, itemId, error) => res.redirect(`/staff/menu${error ? `?error=${encodeURIComponent(error)}` : ''}#item-${itemId}`);

app.post('/staff/menu/items/:id/images', wrap(async (req, res) => {
  const itemId = Number(req.params.id);
  let url;
  try { url = new URL(String(req.body.url || '').trim()); } catch { url = null; }
  if (!url || !['http:', 'https:'].includes(url.protocol) || url.href.length > 600) {
    return backTo(res, itemId, 'Paste a full image link starting with https://');
  }
  const { rows } = await db.query('select coalesce(max(position), -1)::int + 1 as pos from item_images where item_id = $1', [itemId]);
  await db.query('insert into item_images (item_id, url, position) values ($1,$2,$3)', [itemId, url.href, rows[0].pos]);
  backTo(res, itemId);
}));

app.post('/staff/menu/images/:id/cover', wrap(async (req, res) => {
  const { rows } = await db.query('select item_id from item_images where id = $1', [Number(req.params.id)]);
  if (!rows[0]) return res.redirect('/staff/menu');
  await db.query(`update item_images set position = (select coalesce(min(position), 0) - 1 from item_images where item_id = $1) where id = $2`,
    [rows[0].item_id, Number(req.params.id)]);
  backTo(res, rows[0].item_id);
}));

app.post('/staff/menu/images/:id/delete', wrap(async (req, res) => {
  const { rows } = await db.query('delete from item_images where id = $1 returning item_id', [Number(req.params.id)]);
  rows[0] ? backTo(res, rows[0].item_id) : res.redirect('/staff/menu');
}));

app.post('/staff/menu/items/:id/availability', wrap(async (req, res) => {
  await db.query('update items set available = not available where id = $1', [Number(req.params.id)]);
  backTo(res, Number(req.params.id));
}));

app.post('/staff/demo/reset', wrap(async (req, res) => {
  if (req.me.role !== 'manager') return res.status(403).send(V.notFoundPage('Only a manager can reset the demo.'));
  await resetDemo();
  res.setHeader('Set-Cookie', 'sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
  res.redirect('/login');
}));

app.use((req, res) => res.status(404).send(V.notFoundPage()));
app.use((err, req, res, _next) => {
  console.error(err);
  if (req.path.startsWith('/api/')) return res.status(500).json({ error: 'Something failed on our side. Try again in a moment.' });
  res.status(500).send(V.notFoundPage('Something failed on our side. Try again in a moment.'));
});

app.listen(PORT, () => console.log(`Restaurant manager on :${PORT} (${BASE_URL})`));
