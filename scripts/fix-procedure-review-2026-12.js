/* One-shot (2026-12): reviewer follow-ups to fix-procedure-sources-2026-12.js.
   - procedures.csv: add a trailing source_note column (the observed-clinic-prices.csv
     convention) so fho_surgery_cat traces its low and high to their sources.
   - diy-vs-vet-dental-cost: CareCredit's $300-$702 is a national range, not state
     averages; the best-practice total now uses the $150-$700/yr amortized vet cost.
   - cat-hip-surgery-cost: the dog guide's FHO range is $2,210-$5,080, not $1,200-$3,500.
   Throws if a target is missing, so it cannot run twice. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");

function edit(rel, pairs) {
  const file = path.join(ROOT, rel);
  let s = fs.readFileSync(file, "utf8");
  for (const [from, to] of pairs) {
    const n = s.split(from).length - 1;
    if (n !== 1) throw new Error(`${rel}: expected 1 match, found ${n}: ${from.slice(0, 70)}`);
    s = s.replace(from, () => to);
  }
  fs.writeFileSync(file, s);
  console.log("edited", rel);
}

// --- procedures.csv: add source_note column ---
const CSV = path.join(ROOT, "assets/data/csv/procedures.csv");
const lines = fs.readFileSync(CSV, "utf8").replace(/\n$/, "").split("\n");
const HEADER = "key,name,low,typical,high,species,emergency_note,source_url,last_reviewed,group";
if (lines[0] !== HEADER) throw new Error("procedures.csv header changed; refusing: " + lines[0]);
// No commas or quotes, so naive split(',') readers (gen-vet-costs-by-state.js) stay safe.
const NOTE = "low 1000 = Great Pet Care one-sided FHNE around $1000-$1500 (https://www.greatpetcare.com/cat-health/hip-dysplasia-in-cats/); "
  + "typical 1850 = midpoint of Chewy $1200-$2500 or more per hip (source_url); "
  + "high 3000 = PetMD FHO $1200-$3000 per hip with cats in the same range toward the lower end (https://www.petmd.com/dog/procedure/fho-surgery-dog-cat)";
let hit = 0;
const out = lines.map((l, i) => {
  if (i === 0) return l + ",source_note";
  if (l.startsWith("fho_surgery_cat,")) { hit++; return l + "," + NOTE; }
  return l + ",";
});
if (hit !== 1) throw new Error("fho_surgery_cat row not found exactly once");
fs.writeFileSync(CSV, out.join("\n") + "\n");
console.log("edited assets/data/csv/procedures.csv");

// --- DIY vs vet dental ---
edit("guides/diy-vs-vet-dental-cost/index.html", [
  ["(CareCredit state averages; X-rays and extractions are extra)",
   "(CareCredit's published national range; X-rays and extractions are extra)"],
  ["~$390–$800/yr ($240–$500 DIY + $150–$300 vet amortized)",
   "~$390–$1,200/yr ($240–$500 DIY + $150–$700 vet amortized)"],
  ["Combination (daily brushing + annual/biennial vet cleaning) costs $390–$800/yr",
   "Combination (daily brushing + annual/biennial vet cleaning) costs $390–$1,200/yr"],
  ["(state averages $300–$702; checked 2026-12)",
   "(published national range $300–$702: dogs $307–$702, cats $300–$682; checked 2026-12)"],
]);

// --- cat hip surgery ---
edit("guides/cat-hip-surgery-cost/index.html", [
  ["puts an FHO at $1,200–$3,500 per hip", "puts an FHO at $2,210–$5,080 per hip"],
  ["sit at the low end of the dog range", "sit at or below the low end of the dog range"],
]);
