#!/usr/bin/env node
/* One-shot (2026-12-08), safe to re-run. Eight breed pages carried a naive plural (name + "s")
   for names that do not take one: "Belgian Malinoiss", "Burmeses", "Great Pyreneess",
   "Havaneses", "Malteses", "Siameses", "Sphynxs", and "DSH / Mixed-Breed Cat / Moggys".
   Each replacement covers the visible text and the FAQ markup together (check-faq-schema).
   Usage: node scripts/fix-breed-plurals-2026-12.js */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const FIX = [
  ["belgian-malinois-cost", "Belgian Malinoiss", "Belgian Malinois"],
  ["burmese-cost", "Burmeses", "Burmese cats"],
  ["domestic-shorthair-cost", "Insurance for DSH / Mixed-Breed Cat / Moggys", "Insurance for Domestic Shorthairs"],
  ["great-pyrenees-cost", "Great Pyreneess", "Great Pyrenees"],
  ["havanese-cost", "Havaneses", "Havanese"],
  ["maltese-cost", "Malteses", "Maltese"],
  ["siamese-cat-cost", "Siameses", "Siamese cats"],
  ["sphynx-cat-cost", "Sphynxs", "Sphynx cats"],
];
let n = 0;
for (const [dir, from, to] of FIX) {
  const f = path.join(ROOT, "breeds", dir, "index.html"), s = fs.readFileSync(f, "utf8");
  const c = s.split(from).length - 1;
  if (c) { fs.writeFileSync(f, s.split(from).join(to)); n += c; }
  console.log(c ? `${dir}: ${c} fixed` : `${dir}: already fixed`);
}
console.log("replacements:", n);
