/* One-shot (2026-12): procedure rows the audit found unsourced or mis-scoped.
   1) fho_surgery was any-species but sourced from CareCredit's DOG page -> species dog;
      new fho_surgery_cat row (Great Pet Care $1,000 low, Chewy $1,200-$2,500 midpoint, PetMD $3,000 high);
      cat hip page widget points at the cat row and its table typical matches.
   2) dental_cleaning low/high were unsourced -> CareCredit state-average range (cat $300 .. dog $702).
   3) cat tooth extraction page: "single extractions average $200-$400" was unsourced and clashed
      with dental_extraction_cat; reworded to CareCredit's extraction-alone vs cleaning+extraction figures.
   Run once: node scripts/fix-procedure-sources-2026-12.js (throws if a target string is missing). */
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");

function rep(rel, pairs) {
  const f = path.join(root, rel);
  let s = fs.readFileSync(f, "utf8");
  for (const [a, b] of pairs) {
    if (!s.includes(a)) throw new Error(rel + ": missing " + a.slice(0, 80));
    s = s.split(a).join(b);
  }
  fs.writeFileSync(f, s);
}

const CHEWY = "https://www.chewy.com/education/cat/health-and-wellness/hip-dysplasia-in-cats";
const CC_TEETH = "https://www.carecredit.com/well-u/pet-care/cat-and-dog-teeth-cleaning-cost-and-financing/";

/* ---- procedures.csv ---- */
const FHO_DOG = '\nfho_surgery,"Hip surgery, FHO (per hip)",2210,2790,5080,any,,https://www.carecredit.com/well-u/pet-care/dog-hip-dysplasia-surgery-cost-financing/,2026-12,Surgery';
rep("assets/data/csv/procedures.csv", [
  [FHO_DOG, FHO_DOG.replace(",any,", ",dog,").replace('"Hip surgery, FHO (per hip)"', '"Hip surgery, FHO (per hip, dog)"') +
    `\nfho_surgery_cat,"Hip surgery, FHO (per hip, cat)",1000,1850,3000,cat,,${CHEWY},2026-12,Surgery`],
  [`\ndental_cleaning,Dental cleaning,200,380,1200,any,,${CC_TEETH},2026-12,Dental`,
   `\ndental_cleaning,Dental cleaning,300,380,702,any,,${CC_TEETH},2026-12,Dental`],
]);

/* ---- cat hip surgery guide ---- */
rep("guides/cat-hip-surgery-cost/index.html", [
  ['data-species="cat" data-preset="fho_surgery"', 'data-species="cat" data-preset="fho_surgery_cat"'],
  ['<td>Femoral head ostectomy (FHO), per hip</td><td class="num">$1,000</td><td class="num">$1,200–$2,500</td><td class="num">$3,000</td>',
   '<td>Femoral head ostectomy (FHO), per hip</td><td class="num">$1,000</td><td class="num">$1,850</td><td class="num">$3,000</td>'],
  ["and Great Pet Care's $1,000–$1,500 for one side.",
   "and Great Pet Care's $1,000–$1,500 for one side; the typical figure is the midpoint of Chewy's cat range, and the calculator above uses the same $1,000 / $1,850 / $3,000."],
]);

/* ---- cat tooth extraction guide ---- */
rep("guides/cat-dental-extraction-cost/index.html", [
  ["Single extractions average $200–$400; full-mouth extractions cost more.",
   "CareCredit lists a single extraction at $99 on average, on top of a $395 cleaning; full-mouth extractions cost more."],
  ["Single extractions average $200–$400; full-mouth extractions for stomatitis",
   "On its own, a single extraction averages $99 in CareCredit's national cost list, but it is billed on top of the anesthetized cleaning ($395 average), so a cleaning with one extraction comes to about $495, the figure the calculator below uses. Full-mouth extractions for stomatitis"],
  ["<li><a href='https://www.merckvetmanual.com/'>",
   "<li><a href='https://www.carecredit.com/vetmed/costs/'>CareCredit — veterinary procedure costs</a> (cat tooth extraction and cat dental cleaning national averages; checked 2026-12)</li><li><a href='https://www.merckvetmanual.com/'>"],
]);

/* ---- DIY vs vet dental guide (widget uses dental_cleaning) ---- */
rep("guides/diy-vs-vet-dental-cost/index.html", [
  ["Vet cleaning: $300–$1,200 every 1–2 yrs.", "Vet cleaning: $300–$700 every 1–2 yrs."],
  ["Professional cleaning runs $300–$1,200 every 1–2 years;", "Professional cleaning runs $300–$700 every 1–2 years (CareCredit state averages; X-rays and extractions are extra);"],
  ["<td>$300–$1,200 (every 1–2 yrs) = $150–$600/yr amortized</td>", "<td>$300–$700 (every 1–2 yrs) = $150–$700/yr amortized</td>"],
  ['<li><a href="https://www.avma.org/resources-tools/pet-owners/petcare/pet-dental-care"',
   `<li><a href="${CC_TEETH}" target="_blank" rel="noopener">CareCredit — cat and dog teeth cleaning cost</a> (state averages $300–$702; checked 2026-12)</li>\n        <li><a href="https://www.avma.org/resources-tools/pet-owners/petcare/pet-dental-care"`],
]);

console.log("fix-procedure-sources-2026-12: done");
