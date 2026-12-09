#!/usr/bin/env node
/* Swap the generic "$" data-URI favicon on every page for the PetPlanWise icon
   (built by gen-brand-assets-2026-12.js), add the apple-touch icon, and point the
   Organization schema logo at the logo file instead of the share card.
   Idempotent. Run: node scripts/apply-brand-icons-2026-12.js */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const ICONS = '<link rel="icon" type="image/png" sizes="48x48" href="/logo/favicon-48.png" /><link rel="apple-touch-icon" href="/apple-touch-icon.png" />';
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e =>
  e.name === "node_modules" || e.name.startsWith(".") ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith(".html") ? [path.join(d, e.name)] : []);
let n = 0;
for (const f of walk(ROOT)) {
  let s = fs.readFileSync(f, "utf8"); const before = s;
  // either attribute order: <link rel="icon" href="data:..."> or <link href="data:..." rel="icon"/>
  s = s.replace(/<link\s+(?:rel="icon"\s+href="data:image\/svg[^"]*"|href="data:image\/svg[^"]*"\s+rel="icon")\s*\/?>/g, () => ICONS);
  s = s.replace(/("logo":\s*\{\s*"@type":\s*"ImageObject",\s*"url":\s*")https:\/\/petplanwise\.com\/assets\/og-image\.png"/g, '$1https://petplanwise.com/logo/petplanwise-logo-web.png"');
  if (s !== before) { fs.writeFileSync(f, s); n++; }
}
console.log("pages updated: " + n);
