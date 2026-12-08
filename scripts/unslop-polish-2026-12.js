#!/usr/bin/env node
/* Polish pass from the unslop audit (2026-12-06). Keeps the brand; fixes craft.
   1. Type: headings/labels max weight 600, sentence case (no uppercase tracked labels),
      no negative tracking on small headings.
   2. Color: drop decorative gradients (logo tile, hero washes, results panel,
      breakdown bars, avatar, card hover). The low-typical-high range bar keeps its
      colors because they mean something.
   3. Spacing on the 4px grid; radii reduced to 4/8/12/16 (chips stop being pills).
   4. Money cells in cost tables never wrap.
   5. Copy: "furry friend" and "peace of mind" replaced with plain statements.
   6. Breed/calculator form column stays in view next to long results (no dead column).
   Idempotent. Usage: node scripts/unslop-polish-2026-12.js [--dry] */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const DRY = process.argv.includes("--dry");
const CSS = path.join(ROOT, "assets/css/site.css");
const JS = ["assets/js/calculator.js", "assets/js/calculator-20261206j.js"].map(f => path.join(ROOT, f));

const SPACE = { 3: 4, 5: 4, 6: 8, 7: 8, 9: 8, 10: 12, 11: 12, 13: 12, 14: 16, 15: 16, 17: 16, 18: 20, 19: 20, 21: 20, 22: 24, 26: 24, 30: 32, 38: 40, 42: 40, 46: 48, 50: 48, 54: 56, 58: 56 };
const RADIUS = { 3: 4, 5: 4, 6: 8, 7: 8, 9: 8, 10: 8, 14: 12, 18: 16, 20: 16 };
const mapPx = (val, table) => val.replace(/(-?)(\d+(?:\.\d+)?)px/g, (m, sign, n) => table[n] ? sign + table[n] + "px" : m);

