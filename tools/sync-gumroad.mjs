#!/usr/bin/env node
/* ==========================================================================
   ELDOVANT Shop — Gumroad catalogue sync (zero dependencies, Node ≥ 18).

   Reads the products PUBLISHED on your Gumroad account through Gumroad's official API
   (GET https://api.gumroad.com/v2/products) and writes:

     gumroad-products.json            the public catalogue the build turns into pages
     assets/products/gumroad/<id>.*   each product's cover, copied to this site

   Run by .github/workflows/sync.yml (every 6 hours + on demand). The token lives only in
   GitHub → Settings → Secrets → GUMROAD_ACCESS_TOKEN: it is never written to any file.

   node tools/sync-gumroad.mjs                  normal run (needs GUMROAD_ACCESS_TOKEN)
   node tools/sync-gumroad.mjs --allow-empty    accept an empty account (otherwise refused, see below)
   node tools/sync-gumroad.mjs --report f.md    also write a human-readable report

   Safety rules (a bad run can never empty the shop):
   - any API / network / auth error  → exit 1, nothing is written;
   - 0 products while the previous catalogue had some → exit 1 (use --allow-empty if you really did unpublish everything);
   - private numbers (sales counts, revenue) are used only to detect "sold out" and are never written to the repository.
   ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '..');
const argv = process.argv.slice(2);
const arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const OUT_JSON = path.resolve(arg('--out') || path.join(REPO, 'gumroad-products.json'));
const ASSET_DIR_REL = 'assets/products/gumroad';
const ASSET_DIR = path.resolve(arg('--assets') || path.join(REPO, ASSET_DIR_REL));
const REPORT = arg('--report') ? path.resolve(arg('--report')) : null;
const ALLOW_EMPTY = argv.includes('--allow-empty');
const API = (process.env.GUMROAD_API_BASE || 'https://api.gumroad.com/v2').replace(/\/$/, '');
const TOKEN = process.env.GUMROAD_ACCESS_TOKEN || '';

const die = (m) => { console.error('\n✖ ' + m + '\n'); process.exit(1); };
const note = [];            // human-readable lines for the report
const log = (m) => { console.log(m); };

/* shop URL (to build the receipt line) — read from shop-data.js without executing anything else */
let SHOP_URL = 'https://shop.eldovant.com';
try {
  const sb = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(REPO, 'shop-data.js'), 'utf8'), sb);
  if (sb.window.ELDOVANT_SHOP?.config?.siteUrl) SHOP_URL = sb.window.ELDOVANT_SHOP.config.siteUrl.replace(/\/$/, '');
} catch { /* defaults are fine */ }

if (!TOKEN) die('GUMROAD_ACCESS_TOKEN is not set. Add it in GitHub → Settings → Secrets and variables → Actions (see SHOP-GUIDE.md §4).');

/* ---------- small helpers ---------- */
const ZERO_DECIMAL = new Set(['jpy', 'krw', 'vnd', 'clp', 'pyg', 'isk', 'huf']);
const toMajor = (n, cur) => ZERO_DECIMAL.has(String(cur).toLowerCase()) ? Number(n) : Math.round(Number(n)) / 100;
const slugify = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

function decodeEntities(s) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', euro: '€' };
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') { const c = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(c) && c > 0 && c < 0x110000 ? String.fromCodePoint(c) : ''; }
    return Object.prototype.hasOwnProperty.call(named, e.toLowerCase()) ? named[e.toLowerCase()] : m;
  });
}

/* Gumroad descriptions are HTML. The shop shows PLAIN TEXT only (paragraphs + bullet lists): no markup from outside ever reaches a page.
   Optional bilingual convention: a paragraph that is exactly [EN] or [IT] starts the text for that language;
   text before the first marker is shared. Without markers the same text is used in both languages. */
