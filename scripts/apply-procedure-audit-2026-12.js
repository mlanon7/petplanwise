#!/usr/bin/env node
/* Apply the December 2026 citation audit to procedures.csv and to every page
   that states those figures.

   1) procedures.csv: re-source rows to the page that states the figure, and
      change ranges only where the source measures the same thing as the row
      (same procedure, species and unit). Changed rows get last_reviewed 2026-12.
   2) Pages: guides, hubs and the vet-costs-by-state data page are patched in
      place. The generators that first wrote these pages (gen-vet-costs-by-state.js,
      add-condition-guides.js, ...) would overwrite later edits (cite blocks,
      unslop polish), so this script edits the HTML instead. vet-costs-by-state
      figures are recomputed from the CSVs here, the same way the generator does.
   3) Cost charts are regenerated (add-cost-charts.js) for guides whose first
      cost table changed, then given the unslop-polish styling again.

   Idempotent: every replacement is skipped once its new text is in place.
   Usage: node scripts/apply-procedure-audit-2026-12.js [--dry] */
"use strict";
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const ROOT = path.resolve(__dirname, "..");
const DRY = process.argv.includes("--dry");
const REVIEWED = "2026-12";
const MODIFIED = "2026-12-06";
const rd = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const errs = [], writes = new Map();
const get = f => writes.has(f) ? writes.get(f) : rd(f);
const put = (f, s) => { if (s !== rd(f)) writes.set(f, s); else writes.delete(f); };

