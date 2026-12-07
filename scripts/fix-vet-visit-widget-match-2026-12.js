// One-shot (runs after fix-vet-visit-ranges-2026-12.js): make the per-visit copy on the
// 4 vet-visit guides + 2 hub cards match the vet-bill widget each page embeds.
// The widget sums exam_only + the species vaccine row (data-preset), so the text must too:
//   cat wellness = exam_only + vaccines_cat_year = $115–$290 (typical $175); per visit $55–$290
//   dog wellness = exam_only + vaccines_dog_year = $135–$430 (typical $255); per visit $55–$430
// Source for all three rows: https://www.carecredit.com/vetmed/costs/ (last_reviewed 2026-12).
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const lines = fs.readFileSync(path.join(ROOT, "assets/data/csv/procedures.csv"), "utf8").split(/\r?\n/);
const row = (k) => {
  const l = lines.find((x) => x.startsWith(k + ","));
  const c = l.replace(/"[^"]*"/g, '""').split(","); // names like "Vaccines, adult cat (per year)" are quoted
  return { low: +c[2], typical: +c[3], high: +c[4] };
};
const exam = row("exam_only"), cv = row("vaccines_cat_year"), dv = row("vaccines_dog_year");
const sum = (a, b) => ({ low: a.low + b.low, typical: a.typical + b.typical, high: a.high + b.high });
const CW = sum(exam, cv), DW = sum(exam, dv);
const r = (x) => `$${x.low}–$${x.high}`;
const CAT = r(CW), DOG = r(DW), CAT_VISIT = `$${exam.low}–$${CW.high}`, DOG_VISIT = `$${exam.low}–$${DW.high}`;
const got = [CAT, CW.typical, DOG, DW.typical, exam.typical, dv.typical].join(" ");
if (got !== "$115–$290 175 $135–$430 255 65 190") throw new Error(`CSV changed (${got}); re-check copy`);

const td = (...v) => v.map((x) => `<td class="num">$${x}</td>`).join("");
const WROW = "<td>Routine wellness visit + vaccines</td>";
const pct = (v) => `${+(v / 50).toFixed(1)}%`; // range bar scale is $0–$5,000

