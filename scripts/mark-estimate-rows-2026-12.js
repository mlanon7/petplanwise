#!/usr/bin/env node
/* One-shot (2026-12-08), safe to re-run. Guide cost tables held 230 line items that trace to no
   data row. This script:
   1. Fixes rows that contradict the data: bloat (GDV) surgery $1,800-$10,000 -> procedures.csv
      $3,000-$8,000 (two pages); cat bite abscess $200-$1,200 -> abscess_cat $300-$2,000; removes
      the unsourced dog "Extractions (per tooth or quadrant) $150-$1,500" row, whose figure was
      already taken out of the page prose on 2026-12-07.
   2. Labels every remaining unsourced row as our estimate. A table whose rows are all estimates
      gets one note under it; a mixed table gets a dagger on each estimate row and a footnote.
   Rows are classified by table-row-sources.js; check-table-rows.js (npm test) keeps it so.
   Charts on the pages whose numbers changed are rebuilt by add-cost-charts.js.
   Usage: node scripts/mark-estimate-rows-2026-12.js */
"use strict";
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const { ROOT, classify, guidePages } = require("./table-row-sources");
const rd = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const cells = (a, b, c) => `<td class="num">$${a}</td><td class="num">$${b}</td><td class="num">$${c}</td>`;

// 1. rows that contradict the data (each must match once, or already be fixed)
const FIX = [
  ["guides/average-cost-of-owning-a-dog/index.html", "<td>Bloat / GDV surgery</td>" + cells("1,800", "5,000", "10,000"), "<td>Bloat / GDV surgery</td>" + cells("3,000", "5,000", "8,000")],
  ["guides/emergency-vet-visit-cost/index.html", "<td>Bloat / GDV surgery</td>" + cells("1,800", "5,000", "10,000"), "<td>Bloat / GDV surgery</td>" + cells("3,000", "5,000", "8,000")],
  ["guides/average-cost-of-owning-a-cat/index.html", "<td>Cat bite abscess (outdoor cats)</td>" + cells("200", "500", "1,200"), "<td>Cat bite abscess (outdoor cats)</td>" + cells("300", "600", "2,000")],
  ["guides/dog-dental-cleaning-cost/index.html", /[ \t]*<tr><td>Extractions \(per tooth or quadrant\)<\/td><td class="num">\$150<\/td><td class="num">\$400<\/td><td class="num">\$1,500<\/td><\/tr>\r?\n/, ""],
];
const changed = new Set();
for (const [p, from, to] of FIX) {
  const s = rd(p), n = typeof from === "string" ? s.split(from).length - 1 : (s.match(new RegExp(from.source, "g")) || []).length;
  if (n === 0) { console.log("already fixed:", p); continue; }
  if (n !== 1) throw new Error(p + ": expected 1 match, found " + n);
  fs.writeFileSync(path.join(ROOT, p), s.replace(from, to)); changed.add(p);
}

// 2. label estimates
const DAGGER = ' <span class="muted" data-est title="Our planning estimate">†</span>';
const NOTE_STYLE = 'class="muted" data-est-note style="font-size:14px;margin:6px 0 0;"';
const NOTE_ALL = `<p ${NOTE_STYLE}>These line items are our planning estimates, not tied to a published source we cite.</p>`;
const NOTE_SOME = `<p ${NOTE_STYLE}>† Our planning estimate, not tied to a published source we cite. Unmarked rows come from the sources listed on this page or our <a href="/data/">open cost tables</a>.</p>`;
let rows = 0, tables = 0;
for (const p of guidePages()) {
  const orig = rd(p);
  // each table matched on its own; one already carrying its note is skipped (a lookahead in the
  // match would let the lazy body run on into the next table)
  const s = orig.replace(/<table[\s\S]*?<\/table>/g, (tbl, at) => {
    if (/^\s*<p [^>]*data-est-note/.test(orig.slice(at + tbl.length, at + tbl.length + 200))) return tbl;
    const eol = orig.startsWith("\r\n", at + tbl.length) ? "\r\n" : "\n"; // files mix CRLF and LF: match this line
    const kinds = [...tbl.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)].map(m => classify(m[1])).filter(Boolean);
    if (!kinds.includes("estimate")) return tbl;
    const all = kinds.every(k => k === "estimate");
    const out = tbl.replace(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g, (row, inner) => {
      if (classify(inner) !== "estimate") return row;
      rows++;
      // all-estimate tables: an invisible marker on the label cell; mixed tables: a visible dagger
      return all ? row.replace(/<td>/, "<td data-est>") : row.replace(/<\/td>/, DAGGER + "</td>");
    });
    tables++;
    return out + eol + "    " + (all ? NOTE_ALL : NOTE_SOME);
  });
  if (s !== orig) { fs.writeFileSync(path.join(ROOT, p), s); changed.add(p); }
}
console.log(`marked ${rows} rows in ${tables} tables; ${changed.size} pages changed`);

// charts: rebuild on pages whose numbers changed (labels ignore the estimate marker)
const slugs = FIX.map(f => f[0].split("/")[1]);
execFileSync(process.execPath, [path.join(__dirname, "add-cost-charts.js"), ...slugs], { stdio: "inherit" });