/* ---------- 1. procedures.csv ---------- */
const CC = "https://www.carecredit.com/vetmed/costs/";
// key -> fields to set. Values only where the source measures the same thing.
const ROWS = {
  // changed ranges
  physical_exam: { name: "Routine wellness exam (annual)", low: 55, typical: 65, high: 130, source_url: CC },
  exam_only: { low: 55, typical: 65, high: 130, source_url: CC },
  vaccines: { name: "Vaccines due at the annual visit", low: 65, typical: 110, high: 205, source_url: CC },
  dental_cleaning: { typical: 380, source_url: "https://www.carecredit.com/well-u/pet-care/cat-and-dog-teeth-cleaning-cost-and-financing/" },
  urinalysis: { low: 20, typical: 55, high: 150, source_url: CC },
  pain_relief: { name: "Pain medication (one prescription)", low: 10, typical: 35, high: 120, source_url: CC },
  emergency_exam: { typical: 140, source_url: "https://www.carecredit.com/well-u/pet-care/emergency-vet-visit-cost-and-veterinary-financing/" },
  parvo: { typical: 3000, source_url: "https://naphia.org/blog/parvovirus-treatment-costs-and-why-early-protection-matters/" },
  parvo_hospital: { typical: 3000, high: 5000, source_url: "https://www.embracepetinsurance.com/research/does-pet-insurance-cover-parvo" },
  neuter_private_dog: { low: 385, typical: 485, high: 885, source_url: "https://www.carecredit.com/well-u/pet-care/dog-spay-neuter-cost/" },
  xray_region_cat: { typical: 160, source_url: CC },
  allergy_testing: { low: 180, typical: 300, source_url: CC },
  hip_replacement_dog: { low: 4000, typical: 7000, high: 10000, source_url: "https://www.carecredit.com/well-u/pet-care/dog-hip-dysplasia-surgery-cost-financing/" },
  cherry_eye: { name: "Cherry eye surgery", typical: 545, source_url: "https://www.carecredit.com/vetmed/article/cherry-eye-surgery-cost-and-cherry-eye-surgery-financing/" },
  heartworm: { typical: 1500, source_url: "https://www.carecredit.com/well-u/pet-care/how-does-heartworm-treatment-work/" },
  // our estimate (all-in course incl. workup); no non-clinic source states it, so no source_url (fix-audit-review-2026-12.js)
  radioiodine: { low: 2300, typical: 2600, high: 3500, source_url: "" },
  fho_surgery: { low: 2210, typical: 2790, high: 5080, source_url: "https://www.carecredit.com/well-u/pet-care/dog-hip-dysplasia-surgery-cost-financing/" },
  // names fixed to match the source's unit; values kept
  xray: { name: "X-ray, one area (2-3 views)", source_url: "https://www.carecredit.com/well-u/pet-care/x-ray-cost-for-dogs/" },
  dental_extraction_cat: { name: "Dental cleaning with one tooth extraction (cat)", low: 400, typical: 495, high: 780, source_url: CC },
  // re-sourced only
  microchip: { source_url: "https://www.carecredit.com/well-u/pet-care/pet-microchipping-cost/" },
  spay_neuter: { source_url: "https://www.carecredit.com/well-u/pet-care/dog-spay-neuter-cost/" },
  ultrasound: { source_url: "https://www.carecredit.com/well-u/pet-care/dog-ultrasound-cost/" },
  antibiotics: { source_url: "https://www.petsbest.com/blog/urinary-tract-infections-in-dogs" },
  toxin_ingestion: { source_url: "https://www.veterinarypracticenews.com/pet-toxicity-claims-rise-data-shows/" },
  foreign_object: { source_url: "https://www.carecredit.com/well-u/pet-care/cat-and-dog-intestinal-blockage-surgery-cost-and-financing/" },
  urinary_blockage: { source_url: "https://www.embracepetinsurance.com/waterbowl/article/perineal-urethrostomy-description-and-costs" },
  broken_bone: { source_url: "https://www.carecredit.com/well-u/pet-care/dog-broken-leg-cost/" },
  bloat_gdv: { source_url: "https://www.embracepetinsurance.com/health/gastric-dilatation-volvulus-bloat" },
  heatstroke: { source_url: "https://investors.trupanion.com/news/Press-Releases/news-details/2025/Cool-Hydrated-and-In-Their-Lane-Dont-Let-Your-Pet-Become-a-Statistic-This-Summer-2025-Dqr4ioykui/default.aspx" },
  acl_surgery: { source_url: "https://www.carecredit.com/well-u/pet-care/dog-acl-surgery-cost/" },
  ivdd_surgery: { source_url: "https://www.petmd.com/dog/conditions/neurological/c_dg_intervertebral_disc_disease" },
  vaccines_cat_year: { source_url: CC },
  vaccines_dog_year: { source_url: CC },
  spay_private_cat: { source_url: CC },
  xray_region_dog: { source_url: "https://www.carecredit.com/well-u/pet-care/x-ray-cost-for-dogs/" },
  ultrasound_abdominal: { source_url: "https://www.carecredit.com/well-u/pet-care/dog-ultrasound-cost/" },
  mri: { source_url: "https://www.carecredit.com/well-u/pet-care/dog-mri-cost/" },
  ct_scan: { source_url: CC },
  sedation: { source_url: CC },
  anesthesia: { source_url: "https://www.lemonade.com/pet/explained/intestinal-blockage-dog-surgery-cost/" },
  ear_infection: { source_url: CC },
  uti_dog: { source_url: "https://www.carecredit.com/well-u/pet-care/uti-in-dogs" },
  tumor_removal_cat: { source_url: "https://www.petmd.com/cat/procedure/cat-tumor-removal-surgery" },
  tumor_removal_dog: { source_url: "https://www.petmd.com/dog/procedure/dog-tumor-removal" },
  c_section_planned: { source_url: "https://www.carecredit.com/well-u/pet-care/dog-c-section-cost/" },
  chemo_cat: { source_url: "https://www.carecredit.com/well-u/pet-care/cat-and-dog-chemotherapy-cost-and-financing/" },
  hyperthyroid_workup: { source_url: "https://www.embracepetinsurance.com/health/feline-hyperthyroidism" },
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
const CSVF = "assets/data/csv/procedures.csv";
const lines = rd(CSVF).replace(/\n+$/, "").split("\n");
const head = splitCsv(lines[0]);
const ix = Object.fromEntries(head.map((h, i) => [h, i]));
const seen = new Set();
const P = {};
const outLines = [lines[0]].concat(lines.slice(1).map(l => {
  const f = splitCsv(l), set = ROWS[f[ix.key]];
  if (set) {
    seen.add(f[ix.key]);
    for (const [k, v] of Object.entries(set)) f[ix[k]] = String(v);
    f[ix.last_reviewed] = REVIEWED;
    if (!(+f[ix.low] <= +f[ix.typical] && +f[ix.typical] <= +f[ix.high])) errs.push("bad range " + f[ix.key]);
  }
  P[f[ix.key]] = { low: +f[ix.low], typical: +f[ix.typical], high: +f[ix.high] };
  return f.map(qv).join(",");
}));
for (const k of Object.keys(ROWS)) if (!seen.has(k)) errs.push("procedures.csv has no row " + k);
put(CSVF, outLines.join("\n") + "\n");

/* ---------- 2. pages ---------- */
// Replace every occurrence of `o`; once `n` is present the pair counts as applied.
function rep(file, pairs) {
  let s = get(file);
  for (const [o, n] of pairs) {
    if (s.includes(o) && !(n && n.includes(o) && s.includes(n))) s = s.split(o).join(n);
    else if (!(n ? s.includes(n) : true)) errs.push(`${file}: not found: ${o.slice(0, 90)}`);
  }
  put(file, s);
}
const $ = n => "$" + Math.round(n).toLocaleString("en-US");
const rng = r => `${$(r.low)}–${$(r.high)}`;
const r5 = n => Math.round(n / 5) * 5;
const fmt5 = n => $(r5(n));
const ex = P.physical_exam, er = P.emergency_exam;

// --- 2a. vet-costs-by-state: recompute every exam / ER figure from the CSVs
{
  const F = "guides/vet-costs-by-state/index.html";
  let s = get(F);
  const mult = Object.fromEntries(rd("assets/data/csv/state-multipliers.csv").trim().split(/\r?\n/).slice(1).map(l => l.split(",")).map(([a, m]) => [a, +m]));
  const TITLE = `How Much Is a Vet Visit? About ${$(ex.typical)}, All 50 States (2026)`;
  const DESC = `A routine vet visit costs about ${$(ex.typical)} in the U.S. (${rng(ex)}), an ER exam about ${$(er.typical)}, and routine care about $300 a year for a dog. Compare all 50 states.`;
  const sub = (re, to) => { if (!re.test(s)) errs.push(`${F}: pattern missing ${re}`); s = s.replace(re, to); };
  sub(/How Much Is a Vet Visit\? [^<"]*?All 50 States \(2026\)/g, TITLE);
  sub(/A routine vet visit costs about \$\d+ in the U\.S\. \(\$\d+–\$\d+\), an ER exam about \$\d+, and routine care about \$300 a year for a dog\. Compare all 50 states\./g, DESC);
  sub(/A routine vet exam costs about \$\d+ in the U\.S\., with a typical range of \$\d+–\$\d+ depending on the clinic and where you live\. An after-hours emergency exam averages about \$\d+ before/g,
    `A routine vet exam costs about ${$(ex.typical)} in the U.S., with a typical range of ${rng(ex)} depending on the clinic and where you live. An after-hours emergency exam averages about ${$(er.typical)} before`);
  sub(/an ER exam alone averages about \$\d+ before diagnostics/g, `an ER exam alone averages about ${$(er.typical)} before diagnostics`);
  sub(/Nationally it is \$\d+–\$\d+, with \$\d+ typical\./g, `Nationally it is ${rng(ex)}, with ${$(ex.typical)} typical.`);
  // lede: national figures, CareCredit's own state spread, and our index spread
  sub(/A routine vet visit costs about <strong>\$\d+<\/strong> in the U\.S\. \(typically \$\d+–\$\d+\), an after-hours ER exam about <strong>\$\d+<\/strong>/,
    `A routine vet visit costs about <strong>${$(ex.typical)}</strong> in the U.S. (typically ${rng(ex)}), an after-hours ER exam about <strong>${$(er.typical)}</strong>`);
  sub(/the same visit costs <strong>\$\d+<\/strong> typical in Washington, D\.C\. and <strong>\$\d+<\/strong> in Mississippi\./,
    `the same visit costs <strong>${fmt5(ex.typical * mult.DC)}</strong> typical in Washington, D.C. and <strong>${fmt5(ex.typical * mult.MS)}</strong> in Mississippi.`);
  const CCNOTE = ` CareCredit's 2025 veterinary cost study, the source of the national figure, puts state averages for a routine dog visit between $57 (Mississippi and West Virginia) and $127 (Hawaii).`;
  if (!s.includes(CCNOTE)) s = s.replace(/(in Mississippi\.)( The sortable table below)/, `$1${CCNOTE}$2`);
  // table: every row carries its multiplier in the second cell
  let rows = 0;
  s = s.replace(/(<tr[^>]*><td data-v="[^"]*">(?:(?!<\/tr>).)*?<\/td><td class="num" data-v="([\d.]+)">\d+<\/td>)<td class="num" data-v="\d+">\$[\d,]+–\$[\d,]+<\/td><td class="num" data-v="\d+">\$[\d,]+–\$[\d,]+<\/td>/g,
    (m, pre, mv) => { rows++; const k = +mv;
      const e = k === 1 ? ex : { low: r5(ex.low * k), typical: r5(ex.typical * k), high: r5(ex.high * k) };
      const g = k === 1 ? er : { low: r5(er.low * k), typical: r5(er.typical * k), high: r5(er.high * k) };
      return `${pre}<td class="num" data-v="${e.typical}">${rng(e)}</td><td class="num" data-v="${g.typical}">${rng(g)}</td>`; });
  if (rows !== 52) errs.push(`${F}: expected 52 table rows (US + 51), found ${rows}`);
  s = s.replace(/\(index (\d+), typical exam ~\$\d+\)/g, (m, i) => `(index ${i}, typical exam ~${fmt5(ex.typical * i / 100)})`);
  const top = ["MA", "DC"].map(a => fmt5(ex.typical * mult[a]));
  sub(/A routine exam in these markets typically runs \$\d+–\$\d+\./g, `A routine exam in these markets typically runs ${top[0]}–${top[1]}.`);
  s = s.replace(/A routine exam that averages \$\d+ nationally runs \$\d+–\$\d+ typical in these markets\./g, `A routine exam that averages ${$(ex.typical)} nationally runs ${top[0]}–${top[1]} typical in these markets.`);
  s = s.replace(/(A typical routine exam there costs around |A routine exam in these states typically costs around )\$\d+\./g, (m, p) => `${p}${fmt5(ex.typical * mult.MS)}.`);
  s = s.replace(/in California \(index 128\) a typical exam is about \$\d+, while in Mississippi \(index 88\) it is about \$\d+\./g,
    `in California (index 128) a typical exam is about ${fmt5(ex.typical * 1.28)}, while in Mississippi (index 88) it is about ${fmt5(ex.typical * 0.88)}.`);
  const HOW_OLD = "National benchmark costs (AAHA guidance, CareCredit published ranges, BLS CPI veterinary-services data) multiplied by a per-state cost index derived from regional cost-of-living differences. Planning ranges, not quotes.";
  const HOW_NEW = `The national routine-exam figure comes from CareCredit's 2025 veterinary cost study: ${$(ex.typical)} is the median of its state averages for a routine dog visit, and its ER exam averages are $135 for dogs and $143 for cats. Each state figure is the national benchmark multiplied by a per-state cost index derived from regional cost-of-living differences. Planning ranges, not quotes.`;
  s = s.split(HOW_OLD).join(HOW_NEW);
  if (!s.includes(HOW_NEW)) errs.push(`${F}: methodology FAQ not found`);
  s = s.replace(/("headline":"[^"]*","datePublished":"[\d-]+","dateModified":")[\d-]+"/, `$1${MODIFIED}"`);
  put(F, s);
}

// --- 2b. exam fee and routine visit (physical_exam, exam_only)
const EXAM = `${$(P.exam_only.low)}–${$(P.exam_only.high)}`; // $55–$130
const STATE_EX = a => { const k = { CA: 1.28, NY: 1.30, TX: 0.98 }[a]; return `${fmt5(ex.low * k)}–${fmt5(ex.high * k)}`; };
const STATE_SENT = [`California ($100–$385) and New York ($105–$390) sit near the top; Texas ($80–$295) is close to the national $80–$300.`,
  `California (${STATE_EX("CA")}) and New York (${STATE_EX("NY")}) sit near the top; Texas (${STATE_EX("TX")}) is close to the national ${rng(ex)}.`];
const EXAM_ROW = [`<tr><td>Exam / office fee only</td><td class="num">$50</td><td class="num">$65</td><td class="num">$80</td></tr>`,
  `<tr><td>Exam / office fee only</td><td class="num">${$(P.exam_only.low)}</td><td class="num">${$(P.exam_only.typical)}</td><td class="num">${$(P.exam_only.high)}</td></tr>`];
const PHYS_ROW = [`<tr><td>Annual wellness physical</td><td class="num">$80</td><td class="num">$150</td><td class="num">$300</td></tr>`, ""];
const BENCH = ["The annual wellness physical is the broader benchmark used in our", "The same national exam figure drives our"];
rep("guides/dog-vet-visit-cost/index.html", [
  ["most general practices charge $50–$80 for it; the office-exam line on our vet bill calculator page uses a wider $50–$150.",
   `CareCredit's 2025 cost study puts state averages for a routine dog visit between $57 and $129, so most general practices charge ${EXAM} for it.`],
  [", and a full annual wellness physical is about $150 typical ($80–$300). A sick visit", ". A sick visit"],
  EXAM_ROW, PHYS_ROW, BENCH, STATE_SENT, ["$50–$80", EXAM]]);
rep("guides/affordable-vet-near-me/index.html", [EXAM_ROW, PHYS_ROW, ["the annual wellness physical is the broader benchmark used in our", "the same national exam figure drives our"], STATE_SENT, ["$50–$80", EXAM], ["$45–$75", EXAM]]);
rep("guides/vet-visit-cost-without-insurance/index.html", [EXAM_ROW, ["$50–$80", EXAM], ["$45–$75", EXAM]]);
rep("guides/cat-vet-visit-cost/index.html", [
  [`<tr><td>Exam / office fee only</td><td class="num">$45</td><td class="num">$70</td><td class="num">$140</td></tr>`,
   `<tr><td>Exam / office fee only</td><td class="num">$55</td><td class="num">$70</td><td class="num">$130</td></tr>`],
  ["Most general practices charge $45–$75 for a cat exam; the $140 high end applies to the most expensive markets.",
   `CareCredit's 2025 cost study puts state averages for a routine cat visit between $57 and $130, so most general practices charge ${EXAM} for a cat exam.`],
  [", about $70 typical, and up to $140 in the most expensive markets.", ", about $70 typical, with the highest prices in the most expensive markets."],
  [`<tr><td>Urinalysis</td><td class="num">$50</td><td class="num">$150</td><td class="num">$300</td></tr>`,
   `<tr><td>Urinalysis</td><td class="num">${$(P.urinalysis.low)}</td><td class="num">${$(P.urinalysis.typical)}</td><td class="num">${$(P.urinalysis.high)}</td></tr>`],
  PHYS_ROW, BENCH, STATE_SENT, ["$45–$75", EXAM]]);
rep("guides/dog-broken-leg-cost/index.html", [["the exam ($50–$80 at a regular vet", `the exam (${EXAM} at a regular vet`],
  ["$4,500–$7,000+ per hip", "$4,000–$10,000 per hip"]]);
for (const f of ["guides/index.html", "vet-costs/index.html"]) rep(f, [
  ["Dog vet visits cost $50–$80 for the exam", `Dog vet visits cost ${EXAM} for the exam`], ["Cat exam $45–$75,", `Cat exam ${EXAM},`]]);
rep("vet-costs/index.html", [
  ["Veterinary Price List, Exams $80–$300", `Veterinary Price List, Exams ${rng(ex)}`],
  ["a routine exam costs $80–$300 (about $150)", `a routine exam costs ${rng(ex)} (about ${$(ex.typical)})`],
  ["A routine vet exam costs <strong>$80–$300</strong> in the U.S. (about $150 typical)", `A routine vet exam costs <strong>${rng(ex)}</strong> in the U.S. (about ${$(ex.typical)} typical)`],
  ["A routine vet exam costs $80–$300 in the U.S., with about $150 typical.", `A routine vet exam costs ${rng(ex)} in the U.S., with about ${$(ex.typical)} typical.`],
  [`Routine exam (wellness visit)</a></td><td class="num">$80</td><td class="num">$150</td><td class="num">$300</td>`,
   `Routine exam (wellness visit)</a></td><td class="num">${$(ex.low)}</td><td class="num">${$(ex.typical)}</td><td class="num">${$(ex.high)}</td>`],
  [`Dog dental cleaning</a></td><td class="num">$300</td><td class="num">$600</td>`, `Dog dental cleaning</a></td><td class="num">$300</td><td class="num">$390</td>`],
  [`Emergency exam (after hours)</a></td><td class="num">$100</td><td class="num">$200</td>`, `Emergency exam (after hours)</a></td><td class="num">$100</td><td class="num">${$(er.typical)}</td>`]]);

// --- 2c. ER exam typical (emergency_exam) and parvo typical, wherever stated
const ER_T = `about ${$(er.typical)} typical`;
const ER_PAIRS = [
  ["after-hours exam (about $200 typical)", `after-hours exam (${ER_T})`],
  ["An after-hours emergency exam costs $100–$400, about $200 typical", `An after-hours emergency exam costs $100–$400, ${ER_T}`],
  ["An after-hours ER exam costs $100–$400, about $200 typical", `An after-hours ER exam costs $100–$400, ${ER_T}`],
  ["An after-hours emergency exam alone runs $100–$400, about $200 typical", `An after-hours emergency exam alone runs $100–$400, ${ER_T}`],
  [`<td>ER exam (after hours)</td><td class="num">$100</td><td class="num">$200</td>`, `<td>ER exam (after hours)</td><td class="num">$100</td><td class="num">${$(er.typical)}</td>`],
  [`<td>Parvo treatment (puppy)</td><td class="num">$600</td><td class="num">$2,200</td>`, `<td>Parvo treatment (puppy)</td><td class="num">$600</td><td class="num">${$(P.parvo.typical)}</td>`],
];
for (const f of ["emergency-vet-cost-calculator/index.html", "guides/emergency-vet-visit-cost/index.html", "guides/cat-vet-visit-cost/index.html",
  "guides/dog-vet-visit-cost/index.html", "guides/average-cost-of-owning-a-dog/index.html"]) {
  const s = get(f); rep(f, ER_PAIRS.filter(([o, n]) => s.includes(o) || s.includes(n)));
}

// --- 2d. dog neuter at a private vet
const NEU = P.neuter_private_dog;
rep("guides/dog-neuter-cost/index.html", [
  ["Neutering a dog costs $50–$250 at a low-cost clinic and $150–$500 at a private vet, scaling with size. Prices by clinic type and by dog size.",
   `Neutering a dog costs $50–$250 at a low-cost clinic and ${rng(NEU)} at a private vet, about ${$(NEU.typical)} on average. Prices by clinic type and what raises them.`],
  ["$50–$250 at a low-cost clinic and $150–$500 at a private vet. Small dogs run $150–$350 and large dogs $250–$500 because anesthesia scales with weight.",
   `$50–$250 at a low-cost clinic and ${rng(NEU)} at a private vet, where CareCredit's 2025 cost study puts the national average at $487. Large dogs cost more than small dogs because anesthesia scales with weight.`],
  ["and <strong>$150–$500</strong> at a private vet.", `and <strong>${rng(NEU)}</strong> at a private vet (about ${$(NEU.typical)} on average).`],
  [`<tr><td>Small dog neuter at private vet</td><td class="num">$150</td><td class="num">$220</td><td class="num">$350</td></tr><tr><td>Large dog neuter at private vet</td><td class="num">$250</td><td class="num">$350</td><td class="num">$500</td></tr>`,
   `<tr><td>Neuter at private vet</td><td class="num">${$(NEU.low)}</td><td class="num">${$(NEU.typical)}</td><td class="num">${$(NEU.high)}</td></tr>`],
  ["Worked example for a <strong>$300</strong> private-vet neuter:", `Worked example for a <strong>${$(NEU.typical)}</strong> private-vet neuter:`],
  [`<td>No insurance / no wellness plan (full bill)</td><td class="num">$300</td>`, `<td>No insurance / no wellness plan (full bill)</td><td class="num">${$(NEU.typical)}</td>`]]);
rep("guides/dog-surgery-cost/index.html", [
  [`<tr><td><a href="/guides/dog-neuter-cost/">Neuter</a>, private vet (small dog)</td><td class="num">$150</td><td class="num">$220</td><td class="num">$350</td></tr>\r\n        <tr><td><a href="/guides/dog-neuter-cost/">Neuter</a>, private vet (large dog)</td><td class="num">$250</td><td class="num">$350</td><td class="num">$500</td></tr>`,
   `<tr><td><a href="/guides/dog-neuter-cost/">Neuter</a>, private vet</td><td class="num">${$(NEU.low)}</td><td class="num">${$(NEU.typical)}</td><td class="num">${$(NEU.high)}</td></tr>`],
  ["A large-dog neuter is $250–$500 against $150–$350 for a small dog.", "A large-dog neuter costs more than a small-dog neuter at the same clinic."],
  ["about $220–$350 for a neuter", `about ${$(NEU.typical)} for a neuter`],
  // hip replacement and cherry eye (rows below)
  [`total hip replacement, per hip</td><td class="num">$4,500</td><td class="num">$5,800</td><td class="num">$7,000</td>`,
   `total hip replacement, per hip</td><td class="num">${$(P.hip_replacement_dog.low)}</td><td class="num">${$(P.hip_replacement_dog.typical)}</td><td class="num">${$(P.hip_replacement_dog.high)}</td>`],
  ["total hip replacement $4,500–$7,000+.", "total hip replacement $4,000–$10,000."],
  [`Cherry eye surgery</a>, one eye</td><td class="num">$500</td><td class="num">$800</td><td class="num">$1,200</td>`,
   `Cherry eye surgery</a>, general practice</td><td class="num">$430</td><td class="num">${$(P.cherry_eye.typical)}</td><td class="num">$990</td>`],
  ["cherry eye repair $500–$1,200 per eye", "cherry eye repair $430–$990"],
  ["against $500–$1,200 per eye at a general practice", "against $430–$990 at a general practice"],
  ["less than two separate $500–$1,200 surgeries", "less than two separate $430–$990 surgeries"]]);
rep("guides/index.html", [["$150–$500 by size at a vet.", `${rng(NEU)} at a private vet.`]]);

// --- 2e. dental cleaning (CareCredit: dog $388, cat $375)
rep("guides/dog-dental-cleaning-cost/index.html", [
  ["Most owners pay <strong>$500–$800</strong>.", "CareCredit's 2025 cost study puts the national average at <strong>$388</strong>, with state averages from $307 to $702."],
  ["with most owners paying $500–$800.", "with a national average of about $390 (CareCredit's 2025 cost study)."],
  [`<tr><td>Standard cleaning (anesthesia + scaling)</td><td class="num">$300</td><td class="num">$600</td>`, `<tr><td>Standard cleaning (anesthesia + scaling)</td><td class="num">$300</td><td class="num">$390</td>`]]);
rep("guides/dog-supplements/index.html", [
  [`One week of prescription pain management</td><td class="num">$80</td>`, `One prescription pain medication (carprofen)</td><td class="num">${$(P.pain_relief.typical)}</td>`],
  [`Dental cleaning under anesthesia</td><td class="num">$600 ($200–$1,200)</td>`, `Dental cleaning under anesthesia</td><td class="num">${$(P.dental_cleaning.typical)} (${rng(P.dental_cleaning)})</td>`]]);

// --- 2f. hip replacement (dog)
rep("guides/dog-hip-dysplasia-surgery-cost/index.html", [
  ["$4,500–$7,000+ for total hip replacement", "$4,000–$10,000 for total hip replacement"],
  [`Total hip replacement (THR), per hip</td><td class="num">$4,500</td><td class="num">$5,800</td><td class="num">$7,000</td>`,
   `Total hip replacement (THR), per hip</td><td class="num">${$(P.hip_replacement_dog.low)}</td><td class="num">${$(P.hip_replacement_dog.typical)}</td><td class="num">${$(P.hip_replacement_dog.high)}</td>`],
  ["$4,500–$7,000+ per hip", "$4,000–$10,000 per hip"], ["$4,500–$7,000+/hip", "$4,000–$10,000/hip"]]);
for (const f of ["guides/dog-surgery-cost/index.html", "guides/cat-hip-surgery-cost/index.html", "guides/pet-surgery-cost/index.html"]) rep(f, [["$4,500–$7,000+ per hip", "$4,000–$10,000 per hip"]]);
rep("guides/index.html", [["THR $4,500–$7,000+/hip.", "THR $4,000–$10,000/hip."]]);

// --- 2g. cherry eye (CareCredit: $544 national average, $431–$991 by state)
rep("guides/cherry-eye-surgery-cost/index.html", [
  ["Cherry eye surgery costs $500–$1,200 per eye on average (range $300–$2,500).", "Cherry eye surgery costs about $545 on average ($430–$990 by state; full range $300–$2,500)."],
  ["Cherry eye surgery costs <strong>$500–$1,200 per eye</strong> on average", "Cherry eye surgery costs about <strong>$545</strong> on average at a general practice ($430–$990 by state, per CareCredit's 2025 cost study)"],
  ["$500–$1,200 per eye on average, with a full range", "About $545 on average ($430–$990 by state), with a full range"],
  [`Cherry eye surgery — one eye</td><td class="num">$500</td><td class="num">$800</td><td class="num">$1,200</td>`,
   `Cherry eye surgery — one eye</td><td class="num">$430</td><td class="num">${$(P.cherry_eye.typical)}</td><td class="num">$990</td>`]]);
rep("guides/index.html", [["$500–$1,200 per eye; reposition", "About $545 ($430–$990); reposition"]]);

// --- 2h. heartworm (American Heartworm Society via CareCredit: $1,200–$1,800 for a medium dog)
const HW = P.heartworm;
rep("guides/heartworm-treatment-cost/index.html", [
  ["averaging about $1,000", `averaging about ${$(HW.typical)}`],
  ["averaging around <strong>$1,000</strong>,", `averaging around <strong>${$(HW.typical)}</strong> (the American Heartworm Society puts a medium-sized dog at $1,200–$1,800),`],
  [`Total typical course (size-dependent)</td><td class="num">$600</td><td class="num">$1,200</td>`, `Total typical course (size-dependent)</td><td class="num">$600</td><td class="num">${$(HW.typical)}</td>`],
  ["Worked example for a <strong>$1,200</strong> treatment course:", `Worked example for a <strong>${$(HW.typical)}</strong> treatment course:`],
  [`No insurance (full bill)</td><td class="num">$1,200</td>`, `No insurance (full bill)</td><td class="num">${$(HW.typical)}</td>`],
  [`$250 deductible met</td><td class="num">$240</td>`, `$250 deductible met</td><td class="num">${$(HW.typical * 0.2)}</td>`]]);

// --- 2i. parvo (NAPHIA: many cases $1,000–$5,000+; Embrace: $1,000–$5,000 or more)
const PH = P.parvo_hospital;
rep("guides/parvo-treatment-cost/index.html", [
  [`<tr><td>Hospitalization (per day)</td><td class="num">$100</td><td class="num">$350</td><td class="num">$600</td></tr>`, ""],
  [`Typical inpatient stay (3–5 days, all-in)</td><td class="num">$1,000</td><td class="num">$1,800</td><td class="num">$3,500</td>`,
   `Typical inpatient stay (3–5 days, all-in)</td><td class="num">${$(PH.low)}</td><td class="num">${$(PH.typical)}</td><td class="num">${$(PH.high)}</td>`],
  ["Most puppies need 3–5 days of hospitalization at $100–$600 per day, totaling roughly $1,000–$3,500.",
   `Most puppies need 3–5 days of hospitalization, totaling roughly ${rng(PH)} (about ${$(PH.typical)} typical); daily charges vary widely by clinic.`],
  ["(about $1,800 typical)", `(about ${$(PH.typical)} typical)`],
  ["about $2,200 typical", `about ${$(P.parvo.typical)} typical`],
  ["Worked example for a <strong>$1,800</strong> hospitalization:", `Worked example for a <strong>${$(PH.typical)}</strong> hospitalization:`],
  [`No insurance (full bill)</td><td class="num">$1,800</td>`, `No insurance (full bill)</td><td class="num">${$(PH.typical)}</td>`],
  [`$250 deductible met</td><td class="num">$360</td>`, `$250 deductible met</td><td class="num">${$(PH.typical * 0.2)}</td>`],
  ["$1,000–$3,500", rng(PH)]]);
rep("guides/index.html", [["$1,000–$3,500 hospitalized;", `${rng(PH)} hospitalized;`]]);

// --- 2j. radioiodine (University of Illinois $2,300–$2,900; Iowa State $3,000–$3,500)
const RI = P.radioiodine;
rep("guides/cat-hyperthyroidism-cost/index.html", [
  ["or $1,500–$2,500 for curative radioiodine therapy", `or ${rng(RI)} for curative radioiodine therapy`],
  [`Radioiodine therapy (I-131, one-time)</td><td class='num'>$1,200</td><td class='num'>$1,800</td><td class='num'>$2,500</td>`,
   `Radioiodine therapy (I-131, one-time)</td><td class='num'>${$(RI.low)}</td><td class='num'>${$(RI.typical)}</td><td class='num'>${$(RI.high)}</td>`],
  ["$1,500–$2,500 one-time", `${rng(RI)} one-time`],
  ["one $2,000 cost vs.", `one ${$(RI.typical)} cost vs.`]]);

// --- 2k. allergy testing (CareCredit: dog skin test $296; $182–$539 by method)
rep("guides/dog-allergy-testing-cost/index.html", [
  ["Dog allergy testing costs $200–$1,000", `Dog allergy testing costs ${rng(P.allergy_testing)}, about ${$(P.allergy_testing.typical)} typical,`],
  [`Intradermal skin testing (IDT)</td><td class='num'>$250</td><td class='num'>$400</td>`, `Intradermal skin testing (IDT)</td><td class='num'>$250</td><td class='num'>${$(P.allergy_testing.typical)}</td>`],
  ["Intradermal testing:</strong> $300–$500", "Intradermal testing:</strong> $250–$600"]]);

// --- 2l. cat X-ray (CareCredit: $158 for two to three views)
rep("guides/cat-x-ray-cost/index.html", [
  [`X-ray single region</td><td class="num">$100</td><td class="num">$200</td>`, `X-ray single region</td><td class="num">$100</td><td class="num">${$(P.xray_region_cat.typical)}</td>`]]);

// --- 2m. article dateModified on every patched page with an Article block
for (const [f, s] of writes) if (f.endsWith(".html")) writes.set(f, s.replace(/("@type":"Article","headline":"[^"]*","datePublished":"[\d-]+","dateModified":")[\d-]+"/, `$1${MODIFIED}"`));

/* ---------- 3. write, then rebuild charts whose first table changed ---------- */
if (errs.length) { console.error("ABORT, nothing written\n" + errs.join("\n")); process.exit(1); }
const firstTable = s => (s.match(/<table class="cost-table">[\s\S]*?<\/table>/) || [""])[0];
const charted = [];
for (const [f, s] of writes) {
  if (/^guides\/[^/]+\/index\.html$/.test(f) && s.includes("<!-- cost-chart -->") && firstTable(s) !== firstTable(rd(f))) charted.push(f.split("/")[1]);
}
console.log(`${DRY ? "would write" : "writing"} ${writes.size} file(s):\n  ` + [...writes.keys()].join("\n  "));
if (DRY) process.exit(0);
for (const [f, s] of writes) fs.writeFileSync(path.join(ROOT, f), s);

// Same CSS mapping as unslop-polish-2026-12.js, applied to the regenerated chart block only.
const SPACE = { 3: 4, 5: 4, 6: 8, 7: 8, 9: 8, 10: 12, 11: 12, 13: 12, 14: 16, 15: 16, 17: 16, 18: 20, 19: 20, 21: 20, 22: 24, 26: 24, 30: 32, 38: 40, 42: 40, 46: 48, 50: 48, 54: 56, 58: 56 };
const RADIUS = { 3: 4, 5: 4, 6: 8, 7: 8, 9: 8, 10: 8, 14: 12, 18: 16, 20: 16 };
const mapPx = (v, t) => v.replace(/(-?)(\d+(?:\.\d+)?)px/g, (m, sg, n) => t[n] ? sg + t[n] + "px" : m);
const polish = c => c.replace(/font-weight:\s*(700|800|900)/g, "font-weight: 600")
  .replace(/((?:padding|margin|gap)(?:-(?:top|right|bottom|left))?\s*:\s*)([^;}"]+)/g, (m, p, v) => p + mapPx(v, SPACE))
  .replace(/(border-radius\s*:\s*)([^;}"]+)/g, (m, p, v) => p + mapPx(v, RADIUS));
if (charted.length) {
  execFileSync(process.execPath, [path.join(__dirname, "add-cost-charts.js"), ...charted], { cwd: ROOT, stdio: "inherit" });
  for (const g of charted) {
    const f = path.join(ROOT, "guides", g, "index.html");
    fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace(/<!-- cost-chart -->[\s\S]*?<!-- \/cost-chart -->/, polish));
  }
}
console.log("charts rebuilt: " + (charted.join(", ") || "none"));
