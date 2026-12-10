#!/usr/bin/env node
/* Design pass 2026-12: generated pages carried 11px labels and fractional sizes
   (10.5, 12.5, 13.5px). Raise them to the 12/13/14px steps. One-shot; idempotent. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, ".."), MAP = { "10.5": "12", "11": "12", "12.5": "13", "13.5": "14" };
let files = 0, hits = 0;
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (/^(node_modules|\.git|\.claude|audit|_research|internal)$/.test(e.name)) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith(".html")) {
      const s = fs.readFileSync(p, "utf8");
      const o = s.replace(/font-size:( *)(10\.5|11|12\.5|13\.5)px/g, (m, sp, v) => { hits++; return "font-size:" + sp + MAP[v] + "px"; });
      if (o !== s) { fs.writeFileSync(p, o); files++; }
    }
  }
})(ROOT);
console.log(`type floor: ${hits} sizes raised in ${files} pages`);
