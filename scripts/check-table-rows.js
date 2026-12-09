#!/usr/bin/env node
/* Every guide cost-table row (low / typical / high) must trace to the data
   (see table-row-sources.js) or be marked as our estimate. Fails on any
   unsourced, unmarked row.  Usage: node scripts/check-table-rows.js */
"use strict";
const fs = require("fs"), path = require("path");
const { ROOT, classify, guidePages } = require("./table-row-sources");
const count = {}, bad = [];
for (const p of guidePages()) {
  const h = fs.readFileSync(path.join(ROOT, p), "utf8");
  for (const m of h.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)) {
    const c = classify(m[1]); if (!c) continue;
    count[c] = (count[c] || 0) + 1;
    if (c === "estimate") bad.push(p + ": " + m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
  }
}
bad.forEach(b => console.log("unsourced, unmarked row: " + b));
const summary = Object.entries(count).map(([k, v]) => k + " " + v).join(", ");
console.log(bad.length ? `TABLE ROWS: ${bad.length} unmarked (${summary})` : `TABLE ROWS: ok (${summary})`);
process.exit(bad.length ? 1 : 0);
