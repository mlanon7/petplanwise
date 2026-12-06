#!/usr/bin/env node
/* Design polish, HTML side (CSS/JS side is in site.css, index.html's style
   block and layout-<V>.js):
   1. Delete the pill "eyebrow" label above every H1. The breadcrumb already
      says where the page sits; the H1 carries itself.
   2. Related-guides module: inline-styled pills -> a plain <ul class="related-list">.
   3. Homepage: drop the "New ·" badge, sentence-case headings to match every
      other page.
   Idempotent; asserts counts.  Usage: node scripts/destyle-template-tells-2026-12.js */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const SKIP = /^(node_modules|\.git|\.claude|docs|audit|scripts|tests|_research|breed_images|\.playwright-mcp|mind-map-demo)$/;
const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (SKIP.test(e.name)) continue; const p = path.join(d, e.name); e.isDirectory() ? walk(p) : e.name.endsWith(".html") && files.push(p); } })(ROOT);

const PILL = /<a href="([^"]+)" style="display:inline-block;padding:8px 14px;border:1px solid #E8DFC7;border-radius:999px;background:#FBF7EC;color:#115E59;font-size:13\.5px;font-weight:600;text-decoration:none;">([^<]*)<\/a>/g;
let eyebrows = 0, modules = 0, pills = 0;
for (const f of files) {
  let s = fs.readFileSync(f, "utf8"); const before = s;
  s = s.replace(/^[ \t]*<span class="eyebrow">[^<]*<\/span>[ \t]*\r?\n/gm, () => { eyebrows++; return ""; })
       .replace(/<span class="eyebrow">[^<]*<\/span>/g, () => { eyebrows++; return ""; });
  s = s.replace(/<!-- related-guides -->[\s\S]*?<!-- \/related-guides -->/g, mod => {
    const m = mod.replace('<h2 style="font-size:18px;margin:0 0 12px;">Related cost guides</h2>', '<h2 class="related-h">Related cost guides</h2>')
      .replace('<div style="display:flex;flex-wrap:wrap;gap:10px;">', '<ul class="related-list">')
      .replace(PILL, (_, h, t) => { pills++; return '<li><a href="' + h + '">' + t + "</a></li>"; })
      .replace(/(<\/li>|<ul class="related-list">)(\r?\n)      <\/div>(\r?\n    <\/div><\/section>)/, "$1$2      </ul>$3");
    if (m !== mod) { modules++; if (!m.includes("</ul>") || /style="display:inline-block/.test(m)) throw new Error(f + ": related module not fully converted"); }
    return m;
  });
  if (s !== before) fs.writeFileSync(f, s);
}
const left = files.filter(f => /class="eyebrow"/.test(fs.readFileSync(f, "utf8")));
if (left.length) throw new Error("eyebrow left in " + left.slice(0, 3).join(", "));

const home = path.join(ROOT, "index.html");
let h = fs.readFileSync(home, "utf8");
for (const [a, b] of [
  ['            <span class="ft-badge">New · 10,000 simulated lifetimes</span>\n', ""],
  [">How Much Does a Pet Really Cost?</h1>", ">How much does a pet really cost?</h1>"],
  ["<h2>Calculate Pet Ownership Costs</h2>", "<h2>Calculate pet ownership costs</h2>"],
  ["<h2>Specialized Calculators</h2>", "<h2>More calculators</h2>"],
  ["<h2>Explore by Category</h2>", "<h2>Explore by category</h2>"],
  ["<h2>Why Plan for Pet Costs?</h2>", "<h2>Why plan for pet costs?</h2>"],
]) { const A = h.includes(a) ? a : a.replace(/\n/g, "\r\n"); if (h.includes(A)) h = h.replace(A, () => b); else if (!h.includes(b) || !b) { if (b) throw new Error("home anchor " + a); } }
fs.writeFileSync(home, h);
console.log({ eyebrows, modules, pills });
