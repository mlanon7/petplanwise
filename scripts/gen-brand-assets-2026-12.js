#!/usr/bin/env node
/* One mark everywhere: builds the favicon, the apple-touch icon and the default
   share card (assets/og-image.png) from the same master logo the header uses
   (logo/petplanwise-logo.png, keyed the same way as gen-logo-web.js).
     logo/favicon-48.png      icon only, transparent
     apple-touch-icon.png     icon on cream, 180x180
     assets/og-image.png      1200x630, logo + one line of what the site does
   Run: node scripts/gen-brand-assets-2026-12.js */
"use strict";
const sharp = require("sharp");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const CREAM = "#F7F1E1", INK = "#1F2937", TEAL7 = "#115E59", MUTED = "#5B6170";

async function keyedMaster() {
  const { data, info } = await sharp(path.join(ROOT, "logo/petplanwise-logo.png")).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const max = Math.max(data[i], data[i + 1], data[i + 2]), min = Math.min(data[i], data[i + 1], data[i + 2]);
    if (min > 200 && max - min < 18) data[i + 3] = Math.max(0, Math.min(255, Math.round((235 - min) / 35 * 255)));
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).trim({ threshold: 1 }).png().toBuffer();
}

async function iconOnly(logo) {
  const { data, info } = await sharp(logo).raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  // the icon is the left block; the wordmark starts after the first empty column past 15% of the width
  let cut = 0;
  for (let x = Math.round(W * 0.15); x < W * 0.5 && !cut; x++) {
    let any = false;
    for (let y = 0; y < H && !any; y++) any = data[(y * W + x) * 4 + 3] > 20;
    if (!any) cut = x;
  }
  if (!cut) throw new Error("could not find the gap between icon and wordmark");
  return sharp(logo).extract({ left: 0, top: 0, width: cut, height: H }).trim({ threshold: 1 }).png().toBuffer();
}

const square = (buf, size, pad, bg) => sharp(buf).resize(size - 2 * pad, size - 2 * pad, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .extend({ top: pad, bottom: pad, left: pad, right: pad, background: bg || { r: 0, g: 0, b: 0, alpha: 0 } });

(async () => {
  const logo = await keyedMaster(), icon = await iconOnly(logo);
  await square(icon, 48, 1).png({ compressionLevel: 9 }).toFile(path.join(ROOT, "logo/favicon-48.png"));
  await square(icon, 180, 18, CREAM).flatten({ background: CREAM }).png({ compressionLevel: 9 }).toFile(path.join(ROOT, "apple-touch-icon.png"));

  const W = 1200, H = 630, X = 88;
  const logoRow = await sharp(logo).resize({ height: 120 }).toBuffer();
  const text = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <text x="${X}" y="330" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="64" letter-spacing="-1.2" fill="${INK}">What a dog or cat really costs</text>
  <text x="${X}" y="400" font-family="Arial, Helvetica, sans-serif" font-weight="500" font-size="32" fill="${MUTED}">Free calculators for yearly, lifetime and vet-bill costs.</text>
  <text x="${X}" y="446" font-family="Arial, Helvetica, sans-serif" font-weight="500" font-size="32" fill="${MUTED}">Planning ranges from cited public sources.</text>
  <rect x="0" y="${H - 72}" width="${W}" height="72" fill="${TEAL7}"/>
  <text x="${X}" y="${H - 26}" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="28" fill="#F7F1E1">petplanwise.com</text>
</svg>`);
  await sharp({ create: { width: W, height: H, channels: 3, background: CREAM } })
    .composite([{ input: logoRow, left: X - 6, top: 96 }, { input: text, left: 0, top: 0 }])
    .png({ compressionLevel: 9 }).toFile(path.join(ROOT, "assets/og-image.png"));
  console.log("wrote logo/favicon-48.png, apple-touch-icon.png, assets/og-image.png");
})().catch(e => { console.error(e); process.exit(1); });
