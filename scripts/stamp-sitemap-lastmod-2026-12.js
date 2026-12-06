#!/usr/bin/env node
/**
 * stamp-sitemap-lastmod-2026-12.js  (one-shot, idempotent)
 *
 * Sets <lastmod> to DATE for every sitemap URL whose page differs from HEAD
 * (modified or untracked, per `git status --porcelain`), then bumps the
 * matching child <lastmod> in the sitemap index. Read-only git usage.
 *
 * Usage: node scripts/stamp-sitemap-lastmod-2026-12.js [--dry]
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const DRY = process.argv.includes('--dry');
const DATE = process.env.STAMP_DATE || '2026-12-02';
const CHILDREN = ['sitemap-guides.xml', 'sitemap-breeds.xml', 'sitemap-calculators.xml', 'sitemap-core.xml', 'sitemap-states.xml'];

const status = execSync('git status --porcelain --untracked-files=all', { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 });
const urls = new Set();
for (const line of status.split('\n')) {
  if (!line.trim()) continue;
  const file = line.slice(3).replace(/^"|"$/g, '').split(' -> ').pop();
  if (file === 'index.html') urls.add('https://petplanwise.com/');
  else if (file.endsWith('/index.html')) urls.add('https://petplanwise.com/' + file.slice(0, -'index.html'.length));
}

const count = (s, n) => s.split(n).length - 1;
const matched = new Set();
const changedChildren = [];
const errors = [];
const out = {};
for (const child of CHILDREN) {
  const src = fs.readFileSync(path.join(ROOT, child), 'utf8');
  let n = 0;
  const next = src.replace(/(<loc>([^<]+)<\/loc>\s*<lastmod>)([^<]*)(<\/lastmod>)/g, (all, pre, loc, old, post) => {
    if (!urls.has(loc)) return all;
    matched.add(loc);
    if (old === DATE) return all;
    n++;
    return pre + DATE + post;
  });
  if (count(next, '<loc>') !== count(src, '<loc>') || count(next, '<url>') !== count(next, '</url>') || next.length !== src.length) errors.push(child + ': structure changed');
  // a child counts as changed if this run stamped it or it already differs from HEAD
  const dirty = n > 0 || new RegExp('^.. ' + child + '$', 'm').test(status.replace(/\r/g, ''));
  if (dirty) changedChildren.push(child);
  out[child] = next;
  console.log(child + ': ' + n + ' lastmod stamped');
}

const idxSrc = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
let idx = idxSrc;
for (const child of changedChildren) {
  const re = new RegExp('(<loc>https://petplanwise\.com/' + child.replace('.', '\.') + '</loc><lastmod>)[^<]*(</lastmod>)', 'g');
  if ((idx.match(re) || []).length !== 1) { errors.push('sitemap.xml: expected 1 entry for ' + child); continue; }
  idx = idx.replace(re, '$1' + DATE + '$2');
}
if (idx.length !== idxSrc.length) errors.push('sitemap.xml: structure changed');
console.log('sitemap.xml: index lastmod set for ' + (changedChildren.join(', ') || 'nothing'));

const unmapped = [...urls].filter(u => !matched.has(u)).sort();
console.log(urls.size + ' changed pages, ' + matched.size + ' in a sitemap, ' + unmapped.length + ' not listed in any of the 4 sitemaps:');
unmapped.forEach(u => console.log('  ' + u));

if (errors.length) { console.error('ABORTED, nothing written:\n  - ' + errors.join('\n  - ')); process.exit(1); }
if (!DRY) {
  for (const child of CHILDREN) if (out[child] !== fs.readFileSync(path.join(ROOT, child), 'utf8')) fs.writeFileSync(path.join(ROOT, child), out[child]);
  if (idx !== idxSrc) fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), idx);
}
console.log(DRY ? '[dry run] nothing written' : 'done');