function parseDescription(html) {
  let s = String(html || '');
  s = s.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '');
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<li[^>]*>/gi, '\n• ').replace(/<\/li>/gi, '\n');
  s = s.replace(/<\/(p|div|h[1-6]|ul|ol|blockquote|section|figure)>/gi, '\n\n').replace(/<(p|div|h[1-6]|ul|ol|blockquote|section|figure)[^>]*>/gi, '\n\n');
  s = s.replace(/<[^>]+>/g, '');
  s = decodeEntities(s).replace(/ /g, ' ').replace(/\r/g, '');
  const blocks = s.split(/\n{2,}/).map(b => b.split('\n').map(l => l.replace(/[ \t]+/g, ' ').trim()).filter(Boolean)).filter(b => b.length);
  const bucket = { common: [], en: [], it: [] };
  let cur = 'common', marked = false;
  for (const b of blocks) {
    if (b.length === 1 && /^\[(EN|IT)\]$/i.test(b[0])) { cur = b[0].slice(1, 3).toLowerCase(); marked = true; continue; }
    bucket[cur].push(b);
  }
  const toDoc = (list) => {
    const paragraphs = [], bullets = [];
    list.forEach(b => b.forEach(line => {
      if (line.startsWith('• ')) { const t = line.slice(2).trim(); if (t) bullets.push(t); }
      else if (/^[-–—*]\s+\S/.test(line) && b.length > 1) { bullets.push(line.replace(/^[-–—*]\s+/, '')); }
      else paragraphs.push(line);
    }));
    return { paragraphs, bullets };
  };
  if (!marked) { const d = toDoc(bucket.common); return { en: d, it: d, bilingual: false }; }
  const en = toDoc([...bucket.common, ...bucket.en]), it = toDoc([...bucket.common, ...bucket.it]);
  const empty = (d) => !d.paragraphs.length && !d.bullets.length;
  return { en: empty(en) ? it : en, it: empty(it) ? en : it, bilingual: !empty(en) && !empty(it) };
}

