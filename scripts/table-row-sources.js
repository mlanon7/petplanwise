/* Shared by check-table-rows.js and mark-estimate-rows-2026-12.js.
   Classifies every guide cost-table row with three dollar cells (low / typical / high):
     csv     - equals a CSV row (or x12, or its low-high pair)
     sum2    - equals the sum of two CSV rows (exam + vaccines, for example)
     note    - every figure is quoted in one CSV source_note
     derived - an engine output the sync scripts write (headline, life-stage, size rows)
     starred - label ends in "*": sourced by the table's own footnote
     marked  - already labelled as our estimate
     estimate- none of the above */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const csvDir = path.join(ROOT, "assets/data/csv");
const parse = t => { const L = t.trim().split(/\r?\n/); const h = L[0].split(","); return L.slice(1).map(l => { const v = l.match(/("[^"]*"|[^,]*)(,|$)/g).map(x => x.replace(/,$/, "").replace(/^"|"$/g, "")); return Object.fromEntries(h.map((k, i) => [k, v[i]])); }); };
const tri = new Set(), pair = new Set(), notes = [], T = [];
for (const f of fs.readdirSync(csvDir).filter(f => f.endsWith(".csv"))) {
  for (const r of parse(fs.readFileSync(path.join(csvDir, f), "utf8"))) {
    if (r.low && r.high) {
      const lo = +r.low, ty = +r.typical, hi = +r.high;
      for (const k of [1, 12]) { tri.add([lo * k, ty * k, hi * k].join("|")); pair.add([lo * k, hi * k].join("|")); }
      T.push([lo, ty, hi]);
    }
    const n = r.source_note || "";
    if (/\d/.test(n)) notes.push(new Set((n.match(/\d[\d,]*/g) || []).map(x => +x.replace(/,/g, ""))));
  }
}
const sum2 = new Set();
for (const a of T) for (const b of T) sum2.add([a[0] + b[0], a[1] + b[1], a[2] + b[2]].join("|"));
const DERIVED = /^(Monthly|Annual|First year \(incl\. one-time costs\)|Lifetime \(\d+ years\)|All three lines|Puppy|Kitten|Senior|(Toy|Small|Medium|Large|Giant) \(.*\))$/;
const MARK = /data-est|our estimate/i;
const num = s => +s.replace(/[$,+*]/g, "");

function classify(rowHtml) {
  const tds = [...rowHtml.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(c => c[1]);
  const cells = tds.map(c => c.replace(/<[^>]+>/g, "").trim());
  const money = cells.filter(c => /^\$[\d,]+\+?\*?$/.test(c)).map(num);
  if (money.length !== 3) return null;
  const k = money.join("|"), label = cells[0];
  if (tri.has(k) || pair.has(money[0] + "|" + money[2])) return "csv";
  if (sum2.has(k)) return "sum2";
  if (notes.some(s => money.every(x => s.has(x)))) return "note";
  if (DERIVED.test(label)) return "derived";
  if (/\*$/.test(label)) return "starred";
  if (MARK.test(rowHtml)) return "marked";
  return "estimate";
}
const guidePages = () => fs.readdirSync(path.join(ROOT, "guides")).map(d => path.join("guides", d, "index.html")).filter(p => fs.existsSync(path.join(ROOT, p)));
module.exports = { ROOT, classify, guidePages };
