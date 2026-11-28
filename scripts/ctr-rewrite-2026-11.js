#!/usr/bin/env node
/* ctr-rewrite-2026-11.js (one-shot)
   Click-through-rate rewrite for the 5 pages with the largest gap between
   impressions and clicks in Google Search Console (Aug–Nov 2026):

     page                      3-mo impressions  what people actually search
     vet-costs-by-state        ~90,600           "how much are vet bills", "vet visit cost"
                                                 (only ~99 impressions were state queries)
     pet-surgery-cost          ~40,000           "cat surgery cost", "dog surgery cost"
     french-bulldog-cost       ~35,000           "french bulldog price", "how much is a french bulldog"
     cat-x-ray-cost            ~4,000            "how much is a cat xray"
     cat-bloodwork-cost        ~5,000            "how much is blood work for a cat"

   Each page gets a title + description that answers the query with the page's
   own numbers, plus (where the page didn't already) a lede/FAQ that states the
   answer up front. Also fixes two accuracy bugs found while checking numbers:
     - cat-x-ray-cost said a chest series is $200–$450; its own table says $200–$600.
     - french-bulldog-cost had a FAQ in schema that wasn't visible on the page.

   Every replacement asserts the exact number of matches before anything is
   written; if any check fails, no file is touched. */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const DRY = process.argv.includes("--dry");

const plan = []; // { file, edits: [[old, new, expectedCount]] }
const errors = [];
const rendered = (s) => s.replace(/&amp;/g, "&");

function page(rel, edits) { plan.push({ rel, edits }); }

/* ---------- 1. vet-costs-by-state ---------- */
const VET_T_OLD = "Vet Costs by State (2026): All 50 States Compared";
const VET_T = "How Much Is a Vet Visit? $150 Average, All 50 States (2026)";
const VET_D_OLD1 = "Vet costs vary up to 50% by state. Compare routine, emergency, and annual vet costs across all 50 states + D.C. — sortable, sourced table.";
const VET_D_OLD2 = "Vet visit costs vary up to 50% by state. Compare routine exam, emergency, and annual vet costs across all 50 states + D.C. — sortable table, sourced data, free to cite.";
const VET_D = "A routine vet visit costs about $150 in the U.S. ($80–$300), an ER exam about $200, and routine care about $300 a year for a dog. Compare all 50 states.";
const VET_Q1 = "How much does a vet visit cost?";
const VET_A1 = "A routine vet exam costs about $150 in the U.S., with a typical range of $80–$300 depending on the clinic and where you live. An after-hours emergency exam averages about $200 before any tests or treatment. Find your state in the table above for a local estimate.";
const VET_Q2 = "How much are vet bills for a dog?";
const VET_A2 = "Routine care for a healthy dog runs about $300 a year. Illness and emergencies cost more: an ER exam alone averages about $200 before diagnostics, and treatment can reach the thousands. The vet bill calculator prices specific procedures for your state.";
const VET_A2_HTML = "Routine care for a healthy dog runs about $300 a year. Illness and emergencies cost more: an ER exam alone averages about $200 before diagnostics, and treatment can reach the thousands. The <a href=\"/vet-bill-calculator/\">vet bill calculator</a> prices specific procedures for your state.";
const VET_LEDE_OLD = "<p class=\"lede prose\">Veterinary prices vary by roughly <strong>50%</strong> across the U.S. The national benchmarks are $150 for a routine exam, $200 for an after-hours ER exam, and about $300/year in routine vet care for a dog — but the same visit costs <strong>$200</strong> typical in Washington, D.C. and <strong>$130</strong> in Mississippi.";
const VET_LEDE = "<p class=\"lede prose\">A routine vet visit costs about <strong>$150</strong> in the U.S. (typically $80–$300), an after-hours ER exam about <strong>$200</strong>, and routine care for a dog about <strong>$300 a year</strong>. Prices vary by roughly 50% across states: the same visit costs <strong>$200</strong> typical in Washington, D.C. and <strong>$130</strong> in Mississippi.";
page("guides/vet-costs-by-state/index.html", [
  ["<title>" + VET_T_OLD + " | PetPlanWise</title>", "<title>" + VET_T + "</title>", 1],
  ["content=\"" + VET_T_OLD + "\"", "content=\"" + VET_T + "\"", 2],          // og:title + twitter:title
  ["\"headline\":\"" + VET_T_OLD + "\"", "\"headline\":\"" + VET_T + "\"", 1],
  ["content=\"" + VET_D_OLD1 + "\"", "content=\"" + VET_D + "\"", 1],         // meta description
  ["content=\"" + VET_D_OLD2 + "\"", "content=\"" + VET_D + "\"", 1],         // og:description
  ["<h1>Vet costs by state: all 50 states compared</h1>", "<h1>How much does a vet visit cost? Averages for all 50 states</h1>", 1],
  [VET_LEDE_OLD, VET_LEDE, 1],
  ["\"@type\":\"FAQPage\",\"mainEntity\":[",
   "\"@type\":\"FAQPage\",\"mainEntity\":[" +
     "{\"@type\":\"Question\",\"name\":\"" + VET_Q1 + "\",\"acceptedAnswer\":{\"@type\":\"Answer\",\"text\":\"" + VET_A1 + "\"}}," +
     "{\"@type\":\"Question\",\"name\":\"" + VET_Q2 + "\",\"acceptedAnswer\":{\"@type\":\"Answer\",\"text\":\"" + VET_A2 + "\"}},", 1],
  ["<div class=\"faq\" style=\"max-width: var(--readw)\">\n",
   "<div class=\"faq\" style=\"max-width: var(--readw)\">\n" +
     "      <details><summary>" + VET_Q1 + "</summary><p>" + VET_A1 + "</p></details>\n" +
     "      <details><summary>" + VET_Q2 + "</summary><p>" + VET_A2_HTML + "</p></details>\n", 1],
]);

