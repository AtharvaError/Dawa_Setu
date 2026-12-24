// Load the official datasets (data/build/*.json) into Neon Postgres and the source PDFs into the public "notices" bucket.
// Run: node --env-file=.env.local scripts/db/seed.mjs   (env from `neon deploy` / `neon env pull`)
// Re-runnable: government tables are replaced each time; the anonymous `checks` table is left alone.
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';

const root = path.resolve(import.meta.dirname, '..', '..');
const read = f => JSON.parse(fs.readFileSync(path.join(root, 'data/build', f), 'utf8'));
const db = new pg.Client({ connectionString: process.env.DATABASE_URL_UNPOOLED }); // direct: schema + bulk load
await db.connect();
await db.query(fs.readFileSync(path.join(root, 'database/schema.sql'), 'utf8'));

// One INSERT ... FROM jsonb per table: a single round trip each, even for 7,521 alerts.
const arr = k => `ARRAY(SELECT jsonb_array_elements_text(coalesce(e->'${k}', '[]')))`;
const load = async (table, rows, cols, exprs) => {
  await db.query('BEGIN');
  await db.query(`TRUNCATE ${table} RESTART IDENTITY`);
  await db.query(`INSERT INTO ${table} (${cols}) SELECT ${exprs} FROM jsonb_array_elements($1::jsonb) e`, [JSON.stringify(rows)]);
  await db.query('COMMIT');
  const { rows: [{ n }] } = await db.query(`SELECT count(*)::int n FROM ${table}`);
  console.log(table.padEnd(13), n, 'rows');
};
const t = k => `e->>'${k}'`;
await load('banned_fdc', read('banned_fdc.json'), 'ingredients, text, form, condition, status, rule, notice, date, source',
  [arr('ingredients'), ...['text', 'form', 'condition', 'status', 'rule', 'notice', 'date', 'source'].map(t)].join(', '));
await load('alerts', read('alerts.json'), 'type, batch, product, brand, maker, mfg, exp, result, lab, month, note',
  ['type', 'batch', 'product', 'brand', 'maker', 'mfg', 'exp', 'result', 'lab', 'month', 'note'].map(t).join(', '));
await load('h2_brands', read('schedule_h2.json').brands, 'serial, brand, product', `(e->>'serial')::int, ${t('brand')}, ${t('product')}`);
await load('nlem', read('nlem.json'), 'code, name, ingredients, levels, forms', `${t('code')}, ${t('name')}, ${arr('ingredients')}, ${arr('levels')}, ${arr('forms')}`);
await load('jan_aushadhi', read('jan_aushadhi.json'), 'code, name, grp, unit, mrp', `(e->>'code')::int, ${t('name')}, ${t('group')}, ${t('unit')}, (e->>'mrp')::numeric`);
await db.end();

// Source PDFs -> public bucket, same relative paths the data's `source` fields use (banned_fdc/..., schedule_h2/...).
const s3 = new S3Client({ forcePathStyle: true }); // Neon needs path-style; credentials/endpoint come from AWS_* env
const pdfs = fs.readdirSync(path.join(root, 'data/raw'), { recursive: true }).filter(f => f.endsWith('.pdf'));
for (const f of pdfs) {
  const Key = f.split(path.sep).join('/');
  await s3.send(new PutObjectCommand({ Bucket: 'notices', Key, Body: fs.readFileSync(path.join(root, 'data/raw', f)),
    ContentType: 'application/pdf', CacheControl: 'public, max-age=86400' }));
}
console.log('notices      ', pdfs.length, 'PDFs uploaded');
