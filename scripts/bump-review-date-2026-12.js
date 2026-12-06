#!/usr/bin/env node
/* Owner confirmed the price sources were re-reviewed in December 2026 with no
   changes (CareCredit standard APR re-checked on carecredit.com/faqs the same
   day: still 32.99%). Moves every "reviewed / checked May 2026" stamp and the
   CSV last_reviewed values from 2026-05 to 2026-12. Terms and privacy pages
   keep their own dates; schema datePublished values are not touched.
   Usage: node scripts/bump-review-date-2026-12.js [--dry] */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, ".."), DRY = process.argv.includes("--dry");
const SKIP = /^(node_modules|\.git|\.claude|docs|audit|scripts|tests|_research|breed_images|\.playwright-mcp|terms|privacy)$/;
const HTML = [
  [/reviewed: <strong>May 2026<\/strong>/g, "reviewed: <strong>December 2026</strong>"],
  [/updated: <strong>May 2026<\/strong>/g, "updated: <strong>December 2026</strong>"],
  [/data reviewed May 2026/g, "data reviewed December 2026"],
  [/Last reviewed: May 2026\./g, "Last reviewed: December 2026."],
  [/Last full review: May 2026/g, "Last full review: December 2026"],
  [/checked May 2026/g, "checked December 2026"],
  [/checked 2026-05/g, "checked 2026-12"],
];
const counts = {}; let files = 0;
function walk(dir) {
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.test(d.name)) continue;
    const p = path.join(dir, d.name);
    if (d.isDirectory()) { walk(p); continue; }
    let reps = null;
    if (d.name.endsWith(".html")) reps = HTML;
    else if (/^layout(-\d+[a-z])?\.js$/.test(d.name)) reps = [[/last reviewed: <strong>May 2026<\/strong>/g, "last reviewed: <strong>December 2026</strong>"]];
    else if (/^(breeds|procedures|insurance-monthly-premium)\.csv$/.test(d.name)) reps = [[/,2026-05(?=\r?$|,)/gm, ",2026-12"]];
    else if (d.name === "reviewer.csv") reps = [[/^review_date,2026-05/m, "review_date,2026-12"]];
    if (!reps) continue;
    let s = fs.readFileSync(p, "utf8"); const before = s;
    for (const [re, to] of reps) s = s.replace(re, m => { counts[String(re)] = (counts[String(re)] || 0) + 1; return to; });
    if (s !== before) { files++; if (!DRY) fs.writeFileSync(p, s); }
  }
}
walk(ROOT);
console.log(counts); console.log((DRY ? "dry run: " : "written: ") + files + " files");
