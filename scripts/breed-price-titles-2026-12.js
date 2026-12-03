#!/usr/bin/env node
/* breed-price-titles-2026-12.js (one-shot)
   Price-intent titles + descriptions for the remaining main breed pages.

   Why: Search Console shows breed pages are searched as "<breed> price" /
   "how much is a <breed>" (french bulldog price 6,306 impressions, beagles
   price 7,110, labrador dog price 1,090), while the titles read
   "<Breed> Cost & Price (2026) | PetPlanWise". French Bulldog was rewritten by
   hand in ctr-rewrite-2026-11.js; this applies the same pattern to the rest.

   Scope: breeds/<slug>-cost/ and breeds/<slug>-cat-cost/ main pages. Not the
   noindex breed-by-state pages, not breeds/index.html, and not the six pages
   being edited separately (see EXCLUDE).

   Numbers:
     purchase low/high/typical  <- assets/data/csv/breeds.csv (single source of truth)
     yearly + lifetime          <- the page's own lede (parsed, never invented)
   Where the page's own purchase figures differ from the CSV, the CSV is used
   and the page is listed under "page vs CSV disagreements" for follow-up.

   Touches only <title>, og:title, twitter:title, meta description and
   og:description. H1, body copy, widgets and JSON-LD are left alone.

   Every replacement asserts its exact match count and every JSON-LD block is
   re-parsed; if any check fails on any page, nothing is written.
   Usage: node scripts/breed-price-titles-2026-12.js [--dry] */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const DRY = process.argv.includes("--dry");
const YEAR = "2026";
const T_MAX = 60, D_MIN = 140, D_MAX = 158;

const EXCLUDE = new Set(["french-bulldog", "beagle", "labrador-retriever", "siberian-husky", "german-shepherd", "rhodesian-ridgeback"]);

/* Display name where the old title's name is not what people search. */
const NAME = {
  "poodle": "Standard Poodle",
  "bulldog": "English Bulldog",
};
/* Cat breeds whose name alone is ambiguous in a search result. */
const ADD_CAT = new Set(["abyssinian", "bengal", "birman", "burmese", "munchkin", "persian", "ragdoll", "siamese", "sphynx"]);
/* How the animal is usually acquired, where "from a breeder" would be wrong. */
const SOURCE = {
  "domestic-shorthair": "to adopt",
  "mixed-breed": "to adopt",
  "pitbull": "to adopt or buy",
};
/* Closing clause for hand-written pages: each restates that page's own
   description/lede. Tried in order before the generic lifetime clause. */
const CLAUSE = {
  "australian-shepherd": ["Grooming and exercise needs are the biggest variables.", "Grooming and exercise drive the cost."],
  "bulldog": ["Health risks drive the cost.", "Free calculator."],
  "chihuahua": ["Among the lowest-cost popular breeds; dental care is the big variable.", "Dental care is the biggest variable cost."],
  "dachshund": ["IVDD spinal disease is the major lifetime cost risk.", "IVDD spinal disease is the big cost risk."],
  "golden-retriever": ["Cancer risk and grooming are the biggest cost drivers.", "Cancer risk and grooming drive the cost."],
  "maine-coon": ["Long-coat grooming and HCM screening are the big breed costs.", "Grooming and HCM screening add cost."],
  "pitbull": ["Check breed-specific rental and insurance restrictions.", "Check rental and insurance breed restrictions."],
  "poodle": ["Grooming is the largest variable cost.", "Grooming is the big variable."],
  "rottweiler": ["Hip dysplasia, bone cancer, and bloat are the cost drivers.", "Hip dysplasia and bloat drive vet costs."],
};

/* ---------- helpers ---------- */
function parseCsvLine(l) {
  const o = []; let c = "", q = false;
  for (let i = 0; i < l.length; i++) {
    const ch = l[i];
    if (ch === '"') { if (q && l[i + 1] === '"') { c += '"'; i++; } else q = !q; continue; }
    if (ch === "," && !q) { o.push(c); c = ""; continue; }
    c += ch;
  }
  o.push(c); return o;
}
const usd = (n) => "$" + Number(n).toLocaleString("en-US");
const num = (s) => Number(String(s).replace(/[$,]/g, ""));
const strip = (s) => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const count = (h, s) => h.split(s).length - 1;
const article = (name) => (/^[AEIOU]/i.test(name) ? "an" : "a");

