#!/usr/bin/env node
/* Follow-up to the December 2026 citation audit (apply-base-audit-2026-12.js,
   apply-procedure-audit-2026-12.js): fixes what an independent review found
   the audit had missed or got wrong.

   1) procedures.csv: fho_surgery re-sourced to CareCredit's hip dysplasia page
      (dog FHO $2,791 average, $2,210-$5,078); dental_extraction_cat becomes a
      cleaning-plus-one-extraction visit built from CareCredit's cat averages
      ($395 cleaning + $99 extraction; cleaning range $300-$682); radioiodine
      loses its single-hospital source URL (house rule: no individual clinics)
      and stays our estimate. Cat life expectancy moved to Montoya 2023 in
      apply-base-audit-2026-12.js (that script owns life-expectancy.csv).
   2) Pages: static tables and FAQ figures that still showed pre-audit rows,
      Synchrony lifetime figures that did not match the study, the cat lifespan
      claims, state exam sentences, FHO and spay/neuter ranges, a named clinic.
      Figures are computed from the CSVs through the calculator engine.
   3) Charts are rebuilt for guides whose first cost table changed, and the
      supplements guide generator is re-run (it reads fho_surgery).

   Idempotent: every replacement is skipped once its new text is in place.
   Usage: node scripts/fix-audit-review-2026-12.js [--dry] */
"use strict";
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const ROOT = path.resolve(__dirname, "..");
const DRY = process.argv.includes("--dry");
const REV = "2026-12", MODIFIED = "2026-12-06";
const rd = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const writes = new Map(), errs = [];
const get = f => writes.has(f) ? writes.get(f) : rd(f);
const put = (f, s) => { if (s !== rd(f)) writes.set(f, s); else writes.delete(f); };

