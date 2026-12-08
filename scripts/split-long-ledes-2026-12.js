#!/usr/bin/env node
/* PH4 (growth plan 2026-12): first paragraphs of 60 words or fewer on two guides.
   The first sentence stays word for word; the rest moves into a second paragraph.
   Idempotent. Usage: node scripts/split-long-ledes-2026-12.js [--dry] */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const SPLITS = {
  "pet-surgery-cost": " The price bundles the surgeon's time,",
  "pet-sedation-anesthesia-cost": " Both are dosed by body weight,",
};
const words = h => h.replace(/<[^>]+>/g, "").split(/\s+/).filter(Boolean).length;
for (const [slug, at] of Object.entries(SPLITS)) {
  const f = path.join(ROOT, "guides", slug, "index.html");
  let s = fs.readFileSync(f, "utf8");
  const m = s.match(/<p class="lede prose">([\s\S]*?)<\/p>/);
  if (!m) throw new Error(slug + ": lede not found");
  if (!m[1].includes(at)) { console.log(slug + ": already split (" + words(m[1]) + " words)"); continue; }
  const [head, tail] = [m[1].slice(0, m[1].indexOf(at)), m[1].slice(m[1].indexOf(at) + 1)];
  if (words(head) > 60) throw new Error(slug + ": first paragraph still " + words(head) + " words");
  s = s.replace(m[0], `<p class="lede prose">${head}</p>\n    <p class="prose">${tail}</p>`);
  console.log(slug + ": " + words(m[1]) + " -> " + words(head) + " words");
  if (!process.argv.includes("--dry")) fs.writeFileSync(f, s);
}
