// One-shot: re-derive the per-visit vet ranges quoted in titles/meta/FAQ from the
// 2026-12 procedures.csv rows (exam_only / physical_exam 55/65/130, vaccines 65/110/205).
//   per visit            = exam low .. exam high + vaccines high = $55–$335
//   wellness + vaccines  = exam low + vaccines low .. same high   = $120–$335
// Annual routine_vet ranges (dog 100/180/450, cat 50/80/300) still hold and are untouched.
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const csv = fs.readFileSync(path.join(ROOT, "assets/data/csv/procedures.csv"), "utf8");
const row = (k) => { const c = csv.split(/\r?\n/).find((l) => l.startsWith(k + ",")).split(","); return { low: +c[2], typical: +c[3], high: +c[4] }; };
const exam = row("exam_only"), phys = row("physical_exam"), vac = row("vaccines");
const VISIT = `$${exam.low}–$${phys.high + vac.high}`;            // $55–$335
const WELL_LO = phys.low + vac.low, WELL_HI = phys.high + vac.high; // 120, 335
const WELL = `$${WELL_LO}–$${WELL_HI}`;
if (VISIT !== "$55–$335" || WELL !== "$120–$335") throw new Error(`CSV changed: ${VISIT} / ${WELL}; re-check copy`);

const n = (s) => `<td class="num">$${s}</td>`;
const EDITS = {
  "guides/cat-vet-visit-cost/index.html": [
    ["$45–$300", VISIT],
    [`<td>Routine wellness visit + vaccines</td>${n(90)}${n(135)}${n(300)}`, `<td>Routine wellness visit + vaccines</td>${n(WELL_LO)}${n(135)}${n(WELL_HI)}`],
    ["$90–$300", WELL],
  ],
  "guides/dog-vet-visit-cost/index.html": [
    ["$50–$350 a Visit", `${VISIT} a Visit`],
    ["Most annual check-ups add vaccines and sometimes a heartworm test ($45–$120), which puts the visit at $100–$350.",
     `Most annual check-ups add vaccines, which puts the visit at ${WELL}; a heartworm test adds $45–$120.`],
    [`<td>Routine wellness visit + vaccines</td>${n(100)}${n(200)}${n(350)}`, `<td>Routine wellness visit + vaccines</td>${n(WELL_LO)}${n(200)}${n(WELL_HI)}`],
    ["$100–$350", WELL],
  ],
  "guides/vet-visit-cost-without-insurance/index.html": [
    ["$50–$350", VISIT],
    [`<td>Routine wellness visit + vaccines</td>${n(100)}${n(200)}${n(350)}`, `<td>Routine wellness visit + vaccines</td>${n(WELL_LO)}${n(200)}${n(WELL_HI)}`],
    // range bar, scale max $5,000: left = 120/5000, width = 215/5000
    ["left:2%;width:5%;", "left:2.4%;width:4.3%;"],
    ["$100–$350", WELL],
    ["$90–$300", WELL],
    // dog and cat ranges are now identical; drop the duplicate
    [`${WELL} with vaccines for a dog, or ${WELL} for a cat.`, `${WELL} with vaccines for a dog or a cat.`],
    [`<strong>${WELL}</strong> for a dog and <strong>${WELL}</strong> for a cat,`, `<strong>${WELL}</strong> for a dog or a cat,`],
    [`Wellness visits with vaccines run ${WELL} for cats and ${WELL} for dogs.`, `Wellness visits with vaccines run ${WELL} for cats and dogs alike.`],
  ],
  "guides/affordable-vet-near-me/index.html": [
    ["$50–$350 Visit Costs", `${VISIT} Visit Costs`],
    [`<td>Routine wellness visit + vaccines</td>${n(100)}${n(200)}${n(350)}`, `<td>Routine wellness visit + vaccines</td>${n(WELL_LO)}${n(200)}${n(WELL_HI)}`],
    ["$100–$350", WELL],
    ["$90–$300", WELL],
  ],
  "vet-costs/index.html": [["$100–$350 with vaccines", `${WELL} with vaccines`], ["wellness visit with vaccines $90–$300", `wellness visit with vaccines ${WELL}`]],
  "guides/index.html": [["$100–$350 with vaccines", `${WELL} with vaccines`], ["wellness visit with vaccines $90–$300", `wellness visit with vaccines ${WELL}`]],
};
const BUMP = ["cat-vet-visit-cost", "dog-vet-visit-cost", "vet-visit-cost-without-insurance", "affordable-vet-near-me"].map((s) => `guides/${s}/index.html`);

for (const [rel, edits] of Object.entries(EDITS)) {
  const f = path.join(ROOT, rel);
  let s = fs.readFileSync(f, "utf8");
  for (const [from, to] of edits) {
    const count = s.split(from).length - 1;
    if (!count) throw new Error(`${rel}: not found: ${from}`);
    s = s.split(from).join(to);
    console.log(`${rel}: ${count}x ${from.slice(0, 60)} -> ${to.slice(0, 60)}`);
  }
  if (BUMP.includes(rel)) s = s.replace('"dateModified":"2026-12-06"', '"dateModified":"2026-12-07"');
  fs.writeFileSync(f, s);
}
