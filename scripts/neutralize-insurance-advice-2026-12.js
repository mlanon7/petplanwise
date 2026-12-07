#!/usr/bin/env node
/* Insurance copy cleanup before any paid insurer link goes live.
   1. Breed FAQs stop recommending insurance ("Highly recommended", "Yes —
      strongly recommended") and stop claiming breeds "qualify for
      breed-specific rates". Answers state NAPHIA average premiums (read from
      insurance-monthly-premium.csv) and the pre-existing-condition rule.
   2. Lemonade vs Embrace: only facts the insurers' own pages state (checked
      2026-12-06); unverified rows (annual limit, wellness price, 0-day
      accident wait, claim speeds) removed or corrected. The page is never an
      offer slot: Lemonade's partner terms bar partners from recommending an
      insurer, and a paid link on a two-insurer comparison would do that.
   3. CareCredit guide: claim-speed claim replaced with insurer-stated figures.
   Every replacement is applied to the whole file (visible FAQ + FAQPage
   JSON-LD), and the visible count must equal the JSON count.
   Idempotent.  Usage: node scripts/neutralize-insurance-advice-2026-12.js */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const rd = f => fs.readFileSync(path.join(ROOT, f), "utf8");

const prem = {};
rd("assets/data/csv/insurance-monthly-premium.csv").trim().split(/\r?\n/).slice(1).forEach(l => {
  const [sp, st, lo, ty, hi] = l.split(","); if (st === "adult") prem[sp] = { lo, ty, hi };
});
// NAPHIA 2026 highlights: 2025 average accident-and-illness premium per year (all ages; NAPHIA publishes no per-age table)
const NAPHIA_AVG = { dog: 836, cat: 435 };
const avg = sp => `NAPHIA's 2026 report puts the average ${sp} accident-and-illness premium at $${NAPHIA_AVG[sp]} a year, about $${Math.round(NAPHIA_AVG[sp] / 12)} a month; our planning range for an adult ${sp} is $${prem[sp].lo}–$${prem[sp].hi} a month`;
const PREEX = "Anything that shows signs before coverage starts is excluded, so enrolling young keeps more of the breed's risks covered.";

let changed = 0;
function edit(rel, pairs) {
  const f = path.join(ROOT, rel); let s = fs.readFileSync(f, "utf8"); const before = s;
  for (const [a, b] of pairs) {
    if (a instanceof RegExp) { s = s.replace(a, b); continue; }
    if (!s.includes(a)) { if (b && s.includes(b)) continue; throw new Error(rel + ": anchor not found: " + a.slice(0, 70)); }
    s = s.split(a).join(b);
  }
  if (s !== before) { fs.writeFileSync(f, s); changed++; }
}

