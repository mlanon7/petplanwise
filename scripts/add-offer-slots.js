#!/usr/bin/env node
/* Tag every .affiliate CTA block with data-offer-slot so layout.js can
   swap in a partner from assets/data/csv/offers.csv without touching pages.
     insurance        -> block whose heading is about insurance
     insurance-result -> the block on /pet-insurance-vs-savings/ itself (gated on the tool's verdict)
     retail           -> starter-supplies blocks
   Blocks about something else stay unslotted (pure editorial).
   Also removes the "Sample comparison links coming soon." placeholder and
   fixes "Siberian Huskys".
   Usage: node scripts/add-offer-slots.js [--dry] */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const DRY = process.argv.includes("--dry");

function walk(d, out) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if ([".git", "node_modules", ".claude", "scripts", "docs", "audit"].includes(e.name)) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, out); else if (e.name.endsWith(".html")) out.push(p);
  }
  return out;
}

const counts = { insurance: 0, "insurance-result": 0, retail: 0, editorial: 0 };
const writes = [];
let placeholder = 0, husky = 0;
for (const f of walk(ROOT, [])) {
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes('<div class="affiliate">')) continue;
  const rel = path.relative(ROOT, f).replace(/\\/g, "/");
  s = s.replace(/<div class="affiliate">([\s\S]*?<a class="btn" href="([^"]*)")/g, (m, body, href) => {
    const h3 = (body.match(/<h3>([^<]*)<\/h3>/) || [])[1] || "";
    let slot = null;
    if (/lemonade-vs-embrace/.test(rel)) slot = null; // insurer-vs-insurer page never carries a paid link (Lemonade terms bar recommending an insurer)
    else if (rel === "pet-insurance-vs-savings/index.html") slot = "insurance-result";
    else if (/supplies/i.test(h3)) slot = "retail";
    else if (/insurance|carecredit|lemonade/i.test(h3)) slot = "insurance"; // heading must be about insurance, or a partner link would sit under an unrelated heading
    counts[slot || "editorial"]++;
    return slot ? '<div class="affiliate" data-offer-slot="' + slot + '">' + body : m;
  });
  const before = s;
  s = s.replace(" Sample comparison links coming soon.", "");
  if (s !== before) placeholder++;
  if (s.includes("Siberian Huskys")) { s = s.split("Siberian Huskys").join("Siberian Huskies"); husky++; }
  writes.push([f, s]);
}
console.log(counts, "placeholder:", placeholder, "husky:", husky, "files:", writes.length);
const total = Object.values(counts).reduce((a, b) => a + b, 0);
if (counts["insurance-result"] !== 1 || counts.retail < 2 || placeholder !== 1 || total < 110) {
  console.error("ABORT: unexpected counts"); process.exit(1);
}
if (!DRY) for (const [f, s] of writes) fs.writeFileSync(f, s);
console.log(DRY ? "dry run, nothing written" : "written");