const EDITS = {
  "guides/cat-vet-visit-cost/index.html": [
    ["$55–$335", CAT_VISIT],
    [`<td>Exam / office fee only</td>${td(55, 70, 130)}`, `<td>Exam / office fee only</td>${td(exam.low, exam.typical, exam.high)}`],
    [`${WROW}${td(120, 135, 335)}`, `${WROW}${td(CW.low, CW.typical, CW.high)}`],
    [", about $135 for the exam plus FVRCP and rabies at typical prices.", `, about $${CW.typical} typical for the exam plus a year of adult-cat vaccines.`],
    ["The $135 typical for a wellness visit is the sum of a typical exam ($70), FVRCP ($35) and rabies ($30).",
     `The wellness row is the exam plus a year of adult-cat vaccines ($${cv.low}–$${cv.high}, about $${cv.typical} typical), the same two lines the calculator above adds.`],
    ["The typical exam fee is about $70,", `The typical exam fee is about $${exam.typical},`],
    ["about $70 typical, with the highest prices", `about $${exam.typical} typical, with the highest prices`],
    [`Routine $70 exam (under deductible)</td><td class="num">$70 (paid out of pocket)`, `Routine $${exam.typical} exam (under deductible)</td><td class="num">$${exam.typical} (paid out of pocket)`],
    ["Adding vaccines ($60–$220)", "Adding vaccines ($60–$220, the high end for an outdoor cat)"],
    ["$120–$335", CAT],
  ],
  "guides/dog-vet-visit-cost/index.html": [
    ["$55–$335 a Visit", `${DOG_VISIT} a Visit`],
    [`${WROW}${td(120, 200, 335)}`, `${WROW}${td(DW.low, DW.typical, DW.high)}`],
    ["(about $200 typical)", `(about $${DW.typical} typical)`],
    ["is about $200 typical ($120–$335)", `is about $${DW.typical} typical (${DOG})`],
    // the widget above is also "a calculator" and shows vaccines at $190 typical; name the one this figure is from
    ["The calculator budgets $80–$300 a year for an adult dog's vaccines", "Our dog cost calculator budgets $80–$300 a year for an adult dog's vaccines"],
    ["$120–$335", DOG],
  ],
  "guides/vet-visit-cost-without-insurance/index.html": [
    ["$55–$335", DOG_VISIT],
    ["$120–$335 with vaccines for a dog or a cat.", `${DOG} with vaccines for a dog, or ${CAT} for a cat.`],
    ["<strong>$120–$335</strong> for a dog or a cat,", `<strong>${DOG}</strong> for a dog and <strong>${CAT}</strong> for a cat,`],
    [`${WROW}${td(120, 200, 335)}`, `${WROW}${td(DW.low, DW.typical, DW.high)}`],
    [`wellness visit + vaccines</span>
          <span style="font-size:13.5px;font-weight: 600;color:#115E59;white-space:nowrap;">$200</span>
        </div>
        <div style="position:relative;height:14px;background:#F1EAD3;border-radius:8px;">
          <div style="position:absolute;left:2.4%;width:4.3%;top:0;bottom:0;background:rgba(15,118,110,0.16);border-radius:8px;"></div>
          <div style="position:absolute;left:4%;`,
     `wellness visit + vaccines</span>
          <span style="font-size:13.5px;font-weight: 600;color:#115E59;white-space:nowrap;">$${DW.typical}</span>
        </div>
        <div style="position:relative;height:14px;background:#F1EAD3;border-radius:8px;">
          <div style="position:absolute;left:${pct(DW.low)};width:${pct(DW.high - DW.low)};top:0;bottom:0;background:rgba(15,118,110,0.16);border-radius:8px;"></div>
          <div style="position:absolute;left:${pct(DW.typical)};`],
    ["$120–$335 for a routine wellness visit with vaccines (about $200 typical).",
     `${DOG} for a dog's routine wellness visit with vaccines (about $${DW.typical} typical), or ${CAT} for a cat (about $${CW.typical}).`],
    ["$120–$335 once vaccines, a fecal test, or parasite prevention are added.",
     `${DOG} for a dog or ${CAT} for a cat once vaccines are added. A fecal test and parasite prevention are billed on top.`],
    ["A routine wellness visit with vaccines runs $120–$335, a sick visit", `A routine wellness visit with vaccines runs ${DOG}, a sick visit`],
    ["a wellness visit with vaccines runs $120–$335.", `a wellness visit with vaccines runs ${CAT}.`],
    ["run $120–$335 for cats and dogs alike.", `run ${CAT} for cats and ${DOG} for dogs.`],
  ],
  "guides/affordable-vet-near-me/index.html": [
    ["$55–$335 Visit Costs", `${DOG_VISIT} Visit Costs`],
    // same vaccine row the widget uses, so exam + vaccines adds up to the wellness row below it
    [`<td>Core vaccines (annual, adult dog)</td>${td(80, 150, 300)}`, `<td>Core vaccines (annual, adult dog)</td>${td(dv.low, dv.typical, dv.high)}`],
    [`${WROW}${td(120, 200, 335)}`, `${WROW}${td(DW.low, DW.typical, DW.high)}`],
    ["$120–$335 with vaccines.", `${DOG} with vaccines for a dog (${CAT} for a cat).`],
    ["a cat wellness visit with vaccines runs $120–$335", `a cat wellness visit with vaccines runs ${CAT}`],
    ["$120–$335</strong> for a routine wellness visit with vaccines (about $200 typical)",
     `${DOG}</strong> for a dog's routine wellness visit with vaccines (about $${DW.typical} typical)`],
    ["$120–$335 for a routine wellness visit with vaccines, about $200 typical.",
     `${DOG} for a dog's routine wellness visit with vaccines, about $${DW.typical} typical (${CAT} for a cat).`],
  ],
  "vet-costs/index.html": [["$120–$335 with vaccines", `${DOG} with vaccines`], ["wellness visit with vaccines $120–$335", `wellness visit with vaccines ${CAT}`]],
  "guides/index.html": [["$120–$335 with vaccines", `${DOG} with vaccines`], ["wellness visit with vaccines $120–$335", `wellness visit with vaccines ${CAT}`]],
};

// apply everything in memory first so a miss leaves no file half-edited
const out = Object.entries(EDITS).map(([rel, edits]) => {
  let s = fs.readFileSync(path.join(ROOT, rel), "utf8");
  for (const [from, to] of edits) {
    const count = s.split(from).length - 1;
    if (!count) throw new Error(`${rel}: not found: ${from.slice(0, 80)}`);
    s = s.split(from).join(to);
    console.log(`${rel}: ${count}x ${from.slice(0, 50)} -> ${to.slice(0, 50)}`);
  }
  for (const stale of ["$120–$335", "$55–$335"]) if (s.includes(stale)) throw new Error(`${rel}: ${stale} still present`);
  return [rel, s];
});
for (const [rel, s] of out) fs.writeFileSync(path.join(ROOT, rel), s);
