// Postgres in production (DATABASE_URL), embedded PGlite for local runs.
import { readFile } from 'node:fs/promises';

let db;

export async function getDb() {
  if (db) return db;
  if (process.env.DATABASE_URL) {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 8 });
    db = {
      query: (text, params) => pool.query(text, params),
      exec: (text) => pool.query(text),
    };
  } else {
    const { PGlite } = await import('@electric-sql/pglite');
    const lite = new PGlite(process.env.PGLITE_DIR || undefined);
    db = {
      query: (text, params) => lite.query(text, params),
      exec: (text) => lite.exec(text),
    };
  }
  const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
  await db.exec(schema);
  return db;
}