/* ---------- data ---------- */
const csvLines = fs.readFileSync(path.join(ROOT, "assets/data/csv/breeds.csv"), "utf8").split(/\r?\n/).filter(Boolean);
const HEAD = parseCsvLine(csvLines[0]);
const CSV = {};
for (const l of csvLines.slice(1)) { const r = parseCsvLine(l); const o = {}; HEAD.forEach((k, i) => (o[k] = r[i])); CSV[o.slug] = o; }

const errors = [];
const disagreements = [];
const skipped = [];
const rows = [];
const out = {};

const dirs = fs.readdirSync(path.join(ROOT, "breeds"), { withFileTypes: true })
  .filter((d) => d.isDirectory() && /-cost$/.test(d.name)).map((d) => d.name).sort();

for (const dir of dirs) {
  // CSV slug: "<slug>-cost", or "<slug>-cat-cost" for the 8 legacy cat breeds
  let slug = dir.replace(/-cost$/, "");
  if (!CSV[slug] && /-cat$/.test(slug) && CSV[slug.replace(/-cat$/, "")]) slug = slug.replace(/-cat$/, "");
  if (EXCLUDE.has(slug)) { skipped.push(dir + " (excluded: edited separately)"); continue; }
  const rel = "breeds/" + dir + "/index.html";
  const err = (m) => errors.push(rel + ": " + m);
  const row = CSV[slug];
  if (!row) { err("no breeds.csv row for slug " + slug); continue; }
  let h = fs.readFileSync(path.join(ROOT, rel), "utf8");
  if (/<meta name="robots" content="[^"]*noindex/.test(h)) { skipped.push(dir + " (noindex)"); continue; }

  const low = Number(row.purchase_low), typ = Number(row.purchase_typical), high = Number(row.purchase_high);
  if (![low, typ, high].every(Number.isFinite) || !(low <= typ && typ <= high) || high <= 0) { err("bad purchase figures in CSV"); continue; }
  const RANGE = usd(low) + "–" + usd(high);

  /* --- current head values --- */
  const tm = h.match(/<title>(.*?) Cost &amp; Price \(2026\) \| PetPlanWise<\/title>/);
  if (!tm) { err("title is not in the expected '<Breed> Cost &amp; Price (2026) | PetPlanWise' form"); continue; }
  const oldName = tm[1];
  const oldTitleAmp = oldName + " Cost &amp; Price (2026) | PetPlanWise";
  const oldTitleRaw = oldName + " Cost & Price (2026) | PetPlanWise";
  const dm = h.match(/<meta name="description" content="([^"]*)"/);
  const om = h.match(/<meta property="og:description" content="([^"]*)"/);
  if (!dm || !om) { err("meta description / og:description not found"); continue; }
  if (dm[1] !== om[1]) { err("meta description and og:description differ"); continue; }
  if (/<meta name="twitter:description"/.test(h)) { err("unexpected twitter:description"); continue; }
  // og:title / twitter:title normally mirror <title>; one page (Pit Bull) carries a longer name there
  const ogT = h.match(/<meta property="og:title" content="([^"]*)"/);
  const twT = h.match(/<meta name="twitter:title" content="([^"]*)"/);
  if (!ogT || !twT) { err("og:title / twitter:title not found"); continue; }
  if (!/ Cost &amp; Price \(2026\) \| PetPlanWise$/.test(ogT[1]) || !/ Cost & Price \(2026\) \| PetPlanWise$/.test(twT[1])) { err("og:title / twitter:title not in the expected form"); continue; }
  if (h.includes('"headline":"' + oldTitleRaw) || h.includes('"name":"' + oldTitleRaw)) { err("JSON-LD carries the old title (not handled)"); continue; }
  const oldDesc = dm[1];

  /* --- names --- */
  let name = NAME[slug] || oldName;
  if (ADD_CAT.has(slug)) { if (row.species !== "cat") { err("ADD_CAT on a non-cat"); continue; } name += " Cat"; }
  // in the question, "cat"/"dog" is a common noun unless it is part of the breed name
  const LOWER_NOUN = { "savannah-cat": "Savannah cat", "siberian-cat": "Siberian cat", "mixed-breed": "mixed-breed dog" };
  const qName = LOWER_NOUN[slug] || (ADD_CAT.has(slug) ? name.replace(/ Cat$/, " cat") : name);

  /* --- cross-check the page's own purchase figures against the CSV --- */
  const ledeM = h.match(/<p class="lede prose">([\s\S]*?)<\/p>/);
  if (!ledeM) { err("lede not found"); continue; }
  const lede = strip(ledeM[1]);
  const text = strip(h.replace(/<script[\s\S]*?<\/script>/g, " "));
  const diff = [];
  const chip = h.match(/Price: \$([\d,]+)–\$([\d,]+)/);
  const chipAdopt = h.match(/Price: \$([\d,]+) \(adopt\)/); // adoption-first pages show the typical fee
  if (!chip && !chipAdopt) { err("price chip not found"); continue; }
  if (chip && (num(chip[1]) !== low || num(chip[2]) !== high)) diff.push("price chip $" + chip[1] + "–$" + chip[2]);
  if (!chip && num(chipAdopt[1]) !== typ) diff.push("price chip $" + chipAdopt[1] + " (adopt)");
  const tr = h.match(/<td>Purchase \/ adoption<\/td><td class="num">\$([\d,]+)<\/td><td class="num">\$([\d,]+)<\/td><td class="num">\$([\d,]+)<\/td>/);
  if (tr && (num(tr[1]) !== low || num(tr[2]) !== typ || num(tr[3]) !== high)) diff.push("cost table purchase row $" + tr[1] + " / $" + tr[2] + " / $" + tr[3]);
  const lp = lede.match(/(?:Purchase: |cost )\$([\d,]+)–\$([\d,]+)(?=\.| to buy)/);
  if (lp && (num(lp[1]) !== low || num(lp[2]) !== high)) diff.push("lede purchase $" + lp[1] + "–$" + lp[2]);
  const lt = lede.match(/cost \$([\d,]+) from a breeder/);
  if (lt && num(lt[1]) !== typ) diff.push("lede typical $" + lt[1]);
  const dp = oldDesc.match(/price: \$([\d,]+)–\$([\d,]+)/);
  if (dp && (num(dp[1]) !== low || num(dp[2]) !== high)) diff.push("old description price $" + dp[1] + "–$" + dp[2]);
  for (const m of text.matchAll(/(?:Purchase: |cost |including an? )\$([\d,]+)(?:–\$([\d,]+))? (?:from a breeder|to purchase|to buy|purchase price)/g)) {
    const bad = m[2] ? (num(m[1]) !== low || num(m[2]) !== high) : num(m[1]) !== typ;
    const d = "body text \"" + m[0] + "\"";
    if (bad && !diff.includes(d) && !(lt && m[0].includes("$" + lt[1] + " from a breeder")) && !(lp && m[0].includes("$" + lp[1] + "–$" + lp[2]))) diff.push(d);
  }
  if (diff.length) disagreements.push(dir + " — CSV " + usd(low) + " / " + usd(typ) + " / " + usd(high) + " (used); page shows: " + diff.join("; "));

  /* --- yearly cost, from the page's own lede --- */
  let yearly;
  const yr = lede.match(/\$([\d,]+)–\$([\d,]+)(\+?)\s*(?:per year|\/year)/) || lede.match(/Annual(?: cost)?: \$([\d,]+)–\$([\d,]+)(\+?)/);
  const ys = lede.match(/\$([\d,]+)\/year/) || lede.match(/Annual: \$([\d,]+)\./);
  if (yr) yearly = "$" + yr[1] + "–$" + yr[2] + yr[3];
  else if (ys) yearly = "about $" + ys[1];
  else { err("could not parse a yearly cost from the lede: " + lede); continue; }

  /* --- lifetime clause, from the page's own lede --- */
  const generic = [];
  const lm = lede.match(/lifetime[^$.]{0,30}(\$[\d,]+–\$[\d,]+\+?)/i) || lede.match(/and (\$[\d,]+(?:–\$[\d,]+)?) over an? \d+-year/);
  if (lm) {
    // [^$.] above keeps the match inside one sentence (never the purchase range that follows "lifetime cost.")
    const single = !lm[1].includes("–");
    const LT = single ? "about " + lm[1] : lm[1];
    const after = lede.slice(lede.indexOf(lm[1]) + lm[1].length, lede.indexOf(lm[1]) + lm[1].length + 40);
    const ym = after.match(/^ (?:over|across) (?:a |an |~)?(\d+(?:–\d+)?)[ -]years?/);
    const yrs = ym ? (ym[1].includes("–") || single ? "over " + ym[1] + " years" : "over about " + ym[1] + " years") : null;
    if (yrs) generic.push("Lifetime cost: " + LT + " " + yrs + ".", "Lifetime: " + LT + " " + yrs + ".", "Lifetime cost: " + LT + " " + yrs + ". Free calculator.");
    generic.push("Lifetime cost: " + LT + ". Free calculator.", "Lifetime cost: " + LT + ".", "Lifetime: " + LT + ".", "Lifetime: " + LT + ". Free calculator.");
  }
  generic.push("Free cost calculator.", "Full cost breakdown and free calculator.");
  if (!/data-calculator=/.test(h)) { err("no calculator widget on page (description mentions one)"); continue; }

  /* --- build title --- */
  const titles = [
    name + " Price (" + YEAR + "): " + RANGE + " + Yearly Costs",
    name + " Price (" + YEAR + "): " + RANGE,
    name + " Price: " + RANGE + " (" + YEAR + ")",
  ];
  const title = titles.find((t) => t.length <= T_MAX);
  if (!title) { err("no title variant fits " + T_MAX + " chars: " + titles[2]); continue; }
  if (/[&<>"]/.test(title)) { err("title needs HTML escaping: " + title); continue; }

  /* --- build description --- */
  const base = "How much is " + article(qName) + " " + qName + "? " + RANGE + " " + (SOURCE[slug] || "from a breeder") +
    " (about " + usd(typ) + " typical), then " + yearly + " a year to own.";
  const desc = [...(CLAUSE[slug] || []), ...generic].map((c) => base + " " + c).find((d) => d.length >= D_MIN && d.length <= D_MAX);
  if (!desc) { err("no description variant lands in " + D_MIN + "–" + D_MAX + " chars; base is " + base.length + ": " + base); continue; }
  if (/[&<>"]/.test(desc)) { err("description needs HTML escaping: " + desc); continue; }

  /* --- apply, asserting exact match counts --- */
  const edits = [
    ["<title>" + oldTitleAmp + "</title>", "<title>" + title + "</title>", 1],
    ['<meta property="og:title" content="' + ogT[1] + '"', '<meta property="og:title" content="' + title + '"', 1],
    ['<meta name="twitter:title" content="' + twT[1] + '"', '<meta name="twitter:title" content="' + title + '"', 1],
    ['<meta name="description" content="' + oldDesc + '"', '<meta name="description" content="' + desc + '"', 1],
    ['<meta property="og:description" content="' + oldDesc + '"', '<meta property="og:description" content="' + desc + '"', 1],
  ];
  const before = h;
  let ok = true;
  for (const [a, b, n] of edits) {
    const got = count(h, a);
    if (got !== n) { err("expected " + n + "x, found " + got + "x: " + a.slice(0, 90)); ok = false; continue; }
    h = h.split(a).join(b);
  }
  if (!ok) continue;
  if (h.includes(" Cost &amp; Price (2026) | PetPlanWise") || h.includes(" Cost & Price (2026) | PetPlanWise")) { err("old title still present after edits"); continue; }
  // only the 5 head lines may differ, and line endings must be untouched
  const A = before.split("\n"), B = h.split("\n");
  if (A.length !== B.length) { err("line count changed"); continue; }
  const changed = A.filter((l, i) => l !== B[i]).length;
  if (changed !== 5) { err("expected 5 changed lines, got " + changed); continue; }
  if (count(before, "\r\n") !== count(h, "\r\n")) { err("line endings changed"); continue; }
  for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(m[1]); } catch (e) { err("JSON-LD does not parse: " + e.message); ok = false; }
  }
  if (!ok) continue;

  out[rel] = h;
  rows.push({ slug: dir, title, tlen: title.length, dlen: desc.length, desc });
}

/* ---------- report ---------- */
if (errors.length) { console.error("ABORTED — no files written:\n  " + errors.join("\n  ")); process.exit(1); }

const w = Math.max(...rows.map((r) => r.slug.length));
console.log("slug".padEnd(w) + "  T   D    title");
for (const r of rows) console.log(r.slug.padEnd(w) + "  " + String(r.tlen).padStart(2) + "  " + r.dlen + "  " + r.title);
console.log("\ndescriptions:");
for (const r of rows) console.log("  " + r.slug + "\n    " + r.desc);
console.log("\nskipped (" + skipped.length + "):\n  " + skipped.join("\n  "));
console.log("\npage vs CSV disagreements (" + disagreements.length + ") — CSV used in title/description:\n  " + (disagreements.join("\n  ") || "none"));

if (DRY) { console.log("\n--dry: " + rows.length + " pages validated, nothing written."); process.exit(0); }
for (const [rel, h] of Object.entries(out)) fs.writeFileSync(path.join(ROOT, rel), h, "utf8");
console.log("\nwrote " + Object.keys(out).length + " pages.");
