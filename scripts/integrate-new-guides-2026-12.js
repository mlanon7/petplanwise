#!/usr/bin/env node
/**
 * integrate-new-guides-2026-12.js  (one-shot, idempotent, assertion-based)
 *
 * Wires 9 new guide pages into the site:
 *   1. guides/index.html   - hub cards + ItemList JSON-LD
 *   2. vet-costs/index.html - hub cards + ItemList JSON-LD + service count
 *   3. contextual links INTO each new guide from related guides
 *      (a list item in the page's own "Related ..." list when it has one,
 *       otherwise a pill in the <!-- related-guides --> module)
 *   4. index.html          - two links in the "Popular cost guides" block
 *   5. sitemap-guides.xml  - <url> entries for the new guides
 *
 * Sitemap lastmod stamping for changed files is a separate step
 * (scripts/stamp-sitemap-lastmod-2026-12.js) because it depends on git state.
 *
 * Usage: node scripts/integrate-new-guides-2026-12.js [--dry]
 * Every anchor is asserted to match exactly once; any miss aborts before a
 * single file is written. Re-running is a no-op. No CSS/JS touched.
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const DRY = process.argv.includes('--dry');
const TODAY = '2026-12-02';

const NEW = [
  { slug: 'dog-vet-visit-cost', card: 'Dog vet visit', pill: 'How much is a vet visit for a dog?',
    blurb: 'Dog vet visits cost $50–$80 for the exam and $100–$350 with vaccines; routine care runs $150–$600 a year.',
    li: ['Dog vet visit cost', 'the exam fee, a visit with vaccines, and a year of routine care.'] },
  { slug: 'cat-vet-visit-cost', card: 'Cat vet visit', pill: 'How much is a vet visit for a cat?',
    blurb: 'Cat exam $45–$75, wellness visit with vaccines $90–$300, routine vet bills $120–$480 a year.',
    li: ['Cat vet visit cost', 'the exam fee, a wellness visit with vaccines, and yearly vet bills.'] },
  { slug: 'affordable-vet-near-me', card: 'Affordable vet near me', pill: 'Affordable vet near me: what a visit should cost',
    blurb: 'What a fair local vet price looks like, what to ask on the phone, and where lower-cost care exists.',
    li: ['Affordable vet near me', 'what a fair local price looks like and what to ask on the phone.'] },
  { slug: 'dog-surgery-cost', card: 'Dog surgery', pill: 'How much does dog surgery cost?',
    blurb: 'Dog surgery runs $150–$8,000: spay, neuter, ACL, hip, bloat, tumor and more priced by procedure.',
    li: ['Dog surgery cost', 'spay, neuter, ACL, hip, bloat and tumor surgery priced by procedure.'] },
  { slug: 'cat-surgery-cost', card: 'Cat surgery', pill: 'How much does cat surgery cost?',
    blurb: 'Cat surgery prices by procedure: spay and neuter $150–$500 at a private vet, major operations $800–$8,000.',
    li: ['Cat surgery cost', 'every common cat operation priced by procedure.'] },
  { slug: 'dog-broken-leg-cost', card: 'Dog broken leg', pill: 'How much does dog broken leg surgery cost?',
    blurb: 'Splint, surgical repair or amputation: $800–$7,500 for surgery, with the exam, X-ray and pelvis costs.',
    li: ['Dog broken leg surgery cost', 'splint, surgical repair or amputation, plus the exam and X-rays.'] },
  { slug: 'cat-broken-leg-cost', card: 'Cat broken leg', pill: 'How much does cat broken leg surgery cost?',
    blurb: "Splint, surgical repair or amputation: what a cat's broken leg costs, line by line.",
    li: ['Cat broken leg surgery cost', 'splint, surgical repair or amputation, line by line.'] },
  { slug: 'cat-hip-surgery-cost', card: 'Cat hip surgery', pill: 'How much does cat hip surgery cost?',
    blurb: 'FHO $1,000–$3,000 per hip, fracture repair $800–$7,500, hip replacement $4,000–$10,000 per hip.',
    li: ['Cat hip surgery cost', 'FHO, fracture repair and total hip replacement compared.'] },
  { slug: 'cat-tumor-removal-cost', card: 'Cat tumor removal', pill: 'How much does cat tumor removal cost?',
    blurb: 'Cat tumor removal runs $500–$4,000; lump vs. mastectomy, biopsy, bloodwork and anesthesia priced.',
    li: ['Cat tumor removal cost', 'lump removal vs. mastectomy, with biopsy and anesthesia.'] },
];
const BY = Object.fromEntries(NEW.map(g => [g.slug, g]));

// target -> pages that should link to it
const LINK_FROM = {
  'cat-surgery-cost': ['pet-surgery-cost', 'cat-spay-cost', 'cat-neuter-cost', 'cat-urinary-blockage-cost', 'cat-dental-extraction-cost', 'cat-acl-surgery-cost', 'cat-abscess-cost', 'cat-cancer-treatment-cost', 'cat-sedation-cost', 'pet-sedation-anesthesia-cost', 'emergency-vet-visit-cost', 'average-cost-of-owning-a-cat', 'dog-surgery-cost'],
  'dog-surgery-cost': ['pet-surgery-cost', 'dog-spay-cost', 'dog-neuter-cost', 'dog-acl-surgery-cost', 'dog-bloat-gdv-surgery-cost', 'dog-hip-dysplasia-surgery-cost', 'foreign-object-surgery-cost-dog', 'dog-tumor-removal-cost', 'cherry-eye-surgery-cost', 'dog-c-section-cost', 'dog-sedation-anesthesia-cost', 'emergency-vet-visit-cost', 'cat-surgery-cost', 'dog-vet-visit-cost'],
  'dog-vet-visit-cost': ['vet-visit-cost-without-insurance', 'vet-costs-by-state', 'dog-vaccine-cost', 'dog-bloodwork-cost', 'emergency-vet-visit-cost', 'average-cost-of-owning-a-dog', 'puppy-first-year-cost', 'senior-dog-cost', 'why-are-vet-bills-so-expensive-in-2026', 'dog-x-ray-cost', 'cat-vet-visit-cost'],
  'cat-vet-visit-cost': ['dog-vet-visit-cost', 'vet-visit-cost-without-insurance', 'vet-costs-by-state', 'cat-vaccine-cost', 'cat-bloodwork-cost', 'average-cost-of-owning-a-cat', 'kitten-first-year-cost', 'emergency-vet-visit-cost', 'cat-sedation-cost', 'cat-x-ray-cost', 'cat-dental-cleaning-cost', 'cat-urinary-blockage-cost', 'why-are-vet-bills-so-expensive-in-2026'],
  'cat-broken-leg-cost': ['cat-surgery-cost', 'cat-x-ray-cost', 'cat-sedation-cost', 'cat-acl-surgery-cost', 'cat-hip-surgery-cost', 'emergency-vet-visit-cost', 'pet-surgery-cost', 'pet-er-vs-wait-decision-guide', 'dog-broken-leg-cost'],
  'dog-broken-leg-cost': ['cat-broken-leg-cost', 'dog-x-ray-cost', 'dog-sedation-anesthesia-cost', 'dog-surgery-cost', 'pet-surgery-cost', 'dog-acl-surgery-cost', 'dog-hip-dysplasia-surgery-cost', 'emergency-vet-visit-cost', 'pet-er-vs-wait-decision-guide', 'vet-visit-cost-without-insurance'],
  'cat-hip-surgery-cost': ['dog-hip-dysplasia-surgery-cost', 'cat-surgery-cost', 'cat-acl-surgery-cost', 'cat-broken-leg-cost', 'cat-x-ray-cost', 'cat-sedation-cost', 'pet-surgery-cost', 'emergency-vet-visit-cost'],
  'cat-tumor-removal-cost': ['cat-cancer-treatment-cost', 'dog-tumor-removal-cost', 'cat-surgery-cost', 'pet-surgery-cost', 'cat-bloodwork-cost', 'cat-spay-cost', 'cat-sedation-cost', 'cat-x-ray-cost', 'pet-ultrasound-cost', 'dog-cancer-treatment-cost'],
  'affordable-vet-near-me': ['vet-costs-by-state', 'vet-visit-cost-without-insurance', 'dog-vet-visit-cost', 'cat-vet-visit-cost', 'emergency-vet-visit-cost', 'pet-er-vs-wait-decision-guide', 'why-are-vet-bills-so-expensive-in-2026', 'dog-vaccine-cost', 'cat-vaccine-cost', 'dog-spay-cost', 'dog-neuter-cost', 'cat-spay-cost', 'cat-neuter-cost', 'pet-insurance-vs-carecredit'],
};

// hub placement: [new slug, existing card it goes after]
const GUIDES_HUB = [
  ['dog-vet-visit-cost', 'cat-sedation-cost'],
  ['cat-vet-visit-cost', 'dog-vet-visit-cost'],
  ['dog-surgery-cost', 'pet-surgery-cost'],
  ['cat-surgery-cost', 'dog-surgery-cost'],
  ['dog-broken-leg-cost', 'dog-tumor-removal-cost'],
  ['cat-broken-leg-cost', 'dog-broken-leg-cost'],
  ['cat-hip-surgery-cost', 'cat-broken-leg-cost'],
  ['cat-tumor-removal-cost', 'cat-hip-surgery-cost'],
  ['affordable-vet-near-me', 'vet-costs-by-state'],
];
const VET_HUB = [
  ['dog-vet-visit-cost', 'cat-neuter-cost'],
  ['cat-vet-visit-cost', 'dog-vet-visit-cost'],
  ['affordable-vet-near-me', 'cat-vet-visit-cost'],
  ['dog-surgery-cost', 'cat-urinary-blockage-cost'],
  ['cat-surgery-cost', 'dog-surgery-cost'],
  ['dog-broken-leg-cost', 'cat-surgery-cost'],
  ['cat-broken-leg-cost', 'dog-broken-leg-cost'],
  ['cat-hip-surgery-cost', 'cat-broken-leg-cost'],
  ['cat-tumor-removal-cost', 'cat-hip-surgery-cost'],
];

// ---------- helpers ----------
const errors = [];
const log = [];
const fail = m => errors.push(m);
const cache = {};
const original = {};
function read(p) {
  if (!(p in cache)) { cache[p] = original[p] = fs.readFileSync(path.join(ROOT, p), 'utf8'); }
  return cache[p];
}
const count = (s, needle) => s.split(needle).length - 1;
// Many pages mix CRLF and LF, so an inserted line copies the ending of the
// line it sits next to; the per-file majority is only a fallback.
const eolOf = s => { const c = count(s, '\r\n'); return c >= count(s, '\n') - c ? '\r\n' : '\n'; };
const eolAt = (s, i) => { const n = s.indexOf('\n', i); return n === -1 ? eolOf(s) : s[n - 1] === '\r' ? '\r\n' : '\n'; };
const guideFile = slug => 'guides/' + slug + '/index.html';
const hasLink = (s, slug) => s.includes('href="/guides/' + slug + '/"');
const esc = t => t.replace(/&/g, '&amp;');
const guideUrl = slug => 'https://petplanwise.com/guides/' + slug + '/';
const parseLd = blk => JSON.parse(blk.replace(/^<script[^>]*>/, '').replace(/<\/script>$/, ''));

// ---------- 0. new guides exist; every blurb figure is in the guide itself ----------
for (const g of NEW) {
  if (!fs.existsSync(path.join(ROOT, guideFile(g.slug)))) { fail('missing new guide ' + g.slug); continue; }
  for (const m of g.blurb.match(/\$\d[\d,]*\d–\$\d[\d,]*\d/g) || []) {
    if (!read(guideFile(g.slug)).includes(m)) fail(g.slug + ': blurb figure ' + m + ' is not in the guide itself');
  }
}

// ---------- 1 + 2. hub cards + ItemList ----------
function hub(p, placement) {
  let added = 0;
  for (const [slug, after] of placement) {
    const g = BY[slug];
    const s = read(p);
    if (hasLink(s, slug)) continue;
    const hits = [...s.matchAll(new RegExp('<a class="card card-link" href="/guides/' + after + '/">.*?</a>(?=\\r?\\n)', 'g'))];
    if (hits.length !== 1) { fail(p + ': expected 1 single-line card for ' + after + ', found ' + hits.length); continue; }
    const i = hits[0].index + hits[0][0].length;
    const card = '<a class="card card-link" href="/guides/' + slug + '/"><h3>' + esc(g.card) + '</h3><p class="muted">' + esc(g.blurb) + '</p></a>';
    cache[p] = s.slice(0, i) + eolAt(s, i) + card + s.slice(i);
    added++;
  }
  // ItemList JSON-LD: textual insert after the same neighbour (or append), then renumber
  const s = read(p);
  const blocks = [...s.matchAll(/<script type="application\/ld\+json">\s*\{\s*"@context": "https:\/\/schema\.org",\s*"@type": "ItemList",[\s\S]*?<\/script>/g)];
  if (blocks.length !== 1) { fail(p + ': expected 1 ItemList JSON-LD block, found ' + blocks.length); return; }
  let blk = blocks[0][0];
  const before = parseLd(blk).itemListElement.length;
  let listed = 0;
  for (const [slug, after] of placement) {
    if (blk.includes('"url": "' + guideUrl(slug) + '"')) continue;
    let hits = [...blk.matchAll(new RegExp('"url": "' + guideUrl(after) + '"(\\r?\\n)    \\}', 'g'))];
    if (hits.length > 1) { fail(p + ': ' + after + ' listed ' + hits.length + 'x in ItemList'); continue; }
    if (!hits.length) hits = [...blk.matchAll(/"url": "[^"]*"(\r?\n)    \}(?=\r?\n  \])/g)]; // append after the last item
    if (hits.length !== 1) { fail(p + ': no ItemList insert point for ' + slug); continue; }
    const h = hits[0], at = h.index + h[0].length;
    const item = [',', '    {', '      "@type": "ListItem",', '      "position": 0,', '      "name": ' + JSON.stringify(BY[slug].card) + ',', '      "url": "' + guideUrl(slug) + '"', '    }'].join(h[1]);
    blk = blk.slice(0, at) + item + blk.slice(at);
    listed++;
  }
  let pos = 0;
  blk = blk.replace(/"position": \d+/g, () => '"position": ' + (++pos));
  const items = parseLd(blk).itemListElement;
  if (items.length !== before + listed || pos !== items.length || items.some((it, i) => it.position !== i + 1)) fail(p + ': ItemList count/positions wrong after edit');
  if (blk !== blocks[0][0]) cache[p] = s.slice(0, blocks[0].index) + blk + s.slice(blocks[0].index + blocks[0][0].length);
  log.push(p + ': +' + added + ' cards, +' + listed + ' ItemList entries (' + items.length + ' total)');
}
hub('guides/index.html', GUIDES_HUB);
hub('vet-costs/index.html', VET_HUB);

// vet-costs: its description counts the hub's service cards (17 before, 26 after)
{
  const p = 'vet-costs/index.html';
  const cards = count(read(p), '<a class="card card-link" href="/guides/');
  const oldTxt = 'Price list for 17 vet services.';
  const newTxt = 'Price list for ' + cards + ' vet services.';
  const n = count(read(p), oldTxt);
  if (n > 0) {
    if (cards !== 26) fail(p + ': expected 26 cards after integration, found ' + cards);
    cache[p] = read(p).split(oldTxt).join(newTxt);
    log.push(p + ': "' + oldTxt + '" -> "' + newTxt + '" (' + n + 'x)');
  } else if (!read(p).includes(newTxt)) fail(p + ': service-count sentence not found');
}

// ---------- 3a. pet-surgery-cost: species pointer directly under the lede ----------
{
  const p = guideFile('pet-surgery-cost');
  if (!read(p).includes('Looking for one species?')) {
    const s = read(p);
    const anchor = 'and emergency surgery always costs more than a planned one.</p>';
    if (count(s, anchor) !== 1) fail(p + ': expected exactly 1 lede anchor, found ' + count(s, anchor));
    else {
      const i = s.indexOf(anchor) + anchor.length;
      cache[p] = s.slice(0, i) + eolAt(s, i) + '    <p class="prose"><strong>Looking for one species?</strong> See <a href="/guides/dog-surgery-cost/">dog surgery cost by procedure</a> or <a href="/guides/cat-surgery-cost/">cat surgery cost by procedure</a> for the full price list for each.</p>' + s.slice(i);
      log.push(p + ': species pointer added under the lede');
    }
  }
}

// ---------- 3b. contextual links ----------
const pillStyle = 'display:inline-block;padding:8px 14px;border:1px solid #E8DFC7;border-radius:999px;background:#FBF7EC;color:#115E59;font-size:13.5px;font-weight:600;text-decoration:none;';
const pill = g => '        <a href="/guides/' + g.slug + '/" style="' + pillStyle + '">' + esc(g.pill) + '</a>';
const stats = { li: 0, pill: 0, module: 0, skipped: 0 };
for (const [target, sources] of Object.entries(LINK_FROM)) {
  const g = BY[target];
  for (const src of sources) {
    const p = guideFile(src);
    if (!fs.existsSync(path.join(ROOT, p))) { fail('link source missing: ' + src); continue; }
    const s = read(p);
    if (hasLink(s, target)) { stats.skipped++; continue; }
    // (a) the page's own "Related ..." <ul>: one more list item, same markup
    const m = /<h2[^>]*>Related[^<]*<\/h2>\s*<ul>([\s\S]*?)<\/ul>/.exec(s);
    if (m) {
      const ul = m[1];
      const lis = [...ul.matchAll(/(\r?\n[ \t]*)<li>/g)];
      const lastClose = ul.lastIndexOf('</li>');
      if (lis.length && lastClose !== -1 && count(ul, '<li>') === lis.length) {
        const sep = lis[lis.length - 1][1];
        const at = m.index + m[0].lastIndexOf(ul) + lastClose + '</li>'.length;
        cache[p] = s.slice(0, at) + sep + '<li><a href="/guides/' + target + '/">' + esc(g.li[0]) + '</a> — ' + esc(g.li[1]) + '</li>' + s.slice(at);
        stats.li++;
        continue;
      }
    }
    // (b) existing pill module (scripts/add-related-guides.js): one more pill
    const open = '<!-- related-guides -->', close = '<!-- /related-guides -->';
    if (count(s, open) === 1 && count(s, close) === 1) {
      const a = s.indexOf(open), z = s.indexOf(close);
      const mod = s.slice(a, z);
      const tail = /(\r?\n)      <\/div>\r?\n    <\/div><\/section>\r?\n$/.exec(mod);
      if (!tail || !mod.slice(0, tail.index).endsWith('</a>')) { fail(p + ': related-guides module has an unexpected shape'); continue; }
      const at = a + tail.index;
      cache[p] = s.slice(0, at) + tail[1] + pill(g) + s.slice(at);
      stats.pill++;
      continue;
    }
    if (count(s, open) !== 0) { fail(p + ': ' + count(s, open) + ' related-guides modules'); continue; }
    // (c) no list and no module: add the module, same markup and position as add-related-guides.js
    let anchor = '<section><div class="container sources">';
    if (count(s, anchor) !== 1) anchor = '</main>';
    if (count(s, anchor) !== 1) { fail(p + ': no unique insert point for a related-guides module'); continue; }
    const at = s.indexOf(anchor);
    const eol = eolAt(s, Math.max(0, s.lastIndexOf('\n', at - 1) - 1));
    const block = [
      '<!-- related-guides -->',
      '    <section><div class="container">',
      '      <h2 style="font-size:18px;margin:0 0 12px;">Related cost guides</h2>',
      '      <div style="display:flex;flex-wrap:wrap;gap:10px;">',
      pill(g),
      '      </div>',
      '    </div></section>',
      '<!-- /related-guides -->',
    ].join(eol) + eol;
    cache[p] = s.slice(0, at) + block + s.slice(at);
    stats.module++;
  }
}
log.push('contextual links: ' + stats.li + ' list items, ' + stats.pill + ' pills in existing modules, ' + stats.module + ' new modules, ' + stats.skipped + ' already linked');

// ---------- 4. homepage "Popular cost guides" ----------
{
  const p = 'index.html';
  const hpStyle = 'color:#0F766E;font-weight:600;text-decoration:none;font-size:15px;';
  const adds = [['dog-vet-visit-cost', 'How much is a vet visit for a dog?'], ['cat-surgery-cost', 'How much does cat surgery cost?']];
  let n = 0;
  for (const [slug, text] of adds) {
    const s = read(p);
    if (hasLink(s, slug)) continue;
    if (count(s, '<h2>Popular cost guides</h2>') !== 1) { fail(p + ': Popular cost guides block not found exactly once'); break; }
    const from = s.indexOf('<h2>Popular cost guides</h2>');
    const end = /(\r?\n)      <\/div>/.exec(s.slice(from));
    const at = end ? from + end.index : -1;
    if (at === -1 || !s.slice(from, at).endsWith('</a>') || !s.slice(from, at).includes('style="' + hpStyle + '"')) { fail(p + ': Popular cost guides block has an unexpected shape'); break; }
    cache[p] = s.slice(0, at) + end[1] + '        <a href="/guides/' + slug + '/" style="' + hpStyle + '">' + text + '</a>' + s.slice(at);
    n++;
  }
  log.push(p + ': +' + n + ' popular-guide links');
}

// ---------- 5. sitemap-guides.xml ----------
{
  const p = 'sitemap-guides.xml';
  let n = 0;
  for (const g of NEW) {
    const loc = '<loc>' + guideUrl(g.slug) + '</loc>';
    const s = read(p);
    if (s.includes(loc)) continue;
    if (count(s, '</urlset>') !== 1) { fail(p + ': expected 1 </urlset>'); break; }
    const eol = eolOf(s);
    const entry = ['<url>', '    ' + loc, '    <lastmod>' + TODAY + '</lastmod>', '    <changefreq>monthly</changefreq>', '    <priority>0.7</priority>', '  </url>'].join(eol) + eol;
    const at = s.indexOf('</urlset>');
    cache[p] = s.slice(0, at) + entry + s.slice(at);
    n++;
  }
  const s = read(p);
  if (count(s, '<url>') !== count(s, '</url>') || count(s, '<url>') !== count(s, '<loc>')) fail(p + ': unbalanced <url>/<loc>');
  log.push(p + ': +' + n + ' urls (' + count(s, '<loc>') + ' total)');
}

// ---------- verify: JSON-LD parses, line-ending mix unchanged, 4+ inbound links each ----------
const kinds = t => { const c = count(t, '\r\n'); return (c ? 'CRLF ' : '') + (count(t, '\n') - c ? 'LF' : ''); };
for (const p of Object.keys(cache)) {
  if (cache[p] === original[p]) continue;
  if (p.endsWith('.html')) {
    for (const m of cache[p].matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      try { JSON.parse(m[1]); } catch (e) { fail(p + ': JSON-LD no longer parses: ' + e.message); }
    }
  }
  if (kinds(cache[p]) !== kinds(original[p])) fail(p + ': line-ending mix changed (' + kinds(original[p]) + ' -> ' + kinds(cache[p]) + ')');
  if (cache[p].length < original[p].length) fail(p + ': file shrank');
}
for (const g of NEW) {
  let n = 0;
  for (const d of fs.readdirSync(path.join(ROOT, 'guides'))) {
    const p = guideFile(d);
    if (d === g.slug || !fs.existsSync(path.join(ROOT, p))) continue;
    if (hasLink(p in cache ? cache[p] : fs.readFileSync(path.join(ROOT, p), 'utf8'), g.slug)) n++;
  }
  log.push('  guide pages linking to ' + g.slug + ': ' + n);
  if (n < 4) fail(g.slug + ': only ' + n + ' inbound guide links (need 4+)');
}

// ---------- write ----------
const changed = Object.keys(cache).filter(p => cache[p] !== original[p]).sort();
log.forEach(l => console.log(l));
if (errors.length) {
  console.error('\nABORTED, nothing written. ' + errors.length + ' assertion(s) failed:');
  errors.forEach(e => console.error('  - ' + e));
  process.exit(1);
}
if (!DRY) changed.forEach(p => fs.writeFileSync(path.join(ROOT, p), cache[p]));
console.log('\n' + (DRY ? '[dry run] would change ' : 'changed ') + changed.length + ' files:');
changed.forEach(p => console.log('  ' + p));
