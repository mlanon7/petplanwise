#!/usr/bin/env node
/* One-shot follow-up to rewrite-reviewer-block-2026-12.js (TR3, 2026-12).
   Breed, state and calculator pages list sources that are not where their
   prices come from (AKC, BLS CPI, AVMA...), so "the sources listed on this
   page" is false there. Switch them, and the breed generators, to the
   open-tables wording. Usage: node scripts/reviewer-block-open-tables-2026-12.js [--dry] */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const DRY = process.argv.includes("--dry");

const OLD = 'Prices come from the sources listed on this page and our <a href="/data/">open cost tables</a>. ';
const NEW = 'Prices come from our <a href="/data/">open cost tables</a> and the sources listed there. ';
const CALCS = ["dog-cost-calculator", "cat-cost-calculator", "vet-bill-calculator", "emergency-vet-cost-calculator", "pet-insurance-vs-savings"];

const targets = [];
for (const sec of ["breeds", "states"])
  for (const d of fs.readdirSync(path.join(ROOT, sec), { withFileTypes: true }))
    if (d.isDirectory() && fs.existsSync(path.join(ROOT, sec, d.name, "index.html"))) {
      const f = path.join(ROOT, sec, d.name, "index.html");
      if (fs.readFileSync(f, "utf8").includes('<div class="reviewer-block">')) targets.push([sec, f]);
    }
for (const c of CALCS) targets.push(["calculators", path.join(ROOT, c, "index.html")]);
for (const g of ["add-five-more-breeds.js", "add-twelve-breeds.js"]) targets.push(["generators", path.join(ROOT, "scripts", g)]);

const count = {}, writes = [];
for (const [sec, f] of targets) {
  const s = fs.readFileSync(f, "utf8");
  const n = s.split(OLD).length - 1;
  if (n !== 1) throw new Error(`${path.relative(ROOT, f)}: expected 1 match, got ${n}`);
  writes.push([f, s.replace(OLD, () => NEW)]); // same-length-line swap; untouched bytes (CRLF) stay
  count[sec] = (count[sec] || 0) + 1;
}
const want = { breeds: 71, states: 25, calculators: 5, generators: 2 };
for (const k in want) if (count[k] !== want[k]) throw new Error(`${k}: expected ${want[k]}, got ${count[k]}`);

if (!DRY) for (const [f, s] of writes) fs.writeFileSync(f, s, "utf8");
console.log(`${DRY ? "[dry] would switch" : "switched"} ${JSON.stringify(count)}`);
