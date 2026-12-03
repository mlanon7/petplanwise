#!/usr/bin/env node
/**
 * add-calculator-cta-to-guides.js  (one-shot, idempotent, assertion-based)
 *
 * Routes guide readers into the calculators. Most guides already mount a live
 * calculator widget (<div data-calculator="...">) directly under the lede, so
 * those are skipped. This inserts ONE compact "Estimate your own cost" block on
 * the guides that have no calculator in their first half.
 *
 * - Marker: data-calc-cta (re-running is a no-op on pages that carry it).
 * - No CSS/JS asset change: reuses .card, .btn, .btn-primary, .btn-ghost, .note
 *   from site.css (all theme-variable driven, so light + dark both render).
 * - Every page needs an exact, single insertion anchor; JSON-LD must be
 *   byte-identical before/after; any failed assertion aborts with NO writes.
 * - Line endings: some guides are mixed (CRLF body, LF cost-chart). The block uses
 *   the ending found at the insertion point, and nothing else in the file changes.
 *
 * Usage (from project root):
 *   node scripts/add-calculator-cta-to-guides.js --dry
 *   node scripts/add-calculator-cta-to-guides.js
 */
const fs = require('fs');
const path = require('path');

const DRY = process.argv.includes('--dry');
const ROOT = path.join(__dirname, '..');
const GUIDES = path.join(ROOT, 'guides');
const MARK = 'data-calc-cta';

const CALC = {
  vet:  { href: '/vet-bill-calculator/',           label: 'Open the vet bill calculator' },
  dog:  { href: '/dog-cost-calculator/',           label: 'Dog cost calculator' },
  cat:  { href: '/cat-cost-calculator/',           label: 'Cat cost calculator' },
  er:   { href: '/emergency-vet-cost-calculator/', label: 'emergency vet cost calculator' },
  sim:  { href: '/pet-cost-simulator/',            label: 'pet cost simulator' }
};

const VET_SENTENCE = 'Add the line items from your vet\u2019s estimate and see a low, typical, and high range adjusted for your state.';
const YEAR_DOG = 'Planning the whole year? Try the <a href="/dog-cost-calculator/">dog cost calculator</a>.';
const YEAR_CAT = 'Planning the whole year? Try the <a href="/cat-cost-calculator/">cat cost calculator</a>.';
const YEAR_ANY = 'Planning the whole year? Try the <a href="/dog-cost-calculator/">dog</a> or <a href="/cat-cost-calculator/">cat cost calculator</a>.';

// anchor kinds:
//   'chart' -> immediately after the cost-chart that follows the first price table
//   'lede'  -> immediately after the lede paragraph (page has no price table)
//   {after: '<exact string>'} -> immediately after that exact string
const TARGETS = {
  'dog-spay-cost':            { type: 'vet-bill', anchor: 'chart', primary: ['vet'], sentence: VET_SENTENCE, secondary: YEAR_DOG },
  'dog-dental-cleaning-cost': { type: 'vet-bill', anchor: 'chart', primary: ['vet'], sentence: VET_SENTENCE, secondary: YEAR_DOG },
  'cat-neuter-cost':          { type: 'vet-bill', anchor: 'chart', primary: ['vet'], sentence: VET_SENTENCE, secondary: YEAR_CAT },
  'cat-dental-cleaning-cost': { type: 'vet-bill', anchor: 'chart', primary: ['vet'], sentence: VET_SENTENCE, secondary: YEAR_CAT },
  'vet-costs-by-state': {
    type: 'vet-bill',
    anchor: { after: '<a href="/cat-cost-calculator/">cat cost calculator</a>.</p>' },
    primary: ['vet'],
    sentence: 'Pick your state and the procedures your vet has mentioned to see a low, typical, and high range for the visit.',
    secondary: 'Pricing an urgent visit? Use the <a href="' + CALC.er.href + '">' + CALC.er.label + '</a>.'
  },
  'why-are-vet-bills-so-expensive-in-2026': {
    type: 'vet-bill', anchor: 'lede', primary: ['vet'],
    sentence: 'Add the procedures your vet has mentioned and see a low, typical, and high range adjusted for your state.',
    secondary: YEAR_ANY
  },
  'hidden-pet-costs': {
    type: 'ownership', anchor: 'lede', primary: ['dog', 'cat'],
    sentence: 'Pick size, age, state, and lifestyle to see monthly, annual, first-year, and lifetime ranges for your pet.',
    secondary: 'Want the spread between ordinary and expensive years? Try the <a href="' + CALC.sim.href + '">' + CALC.sim.label + '</a>.'
  }
};

