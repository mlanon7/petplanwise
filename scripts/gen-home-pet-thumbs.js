#!/usr/bin/env node
/* Home page pet-type tiles: real breed photos (from the breed hero images)
   instead of clip art. Writes 2 small square WebP files. */
"use strict";
const sharp = require("sharp"), path = require("path"), fs = require("fs");
const ROOT = path.resolve(__dirname, "..");
fs.mkdirSync(path.join(ROOT, "assets/images"), { recursive: true });
Promise.all([["golden-retriever-cost", "pet-dog"], ["domestic-shorthair-cost", "pet-cat"]].map(([b, out]) =>
  sharp(path.join(ROOT, "breeds", b, "hero-original.jpg")).resize(168, 168, { fit: "cover", position: "attention" })
    .webp({ quality: 78 }).toFile(path.join(ROOT, "assets/images", out + ".webp")))).then(() => console.log("ok"));