/* ---------- 2. french-bulldog-cost ---------- */
const FB_T = "French Bulldog Price (2026): $1,500–$8,000 + Yearly Costs";
const FB_D_OLD = "French Bulldogs cost $1,500–$8,000 to buy and $2,500–$5,500 per year to own, largely because of brachycephalic health risks. Full breakdown. Typical French…";
const FB_D = "How much is a French Bulldog? $1,500–$8,000 from a breeder (about $3,500 typical), then $2,500–$5,500 a year to own. Why Frenchies cost more and how to save.";
const FB_A = "Purchase: $1,500–$8,000 from a breeder (about $3,500 typical). Annual cost: $2,500–$5,500. Lifetime cost is typically $30,000–$60,000+ because of brachycephalic health issues.";
page("breeds/french-bulldog-cost/index.html", [
  ["<title>French Bulldog Cost &amp; Price (2026) | PetPlanWise</title>", "<title>" + FB_T + "</title>", 1],
  ["content=\"French Bulldog Cost &amp; Price (2026) | PetPlanWise\"", "content=\"" + FB_T + "\"", 1], // og:title
  ["content=\"French Bulldog Cost & Price (2026) | PetPlanWise\"", "content=\"" + FB_T + "\"", 1],     // twitter:title
  ["content=\"" + FB_D_OLD + "\"", "content=\"" + FB_D + "\"", 2],            // meta + og description
  ["<h1>French Bulldog cost calculator</h1>", "<h1>French Bulldog price &amp; cost calculator</h1>", 1],
  ["Purchase: <strong>$1,500–$8,000</strong>. Annual:", "Purchase: <strong>$1,500–$8,000</strong> from a breeder (about $3,500 typical). Annual:", 1],
  ["\"text\":\"Purchase: $1,500–$8,000 from a breeder. Annual cost: $2,500–$5,500. Lifetime cost is typically $30,000–$60,000+ because of brachycephalic health issues.\"",
   "\"text\":\"" + FB_A + "\"", 1],
  // the schema FAQ question was not visible on the page — add it as the first visible FAQ
  ["<details><summary>Why are Frenchies so expensive to buy?</summary>",
   "<details><summary>How much does a French Bulldog cost?</summary><p>" + FB_A + "</p></details>\n        <details><summary>Why are Frenchies so expensive to buy?</summary>", 1],
]);

