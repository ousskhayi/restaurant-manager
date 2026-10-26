// Content-hashed URLs for static files, so every deploy busts browser and Cloudflare caches.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';

const root = new URL('../public', import.meta.url).pathname;
const hashes = new Map();

(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full);
    else hashes.set('/' + relative(root, full), createHash('sha1').update(readFileSync(full)).digest('hex').slice(0, 10));
  }
})(root);

export const asset = (path) => (hashes.has(path) ? `${path}?v=${hashes.get(path)}` : path);
export const publicDir = root;
