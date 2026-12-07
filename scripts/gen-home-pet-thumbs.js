#!/usr/bin/env node
/* Home page pet-type tiles: real breed photos (from the breed hero images)
   instead of clip art. Writes 2 small square WebP files.
   The cat gets a hand-set crop: sharp's "attention" crop cut the face off at the top-left. */
"use strict";
const sharp = require("sharp"), path = require("path"), fs = require("fs");
const ROOT = path.resolve(__dirname, "..");
fs.mkdirSync(path.join(ROOT, "assets/images"), { recursive: true });
const TILES = [
  ["golden-retriever-cost", "pet-dog", null],
  ["domestic-shorthair-cost", "pet-cat", { left: 90, top: 100, width: 1500, height: 1500 }], // face centered in the 1600x2400 original
];
Promise.all(TILES.map(([b, out, crop]) => {
  let img = sharp(path.join(ROOT, "breeds", b, "hero-original.jpg"));
  if (crop) img = img.extract(crop);
  return img.resize(168, 168, { fit: "cover", position: "attention" })
    .webp({ quality: 78 }).toFile(path.join(ROOT, "assets/images", out + ".webp"));
})).then(() => console.log("ok"));