// Pages deliberately left alone even though no calculator widget sits in their first half.
const MANUAL_SKIP = {
  'pet-er-vs-wait-decision-guide': 'emergency calculator is embedded under its own H2 two sections after the cost table; a CTA above the triage lists would sit ahead of safety content',
  'pet-insurance-vs-savings': 'already has a "Want to run numbers?" calculator prompt directly under the lede plus a "Run the math" button block'
};

function fail(msg) { throw new Error(msg); }

function buildBlock(cfg, eol) {
  const btns = cfg.primary.map(function (k, i) {
    return '<a class="btn ' + (i === 0 ? 'btn-primary' : 'btn-ghost') + '" href="' + CALC[k].href + '">' + CALC[k].label + '</a>';
  }).join(' ');
  return [
    '<!-- calc-cta -->',
    '    <div class="card" ' + MARK + '="' + cfg.type + '" style="max-width:var(--readw);margin:20px 0;">',
    '      <h2 style="font-size:18px;margin:0 0 6px;">Estimate your own cost</h2>',
    '      <p style="margin:0 0 12px;">' + cfg.sentence + ' Free, no sign-up. Results are planning ranges, not a vet quote.</p>',
    '      <p style="margin:0;">' + btns + '</p>',
    '      <p class="note" style="margin:10px 0 0;">' + cfg.secondary + '</p>',
    '    </div>',
    '<!-- /calc-cta -->'
  ].join(eol);
}

function count(hay, needle) { return hay.split(needle).length - 1; }
function jsonLd(html) { return (html.match(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g) || []).join('\u0000'); }

function insertionIndex(html, anchor, slug) {
  if (anchor === 'chart') {
    const end = '<!-- /cost-chart -->';
    const t = html.indexOf('</table>');
    if (t === -1) fail(slug + ': no </table>');
    const open = html.indexOf('<!-- cost-chart -->', t);
    if (open === -1) fail(slug + ': no cost-chart after first table');
    if (html.slice(t + '</table>'.length, open).trim() !== '') fail(slug + ': cost-chart does not directly follow the first table');
    if (count(html, end) !== 1) fail(slug + ': expected exactly one cost-chart end marker');
    return html.indexOf(end) + end.length;
  }
  if (anchor === 'lede') {
    if (html.indexOf('<table') !== -1 && html.indexOf('<table') < html.indexOf('</main>')) fail(slug + ': lede anchor used on a page that has a table');
    const m = html.match(/<p class="lede prose">[\s\S]*?<\/p>/g);
    if (!m || m.length !== 1) fail(slug + ': expected exactly one lede paragraph');
    return html.indexOf(m[0]) + m[0].length;
  }
  if (anchor && anchor.after) {
    if (count(html, anchor.after) !== 1) fail(slug + ': anchor string must occur exactly once, found ' + count(html, anchor.after));
    return html.indexOf(anchor.after) + anchor.after.length;
  }
  fail(slug + ': unknown anchor');
}

