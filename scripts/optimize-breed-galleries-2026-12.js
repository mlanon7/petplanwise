#!/usr/bin/env node
/* Breed gallery weight fix. Thumbnails (about 200px on screen) were loading
   originals of up to 4,928px, about 3 MB per breed page.
   For every breeds/<slug>/gallery/NN.jpg:
     - writes NN-thumb.webp (480px square crop) for the grid
     - caps the full image at 1600px on the long side (lightbox size)
   and records `thumb` in attribution.json, plus artist and source_url when
   breed_images/attribution.csv has a real credit for that file.
   Originals remain in git history and in the local breed_images/ folder.
   Safe to re-run. Usage: node scripts/optimize-breed-galleries-2026-12.js */
"use strict";
const fs = require("fs"), path = require("path"), sharp = require("sharp");
const ROOT = path.resolve(__dirname, "..");

// breed_images/attribution.csv is local-only (gitignored); credits are optional.
const credits = {};
const csv = path.join(ROOT, "breed_images", "attribution.csv");
if (fs.existsSync(csv)) {
  fs.readFileSync(csv, "utf8").split(/\r?\n/).slice(1).forEach(line => {
    const c = line.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map(x => x.replace(/,$/, "").replace(/^"|"$/g, ""));
    if (c[3] && /^https:\/\//.test(c[3])) credits[c[1]] = { source: c[2], source_url: c[3], artist: c[4] || "" };
  });
}

(async function () {
  let n = 0, before = 0, after = 0, credited = 0;
  for (const d of fs.readdirSync(path.join(ROOT, "breeds"))) {
    const g = path.join(ROOT, "breeds", d, "gallery"), a = path.join(g, "attribution.json");
    if (!fs.existsSync(a)) continue;
    const data = JSON.parse(fs.readFileSync(a, "utf8"));
    for (const file of data.files || []) {
      const src = path.join(g, file.file);
      if (!fs.existsSync(src)) continue;
      const buf = fs.readFileSync(src), meta = await sharp(buf).metadata();
      before += buf.length;
      const thumb = file.file.replace(/\.\w+$/, "-thumb.webp");
      await sharp(buf).rotate().resize(480, 480, { fit: "cover", position: "attention" }).webp({ quality: 72 }).toFile(path.join(g, thumb));
      file.thumb = thumb;
      if (Math.max(meta.width, meta.height) > 1600) {
        const out = await sharp(buf).rotate().resize(1600, 1600, { fit: "inside" }).jpeg({ quality: 80, mozjpeg: true }).toBuffer();
        fs.writeFileSync(src, out); after += out.length;
      } else after += buf.length;
      const c = credits[file.sourceFile];
      if (c) { Object.assign(file, c); credited++; }
      n++;
    }
    fs.writeFileSync(a, JSON.stringify(data, null, 2) + "\n");
  }
  console.log(`${n} photos; full images ${(before / 1048576).toFixed(0)} MB -> ${(after / 1048576).toFixed(0)} MB; ${credited} with a named credit`);
})();
