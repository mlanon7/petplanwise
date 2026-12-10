#!/usr/bin/env node
/* Breed heroes shipped a 1600px webp to a slot that is at most 480px wide.
   This writes a 720px webp next to each hero.webp (from hero.jpg, the optimized
   source) and gives the <source> a srcset + sizes so browsers pick the small one.
   Re-run after optimize-breed-heroes.js. Usage: node scripts/add-breed-hero-srcset.js */
"use strict";
const fs = require("fs"), path = require("path"), sharp = require("sharp");
const ROOT = path.resolve(__dirname, ".."), B = path.join(ROOT, "breeds");
(async () => {
  let n = 0;
  for (const d of fs.readdirSync(B)) {
    const dir = path.join(B, d), page = path.join(dir, "index.html"), jpg = path.join(dir, "hero.jpg");
    if (!fs.existsSync(page) || !fs.existsSync(jpg)) continue;
    await sharp(jpg).resize({ width: 720, withoutEnlargement: true }).webp({ quality: 78 }).toFile(path.join(dir, "hero-720.webp"));
    const html = fs.readFileSync(page, "utf8");
    const out = html.replace(`<source type="image/webp" srcset="/breeds/${d}/hero.webp">`,
      `<source type="image/webp" srcset="/breeds/${d}/hero-720.webp 720w, /breeds/${d}/hero.webp 1600w" sizes="(min-width: 900px) 320px, 92vw">`);
    if (out !== html) { fs.writeFileSync(page, out); n++; }
  }
  console.log("breed heroes with srcset:", n);
})().catch(e => { console.error(e); process.exit(1); });