/* ---------- 3. pet-surgery-cost ---------- */
const PS_T_AMP = "Dog &amp; Cat Surgery Cost (2026): 10 Common Surgeries Priced";
const PS_T_RAW = "Dog & Cat Surgery Cost (2026): 10 Common Surgeries Priced";
const PS_D_OLD1 = "Pet surgery runs $150–$700 for a spay/neuter up to $2,000–$7,500 for ACL or bloat repair. Common dog & cat surgery prices and what drives the bill.";
const PS_D_OLD2 = "Pet surgery costs $150–$700 for a spay/neuter up to $2,000–$7,500 for ACL repair or emergency bloat surgery. Common dog and cat surgery prices, what drives the bill, and insurance.";
const PS_D = "How much does dog or cat surgery cost? Cat: $100–$500 spay to $1,500–$4,000 urinary blockage. Dog: $150–$700 spay to $2,500–$7,500 bloat. Full price table.";
const PS_QD = "How much does dog surgery cost?";
const PS_AD = "Dog spay/neuter runs $150–$700, mass or tumor removal $300–$2,500, foreign-object (GI) surgery $1,500–$5,000, ACL/TPLO repair $2,000–$5,000, and emergency bloat (GDV) surgery $2,500–$7,500. Emergency and after-hours surgery runs at the high end.";
page("guides/pet-surgery-cost/index.html", [
  ["<title>Pet Surgery Cost: Dogs &amp; Cats (2026 Price Ranges)</title>", "<title>" + PS_T_AMP + "</title>", 1],
  ["content=\"Pet Surgery Cost: Dogs &amp; Cats (2026 Price Ranges)\"", "content=\"" + PS_T_AMP + "\"", 1],
  ["content=\"Pet Surgery Cost: Dogs & Cats (2026 Price Ranges)\"", "content=\"" + PS_T_RAW + "\"", 1],
  ["\"headline\":\"Pet Surgery Cost: Dogs & Cats (2026 Price Ranges)\"", "\"headline\":\"" + PS_T_RAW + "\"", 1],
  ["content=\"" + PS_D_OLD1 + "\"", "content=\"" + PS_D + "\"", 1],
  ["content=\"" + PS_D_OLD2 + "\"", "content=\"" + PS_D + "\"", 1],
  ["<h1>How much does pet surgery cost?</h1>", "<h1>How much does dog or cat surgery cost?</h1>", 1],
  ["<p class=\"lede prose\">Pet surgery ranges from <strong>$150–$700</strong> for a routine spay or neuter to <strong>$2,000–$7,500</strong> for orthopedic repairs or emergency bloat surgery. The price bundles",
   "<p class=\"lede prose\">Dog and cat surgery ranges from <strong>$100–$700</strong> for a routine spay or neuter to <strong>$2,000–$7,500</strong> for orthopedic repairs or emergency bloat surgery. For cats, the most common major surgery, a urinary-blockage (PU) repair, runs <strong>$1,500–$4,000</strong>; for dogs, ACL (TPLO) repair runs <strong>$2,000–$5,000</strong>. The price bundles", 1],
  ["Emergency surgery is always at the higher end because of after-hours fees and intensive monitoring.\"}},",
   "Emergency surgery is always at the higher end because of after-hours fees and intensive monitoring.\"}},{\"@type\":\"Question\",\"name\":\"" + PS_QD + "\",\"acceptedAnswer\":{\"@type\":\"Answer\",\"text\":\"" + PS_AD + "\"}},", 1],
  ["ACL repair $2,000–$4,000. Emergencies run higher.</p></details>",
   "ACL repair $2,000–$4,000. Emergencies run higher.</p></details>\n        <details><summary>" + PS_QD + "</summary><p>" + PS_AD + "</p></details>", 1],
]);