// --- 1a. "often qualify for breed-specific rates" template (dog and cat breed pages)
const TEMPLATE = /Pet insurance premiums vary, but [^<"]+? often qualify for breed-specific rates\. Early enrollment typically offers lower premiums and better coverage options\./g;
// --- 1b. legacy cat pages
const CAT = {
  bengal: "Highly recommended; premiums $18–28/month; cheaper than HCM treatment costs.|HCM, a heart disease, is the main breed risk.",
  sphynx: "Highly recommended; $20–35/month typical due to breed-specific care and HCM risk.|HCM and skin problems are the main breed risks.",
  "scottish-fold": "Strongly recommended; $15–28/month. Breed-specific joint disease often becomes costly.|The joint disease linked to the folded ears is the main breed risk and can show early.",
  persian: "Worth insuring; premiums typically $20–35/month due to breed-specific risks.|Breathing, eye and polycystic kidney problems are the main breed risks.",
  "british-shorthair": "Worthwhile to insure; premiums $15–25/month; saves thousands on disease treatment.|HCM and polycystic kidney disease are the main breed risks.",
  ragdoll: "Moderately insurable if HCM-screened; premiums typically $15–25/month.|HCM is the main breed risk; kittens from screened parents carry less of it.",
  siamese: "Generally inexpensive to insure; $10–18/month typical for lower-risk coverage.|Dental and respiratory problems are the most common breed issues.",
  "maine-coon": "Slightly above average for cats due to HCM and hip risk.|HCM and hip dysplasia are the main breed risks.",
};
const walk = (d, out = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (/^(node_modules|\.git|\.claude|docs|audit|scripts|tests|_research)$/.test(e.name)) continue; const p = path.join(d, e.name); e.isDirectory() ? walk(p, out) : e.name === "index.html" && out.push(p); } return out; };
let tpl = 0, strong = 0;
for (const f of walk(path.join(ROOT, "breeds"))) {
  const rel = path.relative(ROOT, f).replace(/\\/g, "/"); let s = fs.readFileSync(f, "utf8"); const before = s;
  const sp = /data-calculator="cat"|-cat-cost\/|"species":"cat"/.test(s) || /\/(abyssinian|american-shorthair|munchkin|norwegian-forest-cat|russian-blue|savannah-cat|domestic-shorthair)-cost/.test(rel) ? "cat" : "dog";
  s = s.replace(TEMPLATE, () => { tpl++; return `Premiums depend on age, breed and ZIP code. ${avg(sp)}. ${PREEX}`; });
  // breed x state template: recommendation -> conditional
  s = s.replace(/Yes — strongly recommended\. ([^<"]+?) has elevated breed-specific health risks, and a single major event often pays back years of premium\./g,
    (_, b) => { strong++; return `Often worth it. ${b} has elevated breed-specific health risks, and one major event can cost more than several years of premiums. Model both paths with the Insurance vs Savings calculator.`; });
  const m = rel.match(/^breeds\/([a-z-]+)-cat-cost\//);
  if (m && CAT[m[1]]) { const [old, why] = CAT[m[1]].split("|"); s = s.split(old).join(`Premiums depend on age and ZIP code as well as breed. ${avg("cat")}. ${why} ${PREEX}`); }
  // "Insurance fit" paragraphs: the template claimed cardiac risk for every breed; the rest overstate or are wrong (grooming is not covered)
  s = s.replace(/([A-Z][^<>]*?) often benefit from pet insurance given documented health risks in the breed\. Early enrollment locks in coverage before conditions develop, especially for joint issues and cardiac concerns common to the line\./g,
    "$1 have breed-linked health risks that can lead to large bills. Insurance covers only conditions that start after the policy does, so if you plan to insure, enrolling young matters. Compare it with saving in the Insurance vs Savings calculator.");
  const NOPRE = "Insurance excludes anything with signs before the policy starts, so if you plan to insure, enroll as a kitten.";
  for (const [a, b] of [
    ["Critical to insure; HCM screening at purchase helps secure coverage and fair premiums.", "HCM, a heart disease, is the main breed risk. " + NOPRE],
    ["Good candidate—HCM screening at purchase helps prevent denial claims.", "HCM, a heart disease, is the main breed risk. " + NOPRE],
    ["Higher claims risk; insurance premiums may be higher but worthwhile given grooming costs.", "Breathing, eye and kidney problems are the main breed risks. Routine grooming is not covered by insurance."],
    ["Insurance critical; covers arthritis treatments and ear-related issues common in breed.", "The joint disease linked to the folded ears is the main breed risk and can show early. " + NOPRE],
    ["Insurance valuable; screening history helps secure better rates and avoid denials.", "HCM and polycystic kidney disease are the main breed risks. " + NOPRE],
    ["Lower-risk breed; basic accident/illness coverage is sufficient and affordable.", "Dental and respiratory problems are the most common breed issues. For a lower-risk breed, compare insurance with a dedicated savings fund."],
    ["Strongly recommended; unusual breed with higher vet costs and environmental needs.", "Skin care and heart screening add to routine vet costs; routine skin care is not covered by insurance. " + NOPRE],
    ["Insurance is strongly recommended for Savannahs given purchase investment and HCM risk.", "HCM is the main breed risk for Savannahs."],
    ["Insurance is a smart fit for Malinois given joint and seizure risks.", "Joint problems and seizures are the main breed risks for Malinois, so insurance is worth modeling."],
    ["Strong — orthopedic risk is high enough that policies usually pay back.", "Orthopedic risk is high in the breed."],
  ]) s = s.split(a).join(b);
  if (s !== before) { fs.writeFileSync(f, s); changed++; }
}
edit("breeds/french-bulldog-cost/index.html", [[/Yes — one of the stronger cases for insurance among popular breeds\. Insure as a young puppy\./g,
  "It is one of the stronger cases among popular breeds, because airway, spine and skin problems are common and costly. If you plan to insure, enroll as a young puppy, before any of those become pre-existing."]]);
edit("breeds/german-shepherd-cost/index.html", [[/Yes — orthopedic risk makes the math favorable\./g, "Often, because hip, elbow and spine problems are common in the breed."], [/ Insure young, before any joint diagnosis\./g, " If you plan to insure, enroll young, before any joint diagnosis."]]);

// --- 2. Lemonade vs Embrace
edit("guides/lemonade-vs-embrace-pet-insurance/index.html", [
  ["Lemonade is the budget pick (app-first; preventative care is sold as an optional package). Embrace is pricier but offers an optional wellness add-on and a healthy-pet diminishing deductible (drops $50 each year without claims).",
   "Lemonade's quoted range is lower, and it sells preventative care as an optional package. Embrace's range is higher; it has a deductible that drops $50 for each claim-free year and an optional Wellness Rewards plan. PetPlanWise is not paid by either insurer."],
  ["<td>Up to 90%</td><td>Up to 90%</td>", "<td>70%, 80% or 90%</td><td>Up to 90%</td>"],
  ["<td>Optional preventative packages</td><td>Optional add-on ($20–$40/mo)</td>", "<td>Optional Preventative Care packages</td><td>Optional Wellness Rewards ($300, $500 or $700 a year in benefits; not insurance)</td>"],
  ["<td>Flat $250–$500</td><td>Starts $500, drops $50/yr (no claims)</td>", "<td>Chosen when you buy</td><td>Chosen when you buy; drops $50 for each claim-free year</td>"],
  ["<tr><td>Waiting period (accident)</td><td>0 days</td><td>0 days</td></tr>",
   "<tr><td>Waiting period (accident)</td><td>2 days (Lemonade FAQ)</td><td>None; cover starts on the policy date</td></tr>\n        <tr><td>Waiting period (orthopedic)</td><td>Yes; Lemonade lists 30 days, and 6 months for cruciate injuries</td><td>Yes; length varies by state</td></tr>"],
  ["<td>App-first, photo upload, fast</td><td>Web + app, detailed claim forms</td>", "<td>App-based; says about half of eligible claims are paid instantly</td><td>Web and app; says over 90% of claims are paid in under 10 days</td>"],
  [/\s*<tr><td>Annual limit<\/td><td>Unlimited or \$15K\+<\/td><td>Unlimited<\/td><\/tr>/, ""],
  ["<h2>When Lemonade wins</h2>", "<h2>Where Lemonade may fit</h2>"],
  ["<li>Budget-conscious: $20–$50/mo with up to 90% reimbursement is the lower-cost option for young, healthy pets</li>", "<li>Lower premium: its quoted range ($20–$50 a month) sits below Embrace's for young, healthy pets</li>"],
  ["<li>Tech-forward: prefer app-only claims (photo upload, instant submission)</li>", "<li>You want to file claims in an app</li>"],
  ["<li>Simple coverage: illness + accident is all you need</li>", "<li>Accident-and-illness cover is all you need</li>"],
  ["<h2>When Embrace wins</h2>", "<h2>Where Embrace may fit</h2>"],
  ["<li>You prefer a full web + app portal and detailed claims support</li>", "<li>You want a web portal as well as an app</li>"],
  ["<li>Higher annual limits or unlimited coverage is a priority</li>", "<li>You want a wellness plan from the same company</li>"],
  ["<h2>The honest verdict</h2>", "<h2>Bottom line</h2>"],
  ["For young, healthy pets where the lowest premium matters most, Lemonade is usually the lower-cost choice. For owners who value a deductible that shrinks over claim-free years, Embrace can justify the higher premium. Many owners switch between them; check portability and waiting periods before switching.",
   "For young, healthy pets where the lowest premium matters most, Lemonade's quoted range is lower. For owners who value a deductible that shrinks over claim-free years, Embrace's higher premium can be worth it. Switching insurers restarts waiting periods, and anything found before the new policy starts is excluded. Read each insurer's sample policy before you buy."],
  ["Typically within 3–7 days of claim approval. Embrace is similar (5–10 days). Both are faster than traditional insurers (4–8 weeks).",
   "Lemonade says about half of eligible claims are paid instantly and most others within 5 days. Embrace says more than 90% of claims are paid in under 10 days. Both figures are the insurers' own (checked 2026-12)."],
  ["Lemonade is usually cheaper. Typical premiums", "Lemonade's quoted range is usually lower. Typical premiums"],
  ["Both sell optional wellness or preventative add-ons; Embrace's runs $20–$40 a month.", "Both sell optional preventive add-ons; Embrace's Wellness Rewards plan is not insurance."],
  ["Lemonade uses a flat deductible of $250–$500. Embrace starts at $500", "Lemonade lets you choose a deductible when you buy. Embrace's Healthy Pet Deductible starts at your chosen amount"],
  ["so $500 becomes $450, then $400.", "so a $500 deductible becomes $450, then $400."],
  ['<p class="affiliate-disclosure-above"><strong>Note:</strong> This is an editorial recommendation linking to our own analysis, not a paid placement. PetPlanWise has no current affiliate partnerships; future paid placements will be labeled "Sponsored" here. <a href="/affiliate-disclosure/">Policy</a>.</p><div class="affiliate" data-offer-slot="insurance">',
   '<p class="affiliate-disclosure-above"><strong>Note:</strong> PetPlanWise is not paid by Lemonade or Embrace. This button opens our own calculator. <a href="/affiliate-disclosure/">Policy</a>.</p><div class="affiliate">'],
  ["<h3>Run an instant comparison of Lemonade vs. Embrace for your pet</h3><p>See exact monthly costs and annual savings based on your pet's age and health.</p>",
   "<h3>Insurance or savings for your pet?</h3><p>Compare a premium against putting the same money aside, using your pet's age and your own numbers.</p>"],
  ['"dateModified":"2026-12-02"', '"dateModified":"2026-12-06"'],
]);

// --- 3. CareCredit guide
edit("guides/pet-insurance-vs-carecredit/index.html", [
  ["Depends on the insurer. Lemonade and Embrace reimburse in 1–3 weeks; traditional carriers may take 4–8 weeks. CareCredit financing is instant at checkout.",
   "It depends on the insurer. Lemonade says about half of eligible claims are paid instantly; Embrace says over 90% are paid in under 10 days (both checked 2026-12). Check your insurer's figure before counting on a payout to clear a card balance. CareCredit financing is instant at checkout."],
]);

// --- 4. Offer-slot note: "no current affiliate partnerships" would turn false the day an
// offer goes live. The static text now stays true either way; layout-<V>.js replaces it
// with the offer's disclosure when a paid link is active.
const OLD_NOTE = 'This is an editorial recommendation linking to our own analysis, not a paid placement. PetPlanWise has no current affiliate partnerships; future paid placements will be labeled "Sponsored" here.';
const NEW_NOTE = 'This button opens our own analysis. If a paid partner link ever appears here, it will be labeled "Paid link" and this note will say how we are paid.';
let notes = 0;
for (const f of walk(ROOT)) { const s = fs.readFileSync(f, "utf8"); if (s.includes(OLD_NOTE)) { fs.writeFileSync(f, s.split(OLD_NOTE).join(NEW_NOTE)); notes++; changed++; } }
console.log({ notes });

// --- checks
const left = walk(ROOT).filter(f => /no current affiliate partnerships|breed-specific rates|Highly recommended;|Strongly recommended;|Yes — strongly recommended|Worth insuring;|Worthwhile to insure;|Critical to insure|Insurance critical|Strongly recommended|strongly recommended for|cardiac concerns common to the line/.test(fs.readFileSync(f, "utf8")));
if (left.length) throw new Error("advice copy left in " + left.map(f => path.relative(ROOT, f)).join(", "));
console.log({ files_changed: changed, template_answers: tpl, breed_state_answers: strong });
