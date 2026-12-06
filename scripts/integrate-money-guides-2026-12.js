#!/usr/bin/env node
/**
 * integrate-money-guides-2026-12.js  (one-shot, idempotent, assertion-based)
 * Copy of integrate-new-guides-2026-12.js configured for the two guides built
 * by gen-money-guides-2026-12.js: guides hub cards + ItemList, contextual links
 * from related guides, two homepage links, sitemap-guides.xml entries.
 * Usage: node scripts/integrate-money-guides-2026-12.js [--dry]
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const DRY = process.argv.includes('--dry');
const TODAY = '2026-12-06';

const NEW = [
  { slug: 'is-pet-insurance-worth-it', card: 'Is pet insurance worth it?', pill: 'Is pet insurance worth it?',
    blurb: 'What pet insurance costs by age, the break-even math, and when saving instead makes more sense.',
    li: ['Is pet insurance worth it?', 'premiums by age, the break-even math, and what policies exclude.'] },
  { slug: 'cant-afford-vet-bill', card: "Can't afford a vet bill", pill: "Can't afford a vet bill? Ways to pay",
    blurb: 'What to ask the vet, payment plans and financing terms, and charities that help pay vet bills.',
    li: ["Can't afford a vet bill?", 'payment plans, financing terms and charities that help.'] },
];
const BY = Object.fromEntries(NEW.map(g => [g.slug, g]));

// target -> pages that should link to it
const LINK_FROM = {
  'is-pet-insurance-worth-it': ['pet-insurance-vs-carecredit', 'pet-insurance-vs-savings', 'lemonade-vs-embrace-pet-insurance', 'emergency-vet-visit-cost', 'vet-visit-cost-without-insurance', 'average-cost-of-owning-a-dog', 'average-cost-of-owning-a-cat', 'puppy-first-year-cost', 'kitten-first-year-cost', 'senior-dog-cost', 'dog-vs-cat-lifetime-cost', 'why-are-vet-bills-so-expensive-in-2026'],
  'cant-afford-vet-bill': ['affordable-vet-near-me', 'pet-insurance-vs-carecredit', 'emergency-vet-visit-cost', 'vet-visit-cost-without-insurance', 'why-are-vet-bills-so-expensive-in-2026', 'pet-er-vs-wait-decision-guide', 'pet-surgery-cost', 'dog-surgery-cost', 'cat-surgery-cost', 'hidden-pet-costs'],
};

// hub placement: [new slug, existing card it goes after]
const GUIDES_HUB = [
  ['is-pet-insurance-worth-it', 'pet-insurance-vs-carecredit'],
  ['cant-afford-vet-bill', 'affordable-vet-near-me'],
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
  const hpStyle = 'color:var(--primary-700);font-weight:600;text-decoration:none;font-size:15px;';
  const adds = [['is-pet-insurance-worth-it', 'Is pet insurance worth it?'], ['cant-afford-vet-bill', "Can't afford a vet bill?"]];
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
