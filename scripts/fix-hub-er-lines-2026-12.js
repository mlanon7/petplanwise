#!/usr/bin/env node
/* State hubs: rescale the two state-adjusted lines to the 2026-12 multipliers.
   ER exam = procedures.csv emergency_exam typical..high x state multiplier.
   Foreign object = the hubs' existing $1,500-$3,500 band x state multiplier, rounded to $10.
   Idempotent. Usage: node scripts/fix-hub-er-lines-2026-12.js */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const ROOT = path.resolve(__dirname, "..");
const csv = f => fs.readFileSync(path.join(ROOT, "assets/data/csv", f), "utf8").trim().split(/\r?\n/).slice(1).map(l => l.split(","));
const MULT = Object.fromEntries(csv("state-multipliers.csv").map(r => [r[0], +r[1]]));
const er = csv("procedures.csv").find(r => r[0] === "emergency_exam");
const ABBR = { arizona: "AZ", california: "CA", colorado: "CO", florida: "FL", georgia: "GA", illinois: "IL", indiana: "IN", maryland: "MD", massachusetts: "MA", michigan: "MI", minnesota: "MN", missouri: "MO", nevada: "NV", "new-jersey": "NJ", "new-york": "NY", "north-carolina": "NC", ohio: "OH", oklahoma: "OK", oregon: "OR", pennsylvania: "PA", tennessee: "TN", texas: "TX", virginia: "VA", washington: "WA", wisconsin: "WI" };
const usd = n => "$" + Math.round(n).toLocaleString("en-US");
let n = 0;
for (const dir of fs.readdirSync(path.join(ROOT, "states"))) {
  const m = dir.match(/^(.+)-pet-cost$/); if (!m) continue;
  const k = MULT[ABBR[m[1]]]; assert(k > 0.5 && k < 1.5, "multiplier for " + dir);
  const f = path.join(ROOT, "states", dir, "index.html");
  let s = fs.readFileSync(f, "utf8"); const before = s;
  s = s.replace(/After-hours ER exam: \$[\d,]+–\$[\d,]+/g, `After-hours ER exam: ${usd(+er[3] * k)}–${usd(+er[4] * k)}`);
  s = s.replace(/Foreign object surgery: \$[\d,]+–\$[\d,]+/g, `Foreign object surgery: ${usd(Math.round(1500 * k / 10) * 10)}–${usd(Math.round(3500 * k / 10) * 10)}`);
  if (s !== before) { fs.writeFileSync(f, s); n++; }
}
console.log("hubs updated:", n);