// Applies to any CSS text (site.css, <style> blocks, style="" attributes).
function polishCss(s) {
  s = s.replace(/font-weight:\s*(700|800|900)/g, "font-weight: 600");
  s = s.replace(/text-transform:\s*uppercase/g, "text-transform: none");
  s = s.replace(/letter-spacing:\s*0?\.0[1-9]\d*em/g, "letter-spacing: 0");
  s = s.replace(/((?:padding|margin|gap|row-gap|column-gap)(?:-(?:top|right|bottom|left|inline|block))?\s*:\s*)([^;}"]+)/g, (m, p, v) => p + mapPx(v, SPACE));
  s = s.replace(/(border-radius\s*:\s*)([^;}"]+)/g, (m, p, v) => p + mapPx(v, RADIUS));
  return s;
}

let css = fs.readFileSync(CSS, "utf8");
const css0 = css;
css = polishCss(css);
const swaps = [
  // headings: explicit weight, no tight tracking except display h1
  ["h1, h2, h3, h4 { line-height: 1.2; color: var(--ink); margin: 0 0 .6em; letter-spacing: -0.01em; }",
   "h1, h2, h3, h4 { line-height: 1.2; color: var(--ink); margin: 0 0 .6em; font-weight: 600; }"],
  // decorative gradients -> solid
  ["background: linear-gradient(135deg, var(--primary) 0%, var(--primary-700) 100%);\n  display: grid; place-items: center; color: white; font-size: 18px;",
   "background: var(--primary-700);\n  display: grid; place-items: center; color: white; font-size: 18px;"],
  ["  background:\n    radial-gradient(1200px 500px at 90% -10%, rgba(15,118,110,.10), transparent 60%),\n    radial-gradient(1000px 500px at -10% 0%, rgba(245,158,11,.08), transparent 60%);\n", ""],
  ["  background:\n    linear-gradient(135deg, rgba(15,118,110,.10), rgba(245,158,11,.08)),\n    var(--bg);", "  background: var(--bg);"],
  ["    transform: translateY(-4px);\n    box-shadow: var(--shadow-lg);\n    border-color: var(--primary);\n    background: linear-gradient(180deg, #F5FBFA 0%, var(--surface) 60%);",
   "    border-color: var(--primary);"],
  ["background: linear-gradient(180deg, var(--results-1) 0%, var(--results-2) 100%); }", "background: var(--results-1); }"],
  [".bar-fill { height: 100%; background: linear-gradient(90deg, var(--primary) 0%, #2DD4BF 100%);", ".bar-fill { height: 100%; background: var(--primary);"],
  ["  background: linear-gradient(135deg, var(--primary), var(--primary-700));\n  display: grid; place-items: center; color: #fff;", "  background: var(--primary-700);\n  display: grid; place-items: center; color: #fff;"],
  // clip (not hidden) keeps the rounded corners without breaking the sticky form column
  ["  box-shadow: var(--shadow-lg);\n  overflow: hidden;\n  display: grid;\n  grid-template-columns: 1.05fr 1fr;",
   "  box-shadow: var(--shadow-lg);\n  overflow: clip;\n  display: grid;\n  grid-template-columns: 1.05fr 1fr;"],
  // chips and segmented buttons: control radius, not pills
  ["padding: 8px 12px; border-radius: 999px; border: 1px solid var(--border);", "padding: 8px 12px; border-radius: 8px; border: 1px solid var(--border);"],
  ["padding: 8px 12px; border-radius: 999px; font-size: 13px; cursor: pointer;", "padding: 8px 12px; border-radius: 8px; font-size: 13px; cursor: pointer;"],
  ["padding: 4px 12px; border-radius: 999px; }", "padding: 4px 12px; border-radius: 8px; }"],
  [".chip {\n  background: var(--surface);\n  border: 1px solid var(--border-2);\n  border-radius: 999px;", ".chip {\n  background: var(--surface);\n  border: 1px solid var(--border-2);\n  border-radius: 8px;"],
];
for (const [a, b] of swaps) {
  if (css.includes(a)) css = css.split(a).join(b);
  else if (!css.includes(b)) throw new Error("site.css anchor not found: " + a.slice(0, 70));
}
const TAIL = "/* unslop polish 2026-12: money never wraps; form column stays in view beside long results */";
if (!css.includes(TAIL)) css += `\n${TAIL}
.cost-table td.num, .breakdown td.num { white-space: nowrap; }
@media (min-width: 901px) { .calc-form { position: sticky; top: 80px; align-self: start; } }
`;

// Calculator chart phase labels: sentence case, normal weight.
const jsOut = JS.map(f => {
  let s = fs.readFileSync(f, "utf8");
  s = s.replace('font-size="10.5" font-weight="700" letter-spacing="0.05em" style="fill:var(--muted)">\' + p.label.toUpperCase() +',
                'font-size="11" font-weight="500" style="fill:var(--muted)">\' + p.label +');
  s = s.replace(/font-weight="(700|800)"/g, 'font-weight="600"');
  return [f, s];
});

// Pages: <style> blocks and style="" attributes, plus two copy fixes.
const COPY = [
  ["Understanding the true cost of pet ownership helps you budget properly and ensure your furry friend gets the best care. From routine vet visits to unexpected emergencies, being prepared makes all the difference.",
   "Food and routine care are predictable. Emergencies are not: one surgery can cost more than a year of everything else. Knowing the range ahead of time lets you set aside the right amount, or decide whether insurance makes sense."],
  ["Multi-year protection, repeated claims, peace of mind", "Multi-year protection, repeated claims, a known monthly cost"],
  ["You value peace of mind and 90% reimbursement across 10+ years", "You want a fixed monthly cost and 90% reimbursement across 10+ years"],
  ["Insurance wins on long-term protection and peace of mind; CareCredit wins on immediate liquidity for uninsured emergencies. Ideal pet owners carry both: insurance as primary safety net, CareCredit as backup for out-of-pocket gaps.",
   "Insurance covers repeated or long-term costs for a fixed premium; CareCredit spreads one uninsured bill over time and charges interest if the promotional balance is not paid off. Some owners use both: insurance for covered conditions, CareCredit for the deductible and exclusions."],
];
function walk(d, out) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (/^(node_modules|\.git|\.claude|docs|audit|scripts|tests|_research|breed_images|\.playwright-mcp)$/.test(e.name)) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, out); else if (e.name.endsWith(".html")) out.push(p);
  }
  return out;
}
const pages = [];
for (const f of walk(ROOT, [])) {
  let s = fs.readFileSync(f, "utf8"); const before = s;
  s = s.replace(/(<style[^>]*>)([\s\S]*?)(<\/style>)/g, (m, a, b, c) => a + polishCss(b) + c);
  s = s.replace(/style="([^"]*)"/g, (m, v) => 'style="' + polishCss(v) + '"');
  for (const [a, b] of COPY) s = s.split(a).join(b);
  if (s !== before) pages.push([f, s]);
}

const left = pages.filter(([, s]) => /furry friend|peace of mind/i.test(s)).map(([f]) => f);
if (left.length) throw new Error("copy left: " + left.join(", "));
console.log("site.css changed:", css !== css0, "| pages changed:", pages.length);
if (!DRY) {
  fs.writeFileSync(CSS, css);
  for (const [f, s] of jsOut) fs.writeFileSync(f, s);
  for (const [f, s] of pages) fs.writeFileSync(f, s);
}
console.log(DRY ? "dry run" : "written");
