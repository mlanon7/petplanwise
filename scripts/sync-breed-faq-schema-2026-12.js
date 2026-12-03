#!/usr/bin/env node
/* sync-breed-faq-schema-2026-12.js (one-shot)
   Ten hand-written breed pages carried a FAQPage JSON-LD block whose
   questions/answers were not the ones shown in the page's visible FAQ
   (<details>/<summary>). Structured data must mirror visible content, so this
   rebuilds each FAQPage block from the page's own visible FAQ. No copy is
   written here: every question and answer is read from the page.

   Not handled (no visible FAQ to mirror, needs a content decision):
   bulldog-cost, dachshund-cost, poodle-cost.

   Asserts one FAQPage block per page, exactly one changed line, unchanged line
   endings, and that every JSON-LD block parses; writes nothing if any page fails.
   Usage: node scripts/sync-breed-faq-schema-2026-12.js [--dry] */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const DRY = process.argv.includes("--dry");
const DIRS = ["bengal-cat-cost", "british-shorthair-cat-cost", "chihuahua-cost", "golden-retriever-cost", "maine-coon-cat-cost",
  "persian-cat-cost", "ragdoll-cat-cost", "scottish-fold-cat-cost", "siamese-cat-cost", "sphynx-cat-cost"];
const text = (s) => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
const errors = [], out = {};
for (const dir of DIRS) {
  const rel = "breeds/" + dir + "/index.html";
  const before = fs.readFileSync(path.join(ROOT, rel), "utf8");
  const err = (m) => errors.push(rel + ": " + m);
  const blocks = [...before.matchAll(/<script type="application\/ld\+json">(\{"@context":"https:\/\/schema\.org","@type":"FAQPage"[\s\S]*?)<\/script>/g)];
  if (blocks.length !== 1) { err("expected 1 FAQPage block, found " + blocks.length); continue; }
  const vis = [...before.matchAll(/<details[^>]*>\s*<summary[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)].map((m) => [text(m[1]), text(m[2])]);
  if (!vis.length || vis.some(([q, a]) => !q || !a)) { err("no usable visible FAQ"); continue; }
  const json = JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage",
    mainEntity: vis.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }).replace(/</g, "\u003c");
  const h = before.replace(blocks[0][1], () => json);
  const A = before.split("\n"), B = h.split("\n");
  const changed = A.length === B.length ? A.filter((l, i) => l !== B[i]).length : -1;
  if (changed !== 1 && h !== before) { err("expected 1 changed line, got " + changed); continue; }
  let ok = true;
  for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) { try { JSON.parse(m[1]); } catch (e) { err("JSON-LD does not parse: " + e.message); ok = false; } }
  if (!ok) continue;
  console.log(dir + ": " + vis.length + " questions" + (h === before ? " (already in sync)" : ""));
  if (h !== before) out[rel] = h;
}
if (errors.length) { console.error("ABORTED — no files written:\n  " + errors.join("\n  ")); process.exit(1); }
if (DRY) { console.log("--dry: nothing written."); process.exit(0); }
for (const [rel, h] of Object.entries(out)) fs.writeFileSync(path.join(ROOT, rel), h, "utf8");
console.log("wrote " + Object.keys(out).length + " pages.");