/* ---------- 1. procedures.csv ---------- */
const CC = "https://www.carecredit.com/vetmed/costs/";
const ROWS = {
  fho_surgery: { low: 2210, typical: 2790, high: 5080, source_url: "https://www.carecredit.com/well-u/pet-care/dog-hip-dysplasia-surgery-cost-financing/" },
  dental_extraction_cat: { name: "Dental cleaning with one tooth extraction (cat)", low: 400, typical: 495, high: 780, source_url: CC },
  radioiodine: { source_url: "" },
};
function splitCsv(line) {
  const out = []; let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true; else if (c === ",") { out.push(cur); cur = ""; } else cur += c;
  }
  out.push(cur); return out;
}
const qv = v => /[",]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
{
  const F = "assets/data/csv/procedures.csv";
  const lines = rd(F).replace(/\n+$/, "").split("\n"), ix = Object.fromEntries(splitCsv(lines[0]).map((h, i) => [h, i])), seen = new Set();
  put(F, [lines[0]].concat(lines.slice(1).map(l => {
    const f = splitCsv(l), set = ROWS[f[ix.key]];
    if (!set) return l;
    seen.add(f[ix.key]);
    for (const [k, v] of Object.entries(set)) f[ix[k]] = String(v);
    f[ix.last_reviewed] = REV;
    if (!(+f[ix.low] <= +f[ix.typical] && +f[ix.typical] <= +f[ix.high])) errs.push("bad range " + f[ix.key]);
    return f.map(qv).join(",");
  })).join("\n") + "\n");
  for (const k of Object.keys(ROWS)) if (!seen.has(k)) errs.push("procedures.csv has no row " + k);
}

/* ---------- 2. engine on the pending CSVs ---------- */
const def = (n, v) => Object.defineProperty(global, n, { value: v, writable: true, configurable: true });
def("localStorage", { getItem: () => null, setItem() {}, removeItem() {} });
def("document", { addEventListener() {}, querySelectorAll: () => [], querySelector: () => null,
  head: { querySelector: () => null, appendChild() {} }, createElement: () => ({ setAttribute() {}, appendChild() {} }),
  body: { insertBefore() {}, firstChild: null, appendChild() {} } });
def("window", { location: { origin: "x", pathname: "/", search: "", hash: "" }, history: {}, addEventListener() {} });
def("navigator", {});
def("fetch", url => { const f = String(url).replace(/^\//, ""); const ok = fs.existsSync(path.join(ROOT, f));
  return Promise.resolve({ ok, text: () => Promise.resolve(ok ? get(f) : "") }); });
for (const f of ["assets/data/csv-loader.js", "assets/js/calculator.js"]) eval(rd(f));

const $ = n => "$" + Math.round(n).toLocaleString("en-US");
const r5 = n => Math.round(n / 5) * 5, r100 = n => Math.round(n / 100) * 100, r1000 = n => Math.round(n / 1000) * 1000;
const fmt5 = n => $(r5(n));
const rng = o => `${$(o.low)}–${$(o.high)}`;
const AN = n => /^(8|11|18)(\D|$)/.test(String(n)) ? "an" : "a";
const row3 = (label, o, f = $) => `<tr><td>${label}</td><td class="num">${f(o.low)}</td><td class="num">${f(o.typical)}</td><td class="num">${f(o.high)}</td></tr>`;
const sum = (...xs) => ({ low: xs.reduce((a, x) => a + x.low, 0), typical: xs.reduce((a, x) => a + x.typical, 0), high: xs.reduce((a, x) => a + x.high, 0) });
const mul = (o, k) => ({ low: o.low * k, typical: o.typical * k, high: o.high * k });

// Replace `o` everywhere (string) or once/all (RegExp); a miss is an error unless the new text is already there.
function sub(f, o, n) {
  let s = get(f);
  if (typeof o === "string") {
    if (s.includes(o) && !(n.includes(o) && s.includes(n))) s = s.split(o).join(n);
    else if (!s.includes(n)) errs.push(`${f}: not found: ${o.slice(0, 90)}`);
  } else {
    if (o.test(s)) s = s.replace(o, () => n);
    else if (!s.includes(n)) errs.push(`${f}: no match ${o}`);
  }
  o instanceof RegExp && (o.lastIndex = 0);
  put(f, s);
}

// Synchrony 2025 Pet Lifetime of Care Study (newsroom release, June 2, 2025): 15-year totals
const SYN_URL = "https://www.synchrony.com/contenthub/newsroom/new-synchrony-study-finds-nearly-8-out-of-10-pet-owners.html";
const SYN = { cat: { low: 20073, high: 47106 }, dog: { low: 22125, high: 60602 }, years: 15 };
const k$ = n => "$" + Math.round(n / 1000) + "K";

(async function () {
  await window.PETCOST_DATA.ready();
  const D = window.PETCOST_DATA, E = window.PetCostEngine, B = D.baseCosts, P = D.procedures;
  const pet = (sp, o) => E.computePet(sp, Object.assign({ stage: "adult", state: "US", lifestyle: "standard", insurance: "no", indoor: "indoor" }, o));
  const cat = pet("cat", {}), catLife = $(r100(cat.lifetime.typical)), yrs = cat.years;
  // The cat guide's curated lifetime band ($15,000-$30,000 at 15 years) rescaled to the new life expectancy.
  const catBand = { low: r1000(15000 * yrs / 15), high: r1000(30000 * yrs / 15) };
  const ex = P.physical_exam, er = P.emergency_exam;
  const mult = Object.fromEntries(rd("assets/data/csv/state-multipliers.csv").trim().split(/\r?\n/).slice(1).map(l => l.split(",")).map(([a, m]) => [a, +m]));
  const NAMES = { LA: "Louisiana", AL: "Alabama", MS: "Mississippi", AR: "Arkansas", DC: "Washington, D.C." };
  const cheap = Object.keys(mult).sort((a, b) => mult[a] - mult[b] || a.localeCompare(b))[0];
  if (!NAMES[cheap]) errs.push("add a name for cheapest state " + cheap);
  const exS = a => `${fmt5(ex.low * mult[a])}–${fmt5(ex.high * mult[a])}`;
  const spread = Math.round((mult.DC / mult[cheap] - 1) * 10) * 10;
  const ER_ROW = (label) => [`<td>${label}</td><td class="num">$100</td><td class="num">$200</td>`, `<td>${label}</td><td class="num">$100</td><td class="num">${$(er.typical)}</td>`];

  /* 2a. Synchrony figures, cat lifespan, CKD (dog-vs-cat, cat guide, cat calculator) */
  {
    const F = "guides/dog-vs-cat-lifetime-cost/index.html";
    const kid = P.kidney_cat_year, prem = D.insurance.monthlyPremium.cat.adult.typical;
    const perYr = sp => `${$(r100(SYN[sp].low / 15))}–${$(r100(SYN[sp].high / 15))}`;
    const tenYr = sp => `${$(r1000(SYN[sp].low / 15 * 10))}–${$(r1000(SYN[sp].high / 15 * 10))}`;
    const pctLo = Math.round((1 - SYN.cat.low / SYN.dog.low) * 100), pctHi = Math.round((1 - SYN.cat.high / SYN.dog.high) * 100);
    sub(F, "$15K–$45K vs $20K–$55K", `${k$(SYN.cat.low)}–${k$(SYN.cat.high)} vs ${k$(SYN.dog.low)}–${k$(SYN.dog.high)}`);
    sub(F, "$15K–$45K over a lifetime vs $20K–$55K for a dog.", `${k$(SYN.cat.low)}–${k$(SYN.cat.high)} over 15 years vs ${k$(SYN.dog.low)}–${k$(SYN.dog.high)} for a dog (Synchrony, 2025).`);
    sub(F, "Over a lifetime, industry estimates (Synchrony) put a cat at $15K–$45K and a dog at $20K–$55K;",
      `Over 15 years, Synchrony's 2025 Pet Lifetime of Care study puts a cat at ${rng(SYN.cat)} and a dog at ${rng(SYN.dog)};`);
    {
      const re = /(our own model puts a typical cat at about \$[\d,]+ over an? \d+-year lifespan) \(\$[\d,]+–\$[\d,]+\)/;
      if (!re.test(get(F))) errs.push(F + ": model lifetime band not found");
      put(F, get(F).replace(re, (m, a) => `${a} (${rng(catBand)})`));
    }
    sub(F, "cats live about 15 years vs. 12 and rack up chronic disease costs",
      "lifespans are similar (about 11 years for cats and 12.7 for dogs in a 2023 study of U.S. clinic records), and cats rack up chronic disease costs");
    sub(F, "<td>Lifespan</td><td>~12 years</td><td>~15 years</td>", "<td>Lifespan (at birth)</td><td>~12.7 years</td><td>~11 years</td>");
    sub(F, "<td>Lifetime total (low–high)</td><td>$20,000–$55,000</td><td>$15,000–$45,000</td>",
      `<td>Lifetime total over 15 years (Synchrony)</td><td>${rng(SYN.dog)}</td><td>${rng(SYN.cat)}</td>`);
    sub(F, "<td>CKD, hyperthyroidism, cancer: $2,500–$6,000/yr</td>", `<td>Kidney disease care alone: ${rng(kid)}/yr</td>`);
    sub(F, /<li>You want a shorter lifetime commitment \(12 vs\. 15 years\)<\/li>\r?\n\s*/, "");
    sub(F, "Your household income easily covers $1,700–$4,600/yr", `Your household income easily covers ${perYr("dog")}/yr`);
    sub(F, "Budget is tight: lifetime cost is roughly 18–25% lower", `Budget is tight: Synchrony's lifetime figures for cats are roughly ${pctLo}–${pctHi}% lower`);
    sub(F, /\r?\n\s*<li>You can commit 15\+ years: longer companionship offsets senior disease risk<\/li>/, "");
    sub(F, "often cost $200–$300/mo on chronic disease management (CKD treatments, hyperthyroid meds, bloodwork)",
      `can cost ${rng(kid)} a year for kidney disease care alone (bloodwork, fluids, diet and medication)`);
    sub(F, "Chronic kidney disease (CKD) is near-universal in cats 10+. Subcutaneous fluids ($100–$200/mo), bloodwork ($150–$300/yr), and meds add $2,500–$6,000/yr in advanced cases.",
      `Chronic kidney disease (CKD) is common in older cats. Ongoing care (bloodwork, fluids, a kidney diet and medication) runs about ${rng(kid)} a year in our planning data, about ${$(kid.typical)} typical. Hyperthyroidism and cancer add to the senior-year bill.`);
    sub(F, /\$[\d,]+ over an? \d+-year cat lifespan/g, `${$(r100(prem * 12 * yrs))} over ${AN(yrs)} ${yrs}-year cat lifespan`);
    sub(F, "when chronic conditions can cost a cat $2,500–$6,000 a year", `when kidney disease care alone can cost a cat ${rng(kid)} a year`);
    sub(F, "the lifetime ranges on this page work out to about $1,000–$3,000 a year for a cat and $1,700–$4,600 a year for a dog, or roughly $10,000–$30,000 vs $17,000–$46,000 over 10 years.",
      `Synchrony's 15-year lifetime figures work out to about ${perYr("cat")} a year for a cat and ${perYr("dog")} a year for a dog, or roughly ${tenYr("cat")} vs ${tenYr("dog")} over 10 years.`);
    sub(F, "Cats usually live longer. Indoor cats average about 15 years; dogs average about 12, ranging from roughly 9 years for giant breeds to 14 for small and toy breeds. A longer life means more years of food and vet care, which is one reason a cat's lifetime total can approach a dog's.",
      "About as long, on average. A 2023 study of U.S. clinic records (Montoya et al.) put life expectancy at birth at about 11 years for cats and 12.7 for dogs; by size, dogs range from roughly 9 years for giant breeds to 14 for small and toy breeds. A longer life means more years of food and vet care, so a long-lived cat's lifetime total can approach a dog's.");
  }
  {
    const F = "guides/average-cost-of-owning-a-cat/index.html";
    const syn = `Synchrony's 2025 Pet Lifetime of Care study, which assumes a 15-year life, puts a cat at about ${$(r1000(SYN.cat.low))}–${$(r1000(SYN.cat.high))}`;
    sub(F, "($15,000–$30,000 in our model; Synchrony's industry estimate is wider, at $15,000–$45,000)", `(${rng(catBand)} in our model; ${syn})`);
    sub(F, "with a range of $15,000–$30,000 in our model. Indoor cats sit lower; cats with senior chronic conditions can exceed this, and Synchrony's industry estimate is wider, at $15,000–$45,000.",
      `with a range of ${rng(catBand)} in our model. Cats with senior chronic conditions can exceed this. ${syn}.`);
    sub(F, /(<tr><td>Lifetime \(\d+ years\)<\/td>)<td class="num">\$15,000<\/td>(<td class="num">\$[\d,]+<\/td>)<td class="num">\$30,000<\/td>/,
      `<tr><td>Lifetime (${yrs} years)</td><td class="num">${$(catBand.low)}</td><td class="num">${catLife}</td><td class="num">${$(catBand.high)}</td>`);
    const vet = sum(B.cat.routine_vet, B.cat.vaccines, B.cat.dental);
    sub(F, "Planned vet bills for a cat (routine visits, vaccines and dental care) total $180–$1,300 a year.", `Planned vet bills for a cat (routine visits, vaccines and dental care) total ${rng(vet)} a year.`);
    // indoor/outdoor lifespans had no source; Kent et al. 2022 (PLOS ONE, 3,108 necropsies) found only outdoor-only cats lived shorter
    sub(F, "Indoor-only cats average 13-17 years; outdoor cats average 7-10.",
      "A 2022 study of 3,108 cats (Kent et al.) found outdoor-only cats lived shorter lives, while cats with some outdoor access did not live significantly shorter than indoor-only cats.");
    sub(F, "<td>Lifespan</td><td>13-17 yrs</td><td>7-10 yrs</td>", `<td>Lifespan</td><td>About ${yrs} yrs (all cats, at birth)</td><td>Shorter if outdoor-only</td>`);
    sub(F, "I-131 radioactive iodine ($1,500-$2,500 one-time", `I-131 radioactive iodine (${rng(P.radioiodine)} one-time`);
  }
  {
    const F = "cat-cost-calculator/index.html";
    sub(F, /Industry estimates \(Synchrony\) put cat lifetime costs at \$15,000–\$45,000\. Our own model puts a typical cat at about \$[\d,]+ over a \d+-year lifespan \(\$15,000–\$30,000\);/g,
      `Synchrony's 2025 Pet Lifetime of Care study puts a cat at ${rng(SYN.cat)} over 15 years. Our own model puts a typical cat at about ${catLife} over ${AN(yrs)} ${yrs}-year life expectancy;`);
    for (const [label, k] of [["Food", "food"], ["Litter", "litter"], ["Routine vet care", "routine_vet"]])
      sub(F, new RegExp(`<tr><td>${label}</td><td class="num">\\$[\\d,]+</td><td class="num">\\$[\\d,]+</td><td class="num">\\$[\\d,]+</td></tr>`), row3(label, B.cat[k]));
  }
  // Synchrony study link: several pages pointed the study's name at CareCredit's procedure-cost page.
  for (const f of ["guides/adopt-vs-buy-dog-cost/index.html", "guides/dog-vs-cat-lifetime-cost/index.html", "guides/lemonade-vs-embrace-pet-insurance/index.html",
    "guides/pet-insurance-vs-carecredit/index.html", "guides/senior-dog-cost/index.html", "guides/small-vs-large-dog-lifetime-cost/index.html"])
    sub(f, `<a href="https://www.carecredit.com/vetmed/costs/" target="_blank" rel="noopener sponsored nofollow">Synchrony — 2025 Pet Lifetime of Care Study</a>`,
      `<a href="${SYN_URL}" target="_blank" rel="noopener">Synchrony — 2025 Pet Lifetime of Care Study</a>`);

  /* 2b. dog calculator static table */
  {
    const F = "dog-cost-calculator/index.html";
    for (const [label, k] of [["Food", "food"], ["Routine vet care", "routine_vet"], ["Pet insurance \\(optional\\)", "insurance"]])
      sub(F, new RegExp(`<tr><td>${label}</td><td class="num">\\$[\\d,]+</td><td class="num">\\$[\\d,]+</td><td class="num">\\$[\\d,]+</td></tr>`), row3(label.replace(/\\/g, ""), B.dog[k]));
    sub(F, "you'll defer the $600 dental cleaning by years", `you'll defer a ${$(P.dental_cleaning.typical)} dental cleaning by years`);
  }

  /* 2c. vet-visit pages: life-stage and annual tables, ER/urinalysis rows, state sentences */
  const STATE_FAQ_OLD = "A routine exam runs $70–$265 in Mississippi and $105–$395 in Washington, D.C., a spread of roughly 50%.";
  const STATE_FAQ_NEW = `A routine exam runs ${exS(cheap)} in ${NAMES[cheap]} and ${exS("DC")} in Washington, D.C., a spread of roughly ${spread}%.`;
  const STATE_BODY_OLD = "The same routine exam runs $70–$265 in Mississippi and $105–$395 in Washington, D.C. California ($70–$165) and New York ($70–$170) sit near the top; Texas ($55–$125) is close to the national $55–$130.";
  const STATE_BODY_NEW = `The same routine exam runs ${exS(cheap)} in ${NAMES[cheap]} and ${exS("DC")} in Washington, D.C. California (${exS("CA")}) and New York (${exS("NY")}) sit near the top; Texas (${exS("TX")}) is a little below the national ${rng(ex)}.`;
  const age = (sp, stg) => D.ageMultipliers[sp][stg].routine_vet;
  for (const [F, sp, young, youngLabel] of [["guides/dog-vet-visit-cost/index.html", "dog", "puppy", "Puppy"], ["guides/cat-vet-visit-cost/index.html", "cat", "kitten", "Kitten"]]) {
    const rv = B[sp].routine_vet, all = sum(rv, B[sp].vaccines, B[sp].preventatives);
    sub(F, new RegExp(`(<th>Life stage \\(routine vet care per year\\)</th>.*?<tbody>)<tr><td>${youngLabel}</td>.*?<tr><td>Senior</td>.*?</tr>`),
      `<th>Life stage (routine vet care per year)</th><th class="num">Low</th><th class="num">Typical</th><th class="num">High</th></tr></thead><tbody>` +
      row3(youngLabel, mul(rv, age(sp, young)), fmt5) + row3("Adult", rv) + row3("Senior", mul(rv, age(sp, "senior")), fmt5));
    sub(F, /<tr><td>Routine vet care \(exams, routine screening\)<\/td>.*?<\/tr>/, row3("Routine vet care (exams, routine screening)", rv));
    sub(F, /<tr><td>All three lines<\/td>.*?<\/tr>/, row3("All three lines", all));
    sub(F, ...ER_ROW("ER exam (after hours, exam only)"));
  }
  {
    // the life-stage regex above swallows its own <thead> cells; make sure they survived
    for (const F of ["guides/dog-vet-visit-cost/index.html", "guides/cat-vet-visit-cost/index.html"])
      if (!/<thead><tr><th>Life stage \(routine vet care per year\)<\/th><th class="num">Low<\/th>/.test(get(F))) errs.push(F + ": life-stage table head damaged");
  }
  sub("guides/dog-vet-visit-cost/index.html", `<tr><td>Urinalysis</td><td class="num">$50</td><td class="num">$150</td><td class="num">$300</td></tr>`, row3("Urinalysis", P.urinalysis));
  sub("guides/dog-vet-visit-cost/index.html", STATE_FAQ_OLD, STATE_FAQ_NEW);
  sub("guides/cat-vet-visit-cost/index.html", "Our calculator budgets $180–$720 for a kitten's routine vet care", `Our calculator budgets ${fmt5(B.cat.routine_vet.low * age("cat", "kitten"))}–${fmt5(B.cat.routine_vet.high * age("cat", "kitten"))} for a kitten's routine vet care`);
  sub("guides/cat-vet-visit-cost/index.html", STATE_BODY_OLD, STATE_BODY_NEW);
  {
    const F = "guides/affordable-vet-near-me/index.html";
    sub(F, "runs <strong>$70–$265</strong> in Mississippi and <strong>$105–$395</strong> in Washington, D.C., a spread of roughly 50%. California ($70–$165) and New York ($70–$170) sit near the top; Texas ($55–$125) is close to the national $55–$130.",
      `runs <strong>${exS(cheap)}</strong> in ${NAMES[cheap]} and <strong>${exS("DC")}</strong> in Washington, D.C., a spread of roughly ${spread}%. California (${exS("CA")}) and New York (${exS("NY")}) sit near the top; Texas (${exS("TX")}) is a little below the national ${rng(ex)}.`);
    sub(F, ...ER_ROW("ER exam (after hours, exam only)"));
  }

  /* 2d. Beagle routine vet figures (the breed FAQ sync script only checks yearly/lifetime totals) */
  {
    const F = "breeds/beagle-cost/index.html";
    const r = pet("dog", { breed: "beagle" }), part = k => r.breakdown.find(x => x.key === k).cost;
    const exm = part("routine_vet"), tot = sum(exm, part("vaccines"), part("preventatives"));
    const n0 = o => ({ low: Math.round(o.low), typical: Math.round(o.typical), high: Math.round(o.high) });
    const T = n0(tot), X = n0(exm), sen = n0(mul(exm, age("dog", "senior")));
    sub(F, "$310–$1,180", `${fmt5(T.low)}–${fmt5(T.high)}`);
    sub(F, "(about $615 typical)", `(about ${fmt5(T.typical)} typical)`);
    sub(F, "$134–$536 for exams and checkups", `${$(X.low)}–${$(X.high)} for exams and checkups`);
    sub(F, `<tr><td>Exams and checkups</td><td class="num">$134</td><td class="num">$268</td><td class="num">$536</td></tr>`, row3("Exams and checkups", X));
    sub(F, `<tr><td><strong>Routine vet total</strong></td><td class="num"><strong>$312</strong></td><td class="num"><strong>$616</strong></td><td class="num"><strong>$1,179</strong></td></tr>`,
      `<tr><td><strong>Routine vet total</strong></td><td class="num"><strong>${$(T.low)}</strong></td><td class="num"><strong>${$(T.typical)}</strong></td><td class="num"><strong>${$(T.high)}</strong></td></tr>`);
    sub(F, "exams and checkups alone rise to about $214–$857 a year", `exams and checkups alone rise to about ${$(sen.low)}–${$(sen.high)} a year`);
    sub(F, `(under anesthesia)</td><td class="num">$300</td><td class="num">$600</td><td class="num">$1,200</td>`,
      `(under anesthesia)</td><td class="num">${$(P.dental_cleaning.low)}</td><td class="num">${$(P.dental_cleaning.typical)}</td><td class="num">${$(P.dental_cleaning.high)}</td>`);
  }

  /* 2e. radioiodine meta, dog guide leftovers, vet bill calculator table */
  sub("guides/cat-hyperthyroidism-cost/index.html", "or $1,500–$2,500 for...\"", `or ${rng(P.radioiodine)} for curative radioiodine therapy."`);
  {
    const F = "guides/average-cost-of-owning-a-dog/index.html";
    sub(F, ...ER_ROW("ER exam (after-hours)"));
    const life = sz => $(r100(pet("dog", { size: sz }).lifetime.typical));
    sub(F, /their typical lifetime cost at about \$[\d,]+–\$[\d,]+\./g, `their typical lifetime cost at about ${life("toy")}–${life("small")}.`);
    const mc = D.firstYearOneTime.dog.microchip;
    sub(F, "microchip ($25–$80)", `microchip (${rng(mc)})`);
  }
  {
    const F = "vet-bill-calculator/index.html";
    sub(F, `<tr><td>Office exam</td><td class="num">$50</td><td class="num">$75</td><td class="num">$150</td></tr>`, row3("Office exam", P.exam_only));
    sub(F, `<tr><td>Dog dental cleaning</td><td class="num">$300</td><td class="num">$600</td>`, `<tr><td>Dog dental cleaning</td><td class="num">$300</td><td class="num">${$(P.dental_cleaning.typical)}</td>`);
    sub(F, "$50–$150 for the exam itself.", `${rng(P.exam_only)} for the exam itself.`);
  }

  /* 2f. FHO (fho_surgery), THR ratio, spay/neuter, cherry eye */
  {
    const FHO = P.fho_surgery, THR = P.hip_replacement_dog, ratio = Math.round(THR.typical / FHO.typical * 10) / 10;
    const H = "guides/dog-hip-dysplasia-surgery-cost/index.html";
    sub(H, "$1,200–$3,500 per hip", `${rng(FHO)} per hip`);
    sub(H, "<strong>FHO</strong> ($1,200–$3,500/hip)", `<strong>FHO</strong> (${rng(FHO)}/hip)`);
    sub(H, `<td>FHO (femoral head ostectomy), per hip</td><td class="num">$1,200</td><td class="num">$2,200</td><td class="num">$3,500</td>`,
      `<td>FHO (femoral head ostectomy), per hip</td><td class="num">${$(FHO.low)}</td><td class="num">${$(FHO.typical)}</td><td class="num">${$(FHO.high)}</td>`);
    sub(H, "costs $4,000–$10,000 per hip — roughly double.", `costs $4,000–$10,000 per hip, about ${ratio} times an FHO at the typical price.`);
    sub(H, "THR is roughly double an FHO.", `THR typically costs about ${ratio} times as much as an FHO.`);
    const S = "guides/dog-surgery-cost/index.html";
    sub(S, "FHO costs $1,200–$3,500 per hip", `FHO costs ${rng(FHO)} per hip`);
    sub(S, "FHO $1,200–$3,500,", `FHO ${rng(FHO)},`);
    sub(S, `FHO, per hip</td><td class="num">$1,200</td><td class="num">$2,200</td><td class="num">$3,500</td>`,
      `FHO, per hip</td><td class="num">${$(FHO.low)}</td><td class="num">${$(FHO.typical)}</td><td class="num">${$(FHO.high)}</td>`);
    sub("guides/dog-broken-leg-cost/index.html", "$1,200–$3,500 per hip for an FHO", `${rng(FHO)} per hip for an FHO`);
    sub("guides/index.html", "FHO $1,200–$3,500; THR", `FHO ${rng(FHO)}; THR`);
    // spay at a private vet comes from this page's own table; neuter from neuter_private_dog
    const N = P.neuter_private_dog, SN = `spay $200–$700, neuter ${rng(N)}`;
    sub(S, "Most dog surgery costs $150–$8,000 at a private vet: spay or neuter $150–$700,", `Most dog surgery costs $200–$8,000 at a private vet: ${SN},`);
    sub(S, "Most dog surgery costs $150–$8,000", "Most dog surgery costs $200–$8,000");
    sub(S, "Routine spay and neuter surgery runs $150–$700,", `Routine surgery runs ${SN},`);
    sub(S, "<strong>$150–$8,000</strong> at a private vet", "<strong>$200–$8,000</strong> at a private vet");
    sub(S, "A spay or neuter runs <strong>$150–$700</strong>", `A spay runs <strong>$200–$700</strong> and a neuter <strong>${rng(N)}</strong>`);
    sub(S, "for surgery that costs $150–$700 at a private vet", `for surgery that costs $200–${$(N.high)} at a private vet`);
    const PS = "guides/pet-surgery-cost/index.html", DSN = `$200–${$(N.high)}`;
    sub(PS, "dog $150–$700 spay", "dog $200–$700 spay");
    sub(PS, "Routine spay/neuter $150–$700 at a private vet", `Routine spay/neuter ${DSN} at a private vet`);
    sub(PS, "Dog spay/neuter runs $150–$700", `Dog spay/neuter runs ${DSN}`);
    sub(PS, "<strong>$150–$700</strong> for a routine spay or neuter", `<strong>${DSN}</strong> for a routine spay or neuter`);
    sub(PS, `neuter</a></td><td class="num">$150–$700</td>`, `neuter</a></td><td class="num">${DSN}</td>`);
    sub(PS, `Cherry eye repair</a> (per eye)</td><td class="num">$500–$1,200</td>`, `Cherry eye repair</a>, general practice</td><td class="num">$430–$990 (about ${$(P.cherry_eye.typical)})</td>`);
    sub(PS, `Hip dysplasia (FHO / THR)</a></td><td class="num">$1,200–$7,000+</td>`, `Hip dysplasia (FHO / THR)</a></td><td class="num">${$(FHO.low)}–${$(THR.high)}</td>`);
  }

  /* 2g. dental cleaning (CareCredit: dog $388 average, range $307-$702; not stated to be state averages) */
  {
    const F = "guides/dog-dental-cleaning-cost/index.html";
    sub(F, "A standard dog dental cleaning costs <strong>$300–$1,200</strong>. CareCredit's 2025 cost study puts the national average at <strong>$388</strong>, with state averages from $307 to $702.",
      "A standard dog dental cleaning costs about <strong>$390</strong>: CareCredit's 2025 cost study puts the national average at $388, within a range of <strong>$307–$702</strong>.");
    sub(F, "A standard dog dental cleaning runs $300–$1,200 in the U.S., with a national average of about $390 (CareCredit's 2025 cost study).",
      "A standard dog dental cleaning runs about $307–$702 in the U.S., with a national average of about $390 (CareCredit's 2025 cost study).");
    sub(F, `<tr><td>Standard cleaning (anesthesia + scaling)</td><td class="num">$300</td><td class="num">$390</td><td class="num">$1,200</td></tr>`,
      `<tr><td>Standard cleaning (anesthesia + scaling)</td><td class="num">$307</td><td class="num">$390</td><td class="num">$702</td></tr>`);
  }

  /* 2h. broken leg pages: exam, ER and pain-medication rows; named clinic */
  {
    const F = "guides/dog-broken-leg-cost/index.html";
    sub(F, `<tr><td>Exam at a regular vet</td><td class="num">$50</td><td class="num">$65</td><td class="num">$80</td></tr>`, row3("Exam at a regular vet", P.exam_only));
    sub(F, ...ER_ROW("ER exam (after hours)"));
  }
  {
    const F = "guides/cat-broken-leg-cost/index.html", xo = P.exam_only, pr = P.pain_relief;
    // splint route = daytime exam + one X-ray + light sedation + one pain prescription + six splint changes (rows on the page)
    const xray = { low: 100, typical: 200, high: 400 }, sed = { low: 40, typical: 100, high: 200 }, splint = { low: 336, typical: 426, high: 774 };
    const tot = sum(xo, xray, sed, pr, splint), totR = `${$(Math.round(tot.low / 10) * 10)}–${$(Math.round(tot.high / 10) * 10)}`;
    sub(F, `<tr><td>Exam, daytime clinic</td><td class="num">$45</td><td class="num">$70</td><td class="num">$140</td></tr>`, row3("Exam, daytime clinic", xo));
    sub(F, `<a href="/guides/emergency-vet-visit-cost/">ER exam</a> (after hours)</td><td class="num">$100</td><td class="num">$200</td>`,
      `<a href="/guides/emergency-vet-visit-cost/">ER exam</a> (after hours)</td><td class="num">$100</td><td class="num">${$(er.typical)}</td>`);
    sub(F, `<tr><td>Pain medication (per week)</td><td class="num">$20</td><td class="num">$80</td><td class="num">$200</td></tr>`, row3("Pain medication (one prescription)", pr));
    sub(F, `<tr><td><strong>Splint route, lines above added (daytime clinic)</strong></td><td class="num">$541</td><td class="num">$876</td><td class="num">$1,714</td></tr>`,
      `<tr><td><strong>Splint route, lines above added (daytime clinic)</strong></td><td class="num">${$(tot.low)}</td><td class="num">${$(tot.typical)}</td><td class="num">${$(tot.high)}</td></tr>`);
    sub(F, "light sedation, one week of pain medication, and the six splint changes", "light sedation, one pain prescription, and the six splint changes");
    sub(F, "which matches the $541–$1,714 the lines in our table add up to", `which matches the ${rng(tot)} the lines in our table add up to`);
    sub(F, "an exam ($45–$140), X-rays ($100–$400 per region), light sedation ($40–$200), pain medication ($20–$200 per week) and weekly splint changes; those lines add up to about $540–$1,700.",
      `an exam (${rng(xo)}), X-rays ($100–$400 per region), light sedation ($40–$200), pain medication (${rng(pr)} per prescription) and weekly splint changes; those lines add up to about ${totR}.`);
    sub(F, "The ER exam is $100–$400 against $45–$140 at a daytime clinic", `The ER exam is $100–$400 against ${rng(xo)} at a daytime clinic`);
    sub(F, "pain medication at $20–$200 per week", `pain medication at ${rng(pr)} per prescription`);
    sub(F, "<tr><td>Cat, one U.S. surgical clinic's posted price list (Shore Pet Surgery)</td>", "<tr><td>Cat, one U.S. surgical practice's posted price list</td>");
    sub(F, /\r?\n\s*<li><a href="https:\/\/www\.shorepetsurgery\.com\/pricing"[^\n]*<\/li>/, "");
  }

  /* 2i. allergy testing: the double comma, and say why the headline range is wider than the test rows */
  {
    const F = "guides/dog-allergy-testing-cost/index.html";
    sub(F, "about $300 typical,, depending on type (intradermal vs. serum). Subsequent immunotherapy adds $80–$200 monthly....",
      "about $300 typical, depending on type (intradermal vs. serum); the high end includes the dermatology consult and wider panels. Immunotherapy adds $80–$200 monthly.");
    sub(F, "about $300 typical,, depending on type (intradermal vs. serum). Subsequent immunotherapy adds $80–$200 monthly.",
      "about $300 typical, depending on type (intradermal vs. serum); the high end includes the dermatology consult and wider panels. Immunotherapy adds $80–$200 monthly.");
  }

  /* 2j. vet-costs-by-state: say why CareCredit's per-state averages and our modeled table differ */
  sub("guides/vet-costs-by-state/index.html",
    "puts state averages for a routine dog visit between $57 (Mississippi and West Virginia) and $127 (Hawaii). The sortable table below",
    "puts state averages for a routine dog visit between $57 (Mississippi and West Virginia) and $127 (Hawaii). Our table is modeled from a cost index (BEA regional price parities plus veterinary technician wages), so its state figures will not match CareCredit's per-state survey averages. The sortable table below");

  /* 2k. dateModified on patched pages with an Article block */
  for (const [f, s] of writes) if (f.endsWith(".html")) writes.set(f, s.replace(/("@type":"Article","headline":"[^"]*","datePublished":"[\d-]+","dateModified":")[\d-]+"/, `$1${MODIFIED}"`));

  /* ---------- 3. write, rebuild charts, re-run the supplements generator ---------- */
  if (errs.length) { console.error("ABORT, nothing written\n" + errs.join("\n")); process.exit(1); }
  const firstTable = s => (s.match(/<table class="cost-table">[\s\S]*?<\/table>/) || [""])[0];
  const charted = [...writes].filter(([f, s]) => /^guides\/[^/]+\/index\.html$/.test(f) && s.includes("<!-- cost-chart -->") && firstTable(s) !== firstTable(rd(f))).map(([f]) => f.split("/")[1]);
  console.log(`${DRY ? "would write" : "writing"} ${writes.size} file(s):\n  ` + [...writes.keys()].join("\n  "));
  if (DRY) return;
  for (const [f, s] of writes) fs.writeFileSync(path.join(ROOT, f), s);
  // same CSS mapping as unslop-polish-2026-12.js, applied to the regenerated chart block only
  const SPACE = { 3: 4, 5: 4, 6: 8, 7: 8, 9: 8, 10: 12, 11: 12, 13: 12, 14: 16, 15: 16, 17: 16, 18: 20, 19: 20, 21: 20, 22: 24, 26: 24, 30: 32, 38: 40, 42: 40, 46: 48, 50: 48, 54: 56, 58: 56 };
  const RADIUS = { 3: 4, 5: 4, 6: 8, 7: 8, 9: 8, 10: 8, 14: 12, 18: 16, 20: 16 };
  const mapPx = (v, t) => v.replace(/(-?)(\d+(?:\.\d+)?)px/g, (m, sg, n) => t[n] ? sg + t[n] + "px" : m);
  const polish = c => c.replace(/font-weight:\s*(700|800|900)/g, "font-weight: 600")
    .replace(/((?:padding|margin|gap)(?:-(?:top|right|bottom|left))?\s*:\s*)([^;}"]+)/g, (m, p, v) => p + mapPx(v, SPACE))
    .replace(/(border-radius\s*:\s*)([^;}"]+)/g, (m, p, v) => p + mapPx(v, RADIUS));
  if (charted.length) {
    execFileSync(process.execPath, [path.join(__dirname, "add-cost-charts.js"), ...charted], { cwd: ROOT, stdio: "inherit" });
    for (const g of charted) { const f = path.join(ROOT, "guides", g, "index.html"); fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace(/<!-- cost-chart -->[\s\S]*?<!-- \/cost-chart -->/, polish)); }
  }
  console.log("charts rebuilt: " + (charted.join(", ") || "none"));
  execFileSync(process.execPath, [path.join(__dirname, "add-supplements-guide.js")], { cwd: ROOT, stdio: "inherit" });
})().catch(e => { console.error(e); process.exit(1); });
