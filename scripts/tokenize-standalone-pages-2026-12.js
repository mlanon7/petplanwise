#!/usr/bin/env node
/* Dark-mode fix for the pages that carry their own inline <style>:
   /compare/, /find-my-breed/, /breeds/, /pet-cost-simulator/, /embed/ and an
   inline-styled callout on /pet-insurance-vs-savings/. Hardcoded light hex
   values are swapped for the site.css theme tokens so the pages follow
   [data-theme="dark"]. Each replacement asserts how many times it must match.
   Usage: node scripts/tokenize-standalone-pages-2026-12.js [--dry] */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const DRY = process.argv.includes("--dry");

// [find, replace, expected count]
const JOBS = {
  "compare/index.html": [
    ["      background: #fff;\n", "      background: var(--surface);\n", 9],
    ["      border-color: var(--primary, #0F766E);\n      color: #fff;", "      border-color: var(--primary, #0F766E);\n      color: var(--on-primary);", 1],
    [".cmp-species-filter button.is-active:hover { color: #fff; }", ".cmp-species-filter button.is-active:hover { color: var(--on-primary); }", 1],
    ["      background: var(--cmp-a, #0F766E);\n      color: #fff;", "      background: var(--cmp-a, #0F766E);\n      color: var(--on-primary);", 1],
    [".cmp-action-btn.is-a { background: var(--cmp-a); color: #fff; }", ".cmp-action-btn.is-a { background: var(--cmp-a); color: var(--on-primary); }", 1],
    ["background: linear-gradient(135deg, #FBF6E8 0%, #F1EAD3 100%);", "background: linear-gradient(135deg, var(--surface-2) 0%, var(--surface-3) 100%);", 1],
    ["      --cmp-a: #0F766E;", "      --cmp-a: var(--primary);", 1],
  ],
  "find-my-breed/index.html": [
    ["      --fmb-teal: #0F766E;\n      --fmb-teal-700: #115E59;", "      --fmb-teal: var(--primary);\n      --fmb-teal-700: var(--primary-700);", 1],
    ["      --fmb-cream: #FAF7EE;\n      --fmb-ink: #1F2937;\n      --fmb-ink-2: #4B5563;\n      --fmb-muted: #6B7280;\n      --fmb-border: #E5E7EB;",
     "      --fmb-cream: var(--surface-2);\n      --fmb-ink: var(--ink);\n      --fmb-ink-2: var(--ink-2);\n      --fmb-muted: var(--muted);\n      --fmb-border: var(--border);", 1],
    ["      background: #fff;\n", "      background: var(--surface);\n", 9],
    ["      background: var(--fmb-teal);\n      border-color: var(--fmb-teal);\n      color: #fff;", "      background: var(--fmb-teal);\n      border-color: var(--fmb-teal);\n      color: var(--on-primary);", 2],
    ["      background: var(--fmb-teal);\n      color: #fff;", "      background: var(--fmb-teal);\n      color: var(--on-primary);", 2],
    ["color:#6B7280;padding:40px 0;", "color:var(--muted);padding:40px 0;", 1],
  ],
  "breeds/index.html": [
    ["background: #fff; border: 1px solid #E8DFC7; border-radius: 14px;", "background: var(--surface); border: 1px solid var(--border); border-radius: 14px;", 1],
    ["border: 1.5px solid #D9CFB5;", "border: 1.5px solid var(--border-2);", 2],
    ["background: #fff; color: #1F2937; outline: none;", "background: var(--surface); color: var(--ink); outline: none;", 1],
    ["border-color: #0F766E; box-shadow: 0 0 0 3px rgba(15,118,110,0.15);", "border-color: var(--primary); box-shadow: 0 0 0 3px rgba(15,118,110,0.15);", 1],
    ["background: #FBF6E8; border: 1.5px solid", "background: var(--surface-2); border: 1.5px solid", 1],
    ["font-size: 14px; font-weight: 500; color: #374151;", "font-size: 14px; font-weight: 500; color: var(--ink-2);", 1],
    [".breed-filter-chips button:hover { border-color: #0F766E; color: #0F766E; }", ".breed-filter-chips button:hover { border-color: var(--primary); color: var(--primary-700); }", 1],
    ["background: #0F766E; color: #fff; border-color: #0F766E;", "background: var(--primary); color: var(--on-primary); border-color: var(--primary);", 1],
    ["background: #E8DFC7; color: #6B7280;", "background: var(--surface-3); color: var(--ink-2);", 1],
    ["border-bottom: 1px solid #E8DFC7;", "border-bottom: 1px solid var(--border);", 1],
    ["font-size: 1.35rem; font-weight: 700; color: #1F2937; margin: 0;", "font-size: 1.35rem; font-weight: 700; color: var(--ink); margin: 0;", 1],
    ["font-size: 13px; color: #6B7280; font-weight: 500;", "font-size: 13px; color: var(--muted); font-weight: 500;", 1],
    ["color: #6B7280; background: #FBF6E8;", "color: var(--muted); background: var(--surface-2);", 1],
    ["border: 1px dashed #D9CFB5;", "border: 1px dashed var(--border-2);", 1],
  ],
  "pet-cost-simulator/index.html": [
    ["background: linear-gradient(180deg,#FFFFFF,#FBF7EC);", "background: linear-gradient(180deg,var(--results-1),var(--results-2));", 1],
    ["  var TEAL = '#0F766E', AMBER = '#F59E0B', RED = '#B91C1C', GRID = '#E8DFC7', INK = '#1F2937', MUTED = '#6B7280';\n",
     "  var TEAL = '#0F766E', AMBER = '#F59E0B', RED = '#B91C1C', GRID = '#E8DFC7', INK = '#1F2937', MUTED = '#6B7280';\n" +
     "  // chart ink follows the theme: re-read the tokens before each draw\n" +
     "  function themeInk() { var c = getComputedStyle(document.documentElement); GRID = c.getPropertyValue('--border').trim() || GRID; INK = c.getPropertyValue('--ink').trim() || INK; MUTED = c.getPropertyValue('--muted').trim() || MUTED; }\n", 1],
    ["  function buildHist(cur, marks) {\n", "  function buildHist(cur, marks) {\n    themeInk();\n", 1],
  ],
  "embed/index.html": [
    ["    background: var(--accent);\n    color: #fff;", "    background: var(--accent);\n    color: var(--on-primary);", 1],
  ],
  "pet-insurance-vs-savings/index.html": [
    ['style="background:#FBF7EC;border:1px solid #E8DFC7;', 'style="background:var(--surface-2);border:1px solid var(--border);', 1],
  ],
};

const errs = [], out = {};
for (const [rel, reps] of Object.entries(JOBS)) {
  const f = path.join(ROOT, rel);
  let s = fs.readFileSync(f, "utf8");
  const crlf = s.includes("\r\n");
  if (crlf) s = s.replace(/\r\n/g, "\n");
  for (const [a, b, n] of reps) {
    const c = s.split(a).length - 1;
    if (c !== n) errs.push(rel + ": expected " + n + ", found " + c + ": " + a.slice(0, 70).replace(/\n/g, "\\n"));
    else s = s.split(a).join(b);
  }
  out[f] = crlf ? s.replace(/\n/g, "\r\n") : s;
}
if (errs.length) { console.error("ABORT, nothing written\n" + errs.join("\n")); process.exit(1); }
if (!DRY) for (const [f, s] of Object.entries(out)) fs.writeFileSync(f, s);
console.log((DRY ? "dry run ok: " : "written: ") + Object.keys(out).length + " files");
