#!/usr/bin/env node
/* One-shot (TR3, 2026-12): rewrite the reviewer block so every claim in it is
   true of the page. Old who-meta named sources the page may not use; old meta
   claimed "methodology audited quarterly", which is not a recorded process.
   New who-meta points at the page's Sources list (only where one exists), the
   open cost tables (/data/) and /editorial-standards/. New meta keeps each
   page's month(s) and links /changelog/.
   Also patches the generators that emit the block, so a re-run does not
   bring the old text back.
   Usage: node scripts/rewrite-reviewer-block-2026-12.js [--dry] */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const DRY = process.argv.includes("--dry");
const SKIP = new Set(["docs", "audit", "scripts", ".claude", "_research", "node_modules", ".git"]);

const STYLE = 'style="font-size:12px;color:var(--muted, #6B7280);font-weight:400;margin-top:2px;"';
const CHECK = '<a href="/editorial-standards/">How we check them</a>. No individual veterinarian endorsement.';
const WITH_SOURCES = 'Prices come from the sources listed on this page and our <a href="/data/">open cost tables</a>. ' + CHECK;
const NO_SOURCES = 'Prices come from our <a href="/data/">open cost tables</a> and the sources listed there. ' + CHECK;
const SUPPLEMENTS = 'Evidence summarized from published systematic reviews and trials. ' + WITH_SOURCES + ' Not veterinary advice: ask your vet before starting any supplement.';

const WHO_RE = /<div class="who-meta" style="[^"]*">([^\n]*?)<\/div>/g;
const META_RE = /(<div class="meta">Cost data reviewed (?:January|February|March|April|May|June|July|August|September|October|November|December) 20\d\d(?: · page updated [A-Z][a-z]+ 20\d\d)?) · methodology audited quarterly<\/div>/g;
const META_NEW = ' · <a href="/changelog/">what changed</a></div>';

function rewrite(src, hasSources, where) {
  let who = 0, meta = 0;
  let out = src.replace(WHO_RE, (m, inner) => {
    who++;
    const text = /^Evidence summarized from published systematic reviews/.test(inner) ? SUPPLEMENTS
      : hasSources ? WITH_SOURCES : NO_SOURCES;
    return `<div class="who-meta" ${STYLE}>${text}</div>`;
  });
  out = out.replace(META_RE, (m, kept) => { meta++; return kept + META_NEW; });
  if (who !== 1 || meta !== 1) throw new Error(`${where}: expected 1 who-meta and 1 meta, got ${who} and ${meta}`);
  if (/audited quarterly|cross-referenced with published/.test(out)) throw new Error(`${where}: old text left`);
  return out;
}

// 1. Pages
const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else if (e.name.endsWith(".html")) files.push(p);
  }
})(ROOT);

const tally = { pages: 0, noSources: [], supplements: 0, byDir: {} };
const writes = [];
for (const f of files) {
  const html = fs.readFileSync(f, "utf8");
  const n = (html.match(/<div class="reviewer-block">/g) || []).length;
  if (!n) continue;
  const rel = path.relative(ROOT, f).replace(/\\/g, "/");
  const hasSources = /<h2[^>]*>[^<]*sources|class="container sources"/i.test(html);
  if (!hasSources) tally.noSources.push(rel);
  if (/Evidence summarized from published systematic reviews/.test(html)) tally.supplements++;
  const top = rel.split("/")[0];
  const dir = ["breeds", "guides", "states"].includes(top) && rel !== "guides/index.html" ? top : "top-level";
  tally.byDir[dir] = (tally.byDir[dir] || 0) + 1;
  tally.pages++;
  writes.push([f, rewrite(html, hasSources, rel)]);
}

const expect = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`); };
expect(tally.pages, 177, "pages with a reviewer block");
expect(Object.fromEntries(Object.entries(tally.byDir).sort()), { breeds: 71, guides: 75, states: 25, "top-level": 6 }, "pages by section (top-level = guides hub + 5 calculators)");
expect(tally.noSources.sort(), ["guides/hidden-pet-costs/index.html", "guides/index.html", "guides/pet-er-vs-wait-decision-guide/index.html"], "pages without a Sources list");
expect(tally.supplements, 1, "supplements page");

// 2. Generators that emit the block. Same rewrite; every page they build has a Sources list.
const GENERATORS = ["add-condition-guides.js", "add-five-more-breeds.js", "add-twelve-breeds.js",
  "add-supplements-guide.js", "gen-money-guides-2026-12.js", "gen-vet-costs-by-state.js"];
for (const g of GENERATORS) {
  const f = path.join(ROOT, "scripts", g);
  writes.push([f, rewrite(fs.readFileSync(f, "utf8"), true, "scripts/" + g)]);
}

if (!DRY) for (const [f, s] of writes) fs.writeFileSync(f, s, "utf8");
console.log(`${DRY ? "[dry] would rewrite" : "rewrote"} ${tally.pages} pages ${JSON.stringify(tally.byDir)} and ${GENERATORS.length} generators`);
console.log("no Sources list (open-tables wording):", tally.noSources.join(", "));
