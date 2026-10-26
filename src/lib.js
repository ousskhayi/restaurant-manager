import crypto from 'node:crypto';

export const TZ = 'Africa/Casablanca';
export const RESTAURANT = {
  name: 'Riad Zellij',
  address: '14 Rue Ibn Batouta, Casablanca',
  phone: '+212 522 00 00 00',
  ice: '000000000000000',
};

export const STATUSES = ['new', 'preparing', 'served', 'paid', 'cancelled'];
export const NEXT_STATUS = { new: 'preparing', preparing: 'served', served: 'paid' };
export const STATUS_LABEL = {
  new: 'New', preparing: 'Preparing', served: 'Served', paid: 'Paid', cancelled: 'Cancelled',
};
export const ACTION_LABEL = { new: 'Start preparing', preparing: 'Mark served', served: 'Mark paid' };

export function h(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export const mad = (n) => `${Number(n).toLocaleString('fr-MA')} MAD`;

// Local wall-clock parts in the restaurant's time zone.
export function localParts(date = new Date()) {
  const f = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit',
  });
  const p = Object.fromEntries(f.formatToParts(date).map((x) => [x.type, x.value]));
  const dow = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
  return { hhmm: `${p.hour}:${p.minute}`, dow, ymd: `${p.year}-${p.month}-${p.day}` };
}

export const fmtTime = (d) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(new Date(d));
export const fmtDate = (d) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(d));
export const fmtDateTime = (d) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(d));

// Which agent is responsible for a zone at a given moment.
export function shiftFor(shifts, zone, date = new Date()) {
  const { hhmm, dow } = localParts(date);
  return shifts.find((s) =>
    s.zones.includes(zone) && s.days.includes(dow) && s.start_time <= hhmm && hhmm < s.end_time) || null;
}

export function hashPin(pin) {
  const salt = crypto.randomBytes(8).toString('hex');
  return `${salt}:${crypto.scryptSync(String(pin), salt, 32).toString('hex')}`;
}
export function checkPin(pin, stored) {
  const [salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  const got = crypto.scryptSync(String(pin), salt, 32);
  return crypto.timingSafeEqual(got, Buffer.from(hash, 'hex'));
}

const SECRET = process.env.SESSION_SECRET || 'local-dev-secret';
export function sign(value) {
  const mac = crypto.createHmac('sha256', SECRET).update(String(value)).digest('base64url');
  return `${value}.${mac}`;
}
export function unsign(signed) {
  if (!signed) return null;
  const i = signed.lastIndexOf('.');
  if (i < 1) return null;
  const value = signed.slice(0, i);
  const a = Buffer.from(sign(value));
  const b = Buffer.from(signed);
  return a.length === b.length && crypto.timingSafeEqual(a, b) ? value : null;
}

export const token = () => crypto.randomBytes(6).toString('base64url');

// Build a Date from a wall-clock time in the restaurant's time zone.
export function zonedDate(ymd, hour, minute) {
  const [y, mo, d] = ymd.split('-').map(Number);
  const guess = Date.UTC(y, mo - 1, d, hour, minute);
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  const p = Object.fromEntries(f.formatToParts(new Date(guess)).map((x) => [x.type, x.value]));
  const asLocal = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  return new Date(guess - (asLocal - guess));
}
