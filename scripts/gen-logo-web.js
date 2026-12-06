#!/usr/bin/env node
/* Build web-sized logo files from the master logo/petplanwise-logo.png.
   The master has a light checkerboard baked into its pixels (it is not truly
   transparent), which shows as a box on the cream header, and it is 945 KB.
   This keys out near-white/grey low-saturation pixels to alpha, trims, and
   writes 2x header-size PNGs:
     logo/petplanwise-logo-web.png       (light theme, original colours)
     logo/petplanwise-logo-web-dark.png  (dark theme: navy ink -> warm off-white)
   Run: node scripts/gen-logo-web.js */
"use strict";
const sharp = require("sharp");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "logo/petplanwise-logo.png");
const H = 116; // 2x the 58px header height

async function main() {
  const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const light = Buffer.from(data), dark = Buffer.from(data);
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    // background: bright and nearly grey (checkerboard is ~#EEE/#FFF)
    if (min > 200 && max - min < 18) {
      // soft edge: fade alpha over 200..235 so anti-aliased edges stay smooth
      const a = Math.max(0, Math.min(255, Math.round((235 - min) / 35 * 255)));
      light[i + 3] = dark[i + 3] = a;
    }
    // navy ink (#0B2A55-ish) -> off-white in the dark variant, keep its alpha
    if (b > r + 25 && b > g && max < 140) {
      dark[i] = 0xF4; dark[i + 1] = 0xEE; dark[i + 2] = 0xE0;
    }
  }
  for (const [buf, name] of [[light, "petplanwise-logo-web.png"], [dark, "petplanwise-logo-web-dark.png"]]) {
    const out = path.join(ROOT, "logo", name);
    await sharp(buf, { raw: { width: info.width, height: info.height, channels: 4 } })
      .trim({ threshold: 1 })
      .resize({ height: H })
      .png({ compressionLevel: 9, palette: true, quality: 90 })
      .toFile(out);
    const m = await sharp(out).metadata();
    const kb = (require("fs").statSync(out).size / 1024).toFixed(1);
    console.log(name, m.width + "x" + m.height, kb + " KB");
    if (m.height !== H || +kb > 40) { console.error("unexpected output"); process.exit(1); }
  }
}
main().catch(e => { console.error(e); process.exit(1); });
