#!/usr/bin/env node
/* State hubs: the emergency lines are procedures.csv low..high x state multiplier (the full range, as the guides show it).
   ER exam = emergency_exam (to $1); foreign object = foreign_object and bloat = bloat_gdv (to $10).
   2026-12-08: foreign object and bloat moved off hand-set bands ($1,500-$3,500 and a flat $5,000-$11,000) onto the CSV;
   all three lines now start at the CSV low (they started at the typical price, which read as a range floor).
   Idempotent. Usage: node scripts/fix-hub-er-lines-2026-12.js */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const ROOT = path.resolve(__dirname, "..");
const csv = f => fs.readFileSync(path.join(ROOT, "assets/data/csv", f), "utf8").trim().split(/\r?\n/).slice(1).map(l => l.split(","));
const MULT = Object.fromEntries(csv("state-multipliers.csv").map(r => [r[0], +r[1]]));
const P = k => { const r = csv("procedures.csv").find(r => r[0] === k); assert(r, k); return r; };
const er = P("emergency_exam"), fo = P("foreign_object"), gdv = P("bloat_gdv");
const r10 = n => usd(Math.round(n / 10) * 10);
const ABBR = { arizona: "AZ", california: "CA", colorado: "CO", florida: "FL", georgia: "GA", illinois: "IL", indiana: "IN", maryland: "MD", massachusetts: "MA", michigan: "MI", minnesota: "MN", missouri: "MO", nevada: "NV", "new-jersey": "NJ", "new-york": "NY", "north-carolina": "NC", ohio: "OH", oklahoma: "OK", oregon: "OR", pennsylvania: "PA", tennessee: "TN", texas: "TX", virginia: "VA", washington: "WA", wisconsin: "WI" };
const usd = n => "$" + Math.round(n).toLocaleString("en-US");
let n = 0;
for (const dir of fs.readdirSync(path.join(ROOT, "states"))) {
  const m = dir.match(/^(.+)-pet-cost$/); if (!m) continue;
  const k = MULT[ABBR[m[1]]]; assert(k > 0.5 && k < 1.5, "multiplier for " + dir);
  const f = path.join(ROOT, "states", dir, "index.html");
  let s = fs.readFileSync(f, "utf8"); const before = s;
  s = s.replace(/After-hours ER exam: \$[\d,]+–\$[\d,]+/g, `After-hours ER exam: ${usd(+er[2] * k)}–${usd(+er[4] * k)}`);
  s = s.replace(/Foreign object surgery: \$[\d,]+–\$[\d,]+/g, `Foreign object surgery: ${r10(+fo[2] * k)}–${r10(+fo[4] * k)}`);
  s = s.replace(/Bloat \/ GDV surgery: \$[\d,]+–\$[\d,]+/g, `Bloat / GDV surgery: ${r10(+gdv[2] * k)}–${r10(+gdv[4] * k)}`);
  if (s !== before) { fs.writeFileSync(f, s); n++; }
}
console.log("hubs updated:", n);
