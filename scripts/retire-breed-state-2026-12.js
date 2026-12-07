#!/usr/bin/env node
/**
 * retire-breed-state-2026-12.js
 *
 * Retires the 150 thin breed x state pages (/breeds/<breed>-cost-in-<state>/),
 * noindex since 2026-06 (prune-breed-state.js) with zero GSC clicks/impressions.
 *
 *   1. deletes every breeds/*-cost-in-* directory
 *   2. adds a 301 per retired URL (with + without trailing slash) to vercel.json,
 *      pointing at the breed's main page (legacy cats live at <slug>-cat-cost/)
 *   3. replaces the "<Breed> cost in your state" block on breed pages with one
 *      sentence linking /guides/vet-costs-by-state/, and the "Popular breeds in
 *      <State>" block on state hubs with links to the main breed pages
 *
 * Idempotent: redirects are derived from the state-hub links (or vercel.json on
 * re-run), existing redirect sources are skipped, replaced blocks no longer match.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const BREEDS = path.join(ROOT, 'breeds');
const STATES = path.join(ROOT, 'states');
const VERCEL = path.join(ROOT, 'vercel.json');
const LEGACY_CATS = new Set(['bengal', 'british-shorthair', 'maine-coon', 'persian',
  'ragdoll', 'scottish-fold', 'siamese', 'sphynx']);

function breedDir(slug) {
  return LEGACY_CATS.has(slug) ? `${slug}-cat-cost` : `${slug}-cost`;
}
function mainUrl(slug) {
  const dir = breedDir(slug);
  if (!fs.existsSync(path.join(BREEDS, dir, 'index.html'))) throw new Error(`missing breed page: ${dir}`);
  return `/breeds/${dir}/`;
}

// --- 1. the retired set: the full 10 breeds x 15 states grid ----------------
const RETIRED_BREEDS = ['chihuahua', 'dachshund', 'french-bulldog', 'german-shepherd', 'golden-retriever',
  'labrador-retriever', 'maine-coon', 'poodle', 'siamese', 'yorkshire-terrier'];
const RETIRED_STATES = ['arizona', 'california', 'florida', 'georgia', 'illinois', 'massachusetts', 'michigan',
  'new-jersey', 'new-york', 'north-carolina', 'ohio', 'pennsylvania', 'texas', 'virginia', 'washington'];
const retired = new Set(RETIRED_BREEDS.flatMap(b => RETIRED_STATES.map(s => `${b}-cost-in-${s}`)));
const htmlFiles = [
  ...fs.readdirSync(BREEDS).filter(d => !/-cost-in-/.test(d)).map(d => path.join(BREEDS, d, 'index.html')),
  ...fs.readdirSync(STATES).map(d => path.join(STATES, d, 'index.html')),
].filter(f => fs.existsSync(f));
// anything on disk or linked must be in the fixed grid, or it would lose its redirect
for (const d of fs.readdirSync(BREEDS)) if (/-cost-in-/.test(d) && !retired.has(d)) throw new Error('unexpected dir ' + d);
for (const f of htmlFiles) {
  for (const m of fs.readFileSync(f, 'utf8').matchAll(/\/breeds\/([a-z0-9-]+-cost-in-[a-z0-9-]+)\//g)) {
    if (!retired.has(m[1])) throw new Error(`unexpected link ${m[1]} in ${f}`);
  }
}

// --- 2. vercel.json redirects (text insert keeps the file's one-line style) --
const raw = fs.readFileSync(VERCEL, 'utf8');
const eol = raw.includes('\r\n') ? '\r\n' : '\n';
const have = new Set(JSON.parse(raw).redirects.map(r => r.source));
const lines = [];
for (const d of [...retired].sort()) {
  const dest = mainUrl(d.split('-cost-in-')[0]);
  for (const source of [`/breeds/${d}/`, `/breeds/${d}`]) {
    if (have.has(source)) continue;
    lines.push(`    { "source": "${source}", "destination": "${dest}", "permanent": true }`);
  }
}
const added = lines.length;
if (added) {
  const close = /(\})(\s*\]\s*\}\s*)$/; // last redirect entry, then the closing ] } of the file
  if (!close.test(raw)) throw new Error('vercel.json: redirects array is not last; cannot insert');
  const out = raw.replace(close, (_, brace, tail) => brace + ',' + eol + lines.join(',' + eol) + tail);
  const parsed = JSON.parse(out); // throws if the insert broke the JSON
  if (parsed.redirects.length >= 1024) throw new Error(`too many redirects: ${parsed.redirects.length}`); // Vercel cap
  fs.writeFileSync(VERCEL, out);
}
const vercel = JSON.parse(fs.readFileSync(VERCEL, 'utf8'));

// --- 3. delete the directories ----------------------------------------------
const deleted = [];
for (const d of fs.readdirSync(BREEDS)) {
  if (!/-cost-in-/.test(d)) continue;
  fs.rmSync(path.join(BREEDS, d), { recursive: true, force: true });
  deleted.push(d);
}

// --- 4. replace link blocks --------------------------------------------------
const BREED_BLOCK = /<!-- breed-state-cross-links -->\s*<section><div class="container">\s*<h2>[^<]* cost in your state<\/h2>[\s\S]*?<\/ul>\s*<\/div><\/section>/;
const STATE_BLOCK = /(<!-- state-cross-links -->\s*<section><div class="container">\s*<h2>Popular breeds in [^<]*<\/h2>)\s*<p>[^<]*<\/p>\s*(<ul[^>]*>)([\s\S]*?)(<\/ul>\s*<\/div><\/section>)/;
const edited = [];
for (const f of htmlFiles) {
  let html = fs.readFileSync(f, 'utf8');
  const before = html;
  html = html.replace(BREED_BLOCK, '<!-- breed-state-cross-links -->\n  <section><div class="container">\n' +
    '    <p>Vet prices vary by state; see <a href="/guides/vet-costs-by-state/">vet costs in all 50 states</a>.</p>\n' +
    '  </div></section>');
  html = html.replace(STATE_BLOCK, (all, head, ulOpen, items, tail) => {
    const lis = items.replace(/<li><a href="\/breeds\/([a-z0-9-]+)-cost-in-[a-z0-9-]+\/">([^<]+?) cost in [^<]+<\/a><\/li>/g,
      (_, slug, name) => `<li><a href="${mainUrl(slug)}">${name} cost</a></li>`);
    return `${head}\n    <p>Breed-specific cost pages:</p>\n    ${ulOpen}${lis}${tail}`;
  });
  if (html !== before) { fs.writeFileSync(f, html); edited.push(path.relative(ROOT, f)); }
  if (/-cost-in-/.test(html)) console.log('  !! still links a retired page: ' + path.relative(ROOT, f));
}

console.log(`deleted ${deleted.length} dirs:\n  ` + (deleted.join('\n  ') || '(none)'));
console.log(`redirects added: ${added} (total now ${vercel.redirects.length})`);
console.log(`pages edited: ${edited.length}\n  ` + (edited.join('\n  ') || '(none)'));