/* ---------- image size without dependencies ---------- */
function imageInfo(buf) {
  if (buf.length > 24 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: 'png', width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  if (buf.length > 10 && buf.slice(0, 3).toString('latin1') === 'GIF') return { ext: 'gif', width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
  if (buf.length > 30 && buf.slice(0, 4).toString('latin1') === 'RIFF' && buf.slice(8, 12).toString('latin1') === 'WEBP') {
    const t = buf.slice(12, 16).toString('latin1');
    if (t === 'VP8X') return { ext: 'webp', width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
    if (t === 'VP8L') { const b = buf.readUInt32LE(21); return { ext: 'webp', width: 1 + (b & 0x3fff), height: 1 + ((b >> 14) & 0x3fff) }; }
    if (t === 'VP8 ') return { ext: 'webp', width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  }
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const m = buf[i + 1];
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
      const len = buf.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { ext: 'jpg', height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
      i += 2 + len;
    }
  }
  return null;
}

async function http(url, opts = {}, tries = 3) {
  let last;
  for (let n = 1; n <= tries; n++) {
    try {
      const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(30000) });
      if (r.status >= 500 || r.status === 429) { last = new Error(`HTTP ${r.status}`); await new Promise(res => setTimeout(res, 1200 * n)); continue; }
      return r;
    } catch (e) { last = e; await new Promise(res => setTimeout(res, 1200 * n)); }
  }
  throw last;
}

/* ---------- 1. fetch ---------- */
log(`Reading products from ${API}/products …`);
let raw;
try {
  const r = await http(`${API}/products`, { headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/json' } });
  if (r.status === 401 || r.status === 403) die(`Gumroad refused the access token (HTTP ${r.status}). Generate a new one: Gumroad → Settings → Advanced → Applications → your application → Generate access token, then update the GUMROAD_ACCESS_TOKEN secret.`);
  if (!r.ok) die(`Gumroad answered HTTP ${r.status}. Nothing was changed.`);
  raw = await r.json();
} catch (e) { die(`Could not reach Gumroad (${e.message}). Nothing was changed.`); }
if (!raw || raw.success !== true || !Array.isArray(raw.products)) die(`Unexpected answer from Gumroad (${raw && raw.message ? raw.message : 'no products array'}). Nothing was changed.`);

let previous = null;
try { previous = JSON.parse(fs.readFileSync(OUT_JSON, 'utf8')); } catch { /* first run */ }
const prevById = new Map(((previous && previous.products) || []).map(p => [p.id, p]));

/* ---------- 2. normalise ---------- */
const products = [];
const skipped = [];
const usedIds = new Set();
for (const g of raw.products) {
  const label = g.name || g.id || '(unnamed)';
  if (g.deleted) continue;
  if (!g.published) { skipped.push([label, 'not published (draft) — correctly hidden']); continue; }
  if (g.is_tiered_membership || g.subscription_duration) { skipped.push([label, 'membership / subscription — not supported by the shop yet']); continue; }
  const m = /^https:\/\/([a-z0-9-]+\.)?gumroad\.com\/l\/([A-Za-z0-9_-]+)\/?$/.exec(String(g.short_url || ''));
  if (!m) { skipped.push([label, `unexpected product URL (${g.short_url || 'none'})`]); continue; }
  const permalink = m[2];
  let id = slugify(permalink) || ('p-' + crypto.createHash('sha1').update(String(g.id)).digest('hex').slice(0, 8));
  while (usedIds.has(id)) id += '-2';
  usedIds.add(id);

  const currency = String(g.currency || 'usd').toUpperCase();
  const variantsRaw = Array.isArray(g.variants) ? g.variants : [];
  const group = variantsRaw.find(v => Array.isArray(v.options) && v.options.length);
  if (variantsRaw.filter(v => Array.isArray(v.options) && v.options.length).length > 1) note.push(`“${label}”: more than one variant group — only “${group.title}” is offered on the shop; the rest is chosen in Gumroad's window.`);
  const variants = group ? group.options.map(o => ({ name: String(o.name), priceDelta: toMajor(o.price_difference_cents ?? o.price_difference ?? 0, currency) })) : [];

  const details = [];
  if (g.file_info && typeof g.file_info === 'object') Object.entries(g.file_info).forEach(([k, v]) => { if (v !== null && v !== '' && typeof v !== 'object') details.push({ k: String(k), v: String(v) }); });

  const soldOut = g.max_purchase_count != null && typeof g.sales_count === 'number' && g.sales_count >= g.max_purchase_count;
  const desc = parseDescription(g.description);

  /* cover → copied to this site (so the shop never depends on Gumroad's CDN for what it displays) */
  let image = null;
  const prev = prevById.get(id);
  if (g.thumbnail_url) {
    const known = prev && prev.image && prev.image.source === g.thumbnail_url && fs.existsSync(path.join(REPO, prev.image.src));
    if (known && !arg('--assets')) image = prev.image;
    else {
      try {
        const r = await http(g.thumbnail_url);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const buf = Buffer.from(await r.arrayBuffer());
        if (buf.length > 15 * 1024 * 1024) throw new Error('image larger than 15 MB');
        const info = imageInfo(buf);
        if (!info || !info.width || !info.height) throw new Error('not a PNG / JPEG / WebP / GIF image');
        fs.mkdirSync(ASSET_DIR, { recursive: true });
        const file = path.join(ASSET_DIR, `${id}.${info.ext}`);
        if (!fs.existsSync(file) || !fs.readFileSync(file).equals(buf)) fs.writeFileSync(file, buf);
        image = { src: `${ASSET_DIR_REL}/${id}.${info.ext}`, width: info.width, height: info.height, source: g.thumbnail_url };
      } catch (e) {
        if (prev && prev.image && fs.existsSync(path.join(REPO, prev.image.src))) { image = prev.image; note.push(`“${label}”: cover could not be refreshed (${e.message}) — kept the previous one.`); }
        else note.push(`“${label}”: cover could not be downloaded (${e.message}) — the shop shows its neutral cover.`);
      }
    }
  } else note.push(`“${label}”: no thumbnail on Gumroad — the shop shows its neutral cover. Add a cover image on Gumroad.`);

  products.push({
    id, gumroadId: String(g.id || ''), permalink, url: `https://${m[1] || ''}gumroad.com/l/${permalink}`,
    name: String(g.name || permalink),
    tags: (Array.isArray(g.tags) ? g.tags : []).map(String),
    price: { amount: toMajor(g.price ?? 0, currency), currency, pwyw: !!g.customizable_price },
    variantTitle: group ? String(group.title || '') : '',
    variants, details,
    description: { en: desc.en, it: desc.it, bilingual: desc.bilingual },
    image, soldOut,
    previewUrl: typeof g.preview_url === 'string' && /^https:\/\//.test(g.preview_url) ? g.preview_url : null,
    receiptOk: typeof g.custom_receipt === 'string' && g.custom_receipt.includes(SHOP_URL)
  });
}

if (!products.length && prevById.size && !ALLOW_EMPTY) die(`Gumroad returned no published products, but the shop currently lists ${prevById.size}. Refusing to empty the shop (a wrong token or a temporary Gumroad problem looks exactly like this). If you really unpublished everything, run with --allow-empty.`);

/* ---------- 3. write (only if something changed) ---------- */
const out = { source: 'gumroad', products: products.map(({ receiptOk, ...p }) => p) };
const text = JSON.stringify(out, null, 2) + '\n';
const before = fs.existsSync(OUT_JSON) ? fs.readFileSync(OUT_JSON, 'utf8') : '';
if (text !== before) { fs.mkdirSync(path.dirname(OUT_JSON), { recursive: true }); fs.writeFileSync(OUT_JSON, text); }

/* remove covers of products that no longer exist */
if (fs.existsSync(ASSET_DIR)) {
  const keep = new Set(products.filter(p => p.image).map(p => path.basename(p.image.src)));
  fs.readdirSync(ASSET_DIR).forEach(f => { if (!keep.has(f) && /\.(png|jpe?g|webp|gif)$/i.test(f)) fs.rmSync(path.join(ASSET_DIR, f)); });
}

/* ---------- 4. report ---------- */
const added = products.filter(p => !prevById.has(p.id)).map(p => p.name);
const removed = [...prevById.values()].filter(p => !usedIds.has(p.id)).map(p => p.name);
const changed = products.filter(p => prevById.has(p.id) && JSON.stringify({ ...prevById.get(p.id) }) !== JSON.stringify(out.products.find(x => x.id === p.id))).map(p => p.name);
const lines = [];
lines.push('# ELDOVANT Shop — Gumroad sync', '');
lines.push(`Products on the shop: **${products.length}**${text === before ? ' (no changes)' : ''}`);
if (added.length) lines.push('', '**New:** ' + added.join(', '));
if (changed.length) lines.push('', '**Updated:** ' + changed.join(', '));
if (removed.length) lines.push('', '**Removed (unpublished/deleted on Gumroad):** ' + removed.join(', '));
const noReceipt = products.filter(p => !p.receiptOk);
if (noReceipt.length) {
  lines.push('', '## Receipt text to paste in Gumroad (product → Content → “Receipt” / custom receipt message)', '',
    'Gumroad cannot redirect a customer back automatically after payment; the receipt link is how they reach the ELDOVANT confirmation page. These products do not have it yet:', '');
  noReceipt.forEach(p => lines.push(`- **${p.name}** — \`Grazie! Torna a ELDOVANT: ${SHOP_URL}/it/ordine/?status=success&p=${p.id}\`  ·  EN: \`${SHOP_URL}/en/order/?status=success&p=${p.id}\``));
}
if (skipped.length) { lines.push('', '## Not shown on the shop', ''); skipped.forEach(s => lines.push(`- ${s[0]} — ${s[1]}`)); }
if (note.length) { lines.push('', '## Notes', ''); note.forEach(n => lines.push('- ' + n)); }
const report = lines.join('\n') + '\n';
console.log('\n' + report);
if (REPORT) fs.writeFileSync(REPORT, report);
if (process.env.GITHUB_STEP_SUMMARY) { try { fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, report); } catch { /* optional */ } }
console.log(text === before ? '✔ Catalogue already up to date.' : `✔ Catalogue written (${products.length} products).`);