function run() {
  const dirs = fs.readdirSync(GUIDES).filter(function (d) {
    return fs.existsSync(path.join(GUIDES, d, 'index.html'));
  }).sort();

  Object.keys(TARGETS).concat(Object.keys(MANUAL_SKIP)).forEach(function (s) {
    if (dirs.indexOf(s) === -1) fail('configured guide not found: ' + s);
  });
  Object.keys(CALC).forEach(function (k) {
    if (!fs.existsSync(path.join(ROOT, CALC[k].href, 'index.html'))) fail('link target missing: ' + CALC[k].href);
  });

  const writes = [];
  const report = [];

  dirs.forEach(function (slug) {
    const file = path.join(GUIDES, slug, 'index.html');
    const html = fs.readFileSync(file, 'utf8');
    const ms = html.indexOf('<main'), me = html.lastIndexOf('</main>');
    if (ms === -1 || me === -1 || me < ms) fail(slug + ': no <main>…</main>');

    if (html.indexOf(MARK) !== -1) { report.push(['skip', slug, 'already has ' + MARK]); return; }

    if (MANUAL_SKIP[slug]) { report.push(['skip', slug, MANUAL_SKIP[slug]]); return; }

    const main = html.slice(ms, me);
    const w = main.match(/<div data-calculator="([^"]+)"/);
    const wPct = w ? Math.round(100 * w.index / main.length) : -1;

    if (!TARGETS[slug]) {
      if (!w || wPct >= 50) fail(slug + ': no calculator widget in first half and no CTA config — add it to TARGETS or MANUAL_SKIP');
      report.push(['skip', slug, 'live "' + w[1] + '" calculator widget already embedded at ' + wPct + '% of main']);
      return;
    }
    if (w && wPct < 50) fail(slug + ': configured for a CTA but already embeds a calculator widget in its first half');

    const cfg = TARGETS[slug];
    const idx = insertionIndex(html, cfg.anchor, slug);
    const nl = html.indexOf('\n', idx);
    if (nl === -1 || html.slice(idx, nl).trim() !== '') fail(slug + ': anchor is not at the end of a line');
    const eol = html[nl - 1] === '\r' ? '\r\n' : '\n';
    if (idx <= ms || idx >= me) fail(slug + ': insertion point is outside <main>');
    const block = buildBlock(cfg, eol);
    const out = html.slice(0, idx) + eol + block + html.slice(idx);

    // assertions on the result
    if (count(out, MARK + '=') !== 1) fail(slug + ': marker count != 1 after insert');
    if (jsonLd(out) !== jsonLd(html)) fail(slug + ': JSON-LD changed');
    if (out.length !== html.length + block.length + eol.length) fail(slug + ': unexpected length delta');
    if (count(block, '<div') !== count(block, '</div>') || count(block, '<p') !== count(block, '</p>') || count(block, '<a ') !== count(block, '</a>')) fail(slug + ': unbalanced block markup');
    if (out.slice(0, idx) !== html.slice(0, idx) || out.slice(idx + eol.length + block.length) !== html.slice(idx)) fail(slug + ': content outside the block changed');
    if (/dive into|comprehensive|ultimate guide|leverage|in today's|robust|navigate the|important to note/i.test(block)) fail(slug + ': banned phrase in block');
    if (/\$\d/.test(block)) fail(slug + ': block must not carry a dollar figure');

    const pct = Math.round(100 * (idx - ms) / (me - ms));
    writes.push({ file: file, out: out });
    report.push(['add', slug, cfg.type + ' CTA after ' + (typeof cfg.anchor === 'string' ? cfg.anchor : 'table note') + ' at ' + pct + '% of main (' + (eol === '\r\n' ? 'CRLF' : 'LF') + ')']);
  });

  if (!DRY) writes.forEach(function (w) { fs.writeFileSync(w.file, w.out); });

  report.forEach(function (r) { console.log((r[0] === 'add' ? (DRY ? '  WOULD ADD ' : '  ADDED     ') : '  skip      ') + r[1].padEnd(42) + r[2]); });
  const added = report.filter(function (r) { return r[0] === 'add'; }).length;
  console.log('\n' + (DRY ? '[dry run] would add' : 'Added') + ' calculator CTA to ' + added + ' guide(s); skipped ' + (report.length - added) + ' of ' + report.length + '.');
}

try { run(); } catch (e) { console.error('ABORT (no files written): ' + e.message); process.exit(1); }
