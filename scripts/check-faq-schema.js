#!/usr/bin/env node
/* Every FAQPage JSON-LD question must appear on the page as a visible
   <details><summary> with the same question and the same answer text
   (tags stripped, whitespace and entities normalized). Google requires the
   marked-up FAQ to match what readers see.
   Usage: node scripts/check-faq-schema.js */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const SKIP = /^(node_modules|\.git|\.claude|docs|audit|scripts|tests|_research|assets|mind-map-demo)$/;
const ent = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", middot: "·", times: "×", hellip: "…" };
const norm = s => String(s == null ? "" : s).replace(/<[^>]+>/g, " ")
  .replace(/&(#?\w+);/g, (m, k) => ent[k] != null ? ent[k] : /^#\d+$/.test(k) ? String.fromCharCode(+k.slice(1)) : m)
  .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").replace(/ ([.,;:!?')])/g, "$1").trim();
// first point where two strings differ, with context
const at = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return `char ${i}: schema "…${a.slice(Math.max(0, i - 40), i + 80)}" | visible "…${b.slice(Math.max(0, i - 40), i + 80)}"`; };

const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (SKIP.test(e.name)) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else if (e.name === "index.html") files.push(p);
  }
})(ROOT);

let bad = 0, pages = 0;
for (const f of files) {
  const html = fs.readFileSync(f, "utf8");
  const rel = path.relative(ROOT, f).split(path.sep).join("/");
  const faqs = [];
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let j;
    try { j = JSON.parse(m[1]); } catch (e) { console.log(`${rel}: JSON-LD does not parse`); bad++; continue; }
    for (const o of [].concat(j["@graph"] || j)) if (o && o["@type"] === "FAQPage") faqs.push(...(o.mainEntity || []));
  }
  if (!faqs.length) continue;
  pages++;
  const visible = new Map();
  for (const m of html.matchAll(/<details[^>]*>\s*<summary[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)) visible.set(norm(m[1]), norm(m[2]));
  for (const q of faqs) {
    const name = norm(q.name), ans = norm(q.acceptedAnswer && q.acceptedAnswer.text);
    if (!visible.has(name)) { console.log(`${rel}: marked-up question not shown: "${name}"`); bad++; continue; }
    if (visible.get(name) !== ans) {
      console.log(`${rel}: answer differs for "${name}"\n  ${at(ans, visible.get(name))}`);
      bad++;
    }
  }
}
console.log(bad ? `FAQ SCHEMA: ${bad} mismatch(es) on ${pages} pages` : `FAQ SCHEMA: ok (${pages} pages)`);
process.exit(bad ? 1 : 0);