/* ---------- 4. cat-x-ray-cost ---------- */
const XR_T_OLD = "How Much Does a Cat X-Ray Cost? (2026)";
const XR_T = "How Much Is a Cat X-Ray? $100–$400 per Region (2026)";
const XR_D_OLD = "A cat X-ray costs $100–$400 per region in general practice; sedation adds $80–$250. ER vs GP pricing, chest X-rays, with vs. without insurance, and ways";
const XR_D = "A cat X-ray costs $100–$400 per region at a regular vet; sedation adds $80–$250 and a two-view chest series runs $200–$600. ER prices and insurance explained.";
page("guides/cat-x-ray-cost/index.html", [
  ["<title>" + XR_T_OLD + "</title>", "<title>" + XR_T + "</title>", 1],
  ["content=\"" + XR_T_OLD + "\"", "content=\"" + XR_T + "\"", 2],
  ["\"headline\":\"" + XR_T_OLD + "\"", "\"headline\":\"" + XR_T + "\"", 1],
  ["content=\"" + XR_D_OLD + "\"", "content=\"" + XR_D + "\"", 2],
  // accuracy: chest series is $200–$600 in this page's own table (was $200–$450 in prose/FAQ)
  // (5 = lede + 2 visible FAQ answers + 2 FAQ-schema answers, all the chest series)
  ["$200–$450", "$200–$600", 5],
]);

/* ---------- 5. cat-bloodwork-cost ---------- */
const BW_T_OLD = "How Much Does Cat Bloodwork Cost? (2026)";
const BW_T = "How Much Is Bloodwork for a Cat? $80–$400 (2026)";
const BW_D_OLD = "Cat bloodwork costs $80–$400 by panel: CBC, chemistry, thyroid, SDMA, and senior wellness packages. Costs with vs. without insurance, how often cats need it";
const BW_D = "Cat bloodwork costs $80–$400. A CBC runs $80–$220, a chemistry panel $130–$380, and a senior wellness panel $180–$400 plus the exam fee. Insurance and timing.";
page("guides/cat-bloodwork-cost/index.html", [
  ["<title>" + BW_T_OLD + "</title>", "<title>" + BW_T + "</title>", 1],
  ["content=\"" + BW_T_OLD + "\"", "content=\"" + BW_T + "\"", 2],
  ["\"headline\":\"" + BW_T_OLD + "\"", "\"headline\":\"" + BW_T + "\"", 1],
  ["content=\"" + BW_D_OLD + "\"", "content=\"" + BW_D + "\"", 2],
]);

/* ---------- length checks (rendered) ---------- */
for (const [t] of [[VET_T], [FB_T], [PS_T_RAW], [XR_T], [BW_T]])
  if (rendered(t).length > 60) errors.push("title too long (" + rendered(t).length + "): " + t);
for (const d of [VET_D, FB_D, PS_D, XR_D, BW_D])
  if (d.length > 160) errors.push("description too long (" + d.length + "): " + d);

/* ---------- apply ---------- */
const out = {};
for (const { rel, edits } of plan) {
  let h = fs.readFileSync(path.join(ROOT, rel), "utf8");
  for (const [a, b, n] of edits) {
    const got = h.split(a).length - 1;
    if (got !== n) { errors.push(rel + ": expected " + n + "x, found " + got + "x: " + a.slice(0, 90)); continue; }
    h = h.split(a).join(b);
  }
  // every JSON-LD block must still parse
  for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(m[1]); } catch (e) { errors.push(rel + ": JSON-LD broken: " + e.message); }
  }
  out[rel] = h;
}
if (errors.length) { console.error("ABORTED — no files written:\n  " + errors.join("\n  ")); process.exit(1); }

console.log("titles / descriptions (rendered length):");
for (const t of [VET_T, FB_T, PS_T_RAW, XR_T, BW_T]) console.log("  T " + rendered(t).length + "  " + rendered(t));
for (const d of [VET_D, FB_D, PS_D, XR_D, BW_D]) console.log("  D " + d.length + "  " + d);
if (DRY) { console.log("\n--dry: all " + plan.length + " pages validated, nothing written."); process.exit(0); }
for (const [rel, h] of Object.entries(out)) fs.writeFileSync(path.join(ROOT, rel), h, "utf8");
console.log("\nwrote " + Object.keys(out).length + " pages.");
