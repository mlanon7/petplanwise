#!/usr/bin/env node
/* Growth plan phase 3, part 2: after apply-fresh-sources-2026-12.js changed
   base-costs.csv, insurance-monthly-premium.csv and procedures.csv, rewrite
   every page figure derived from those rows from the engine and the CSVs.
   Breed-page FAQ/quick-answer figures are done by
   sync-breed-faq-figures-2026-12.js --exact; guide Sources blocks by
   sync-guide-sources.js. Run those after this.

   Each edit names the file and either an exact literal (global, with the
   expected number of hits) or a regex. Any miss or count mismatch aborts
   before anything is written. Pages whose first cost table changed get their
   cost chart rebuilt (add-cost-charts.js), as in apply-procedure-audit-2026-12.js.
   Not idempotent: run once, on the pre-phase-3 pages.

   Usage: node scripts/sync-fresh-sources-pages-2026-12.js [--dry] */
"use strict";
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const ROOT = path.resolve(__dirname, ".."), DRY = process.argv.includes("--dry");
const MODIFIED = "2026-12-07";
const rd = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const writes = new Map(), errs = [];
const get = f => writes.has(f) ? writes.get(f) : rd(f);
const put = (f, s) => { if (s !== rd(f)) writes.set(f, s); else writes.delete(f); };
// literal, every occurrence; n = expected count
function lit(f, from, to, n) {
  const s = get(f), c = s.split(from).length - 1;
  if (c !== n) { errs.push(`${f}: "${from.slice(0, 80)}" found ${c}x, expected ${n}`); return; }
  put(f, s.split(from).join(to));
}
// regex; n = expected match count (regex should carry the g flag when n > 1)
function re(f, rx, to, n = 1) {
  const s = get(f), c = (s.match(new RegExp(rx.source, rx.flags.includes("g") ? rx.flags : rx.flags + "g")) || []).length;
  if (c !== n) { errs.push(`${f}: ${rx} matched ${c}x, expected ${n}`); return; }
  put(f, s.replace(rx, typeof to === "string" ? (...g) => to.replace(/\{(\d)\}/g, (x, k) => g[k]) : to));
}

const def = (n, v) => Object.defineProperty(global, n, { value: v, writable: true, configurable: true });
def("localStorage", { getItem: () => null, setItem() {}, removeItem() {} });
def("document", { addEventListener() {}, querySelectorAll: () => [], querySelector: () => null,
  head: { querySelector: () => null, appendChild() {} }, createElement: () => ({ setAttribute() {}, appendChild() {} }),
  body: { insertBefore() {}, firstChild: null, appendChild() {} } });
def("window", { location: { origin: "x", pathname: "/", search: "", hash: "" }, history: {}, addEventListener() {} });
def("navigator", {});
def("fetch", url => { const f = path.join(ROOT, String(url).replace(/^\//, ""));
  return Promise.resolve({ ok: fs.existsSync(f), text: () => Promise.resolve(fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "") }); });
for (const f of ["assets/data/csv-loader.js", "assets/js/calculator.js"]) eval(rd(f));

const $ = n => "$" + Math.round(n).toLocaleString("en-US");
const r10 = n => Math.round(n / 10) * 10, r50 = n => Math.round(n / 50) * 50, r100 = n => Math.round(n / 100) * 100;
const rng = o => `${$(o.low)}–${$(o.high)}`;
const cells = o => `<td class="num">${$(o.low)}</td><td class="num">${$(o.typical)}</td><td class="num">${$(o.high)}</td>`;
const sum = (...xs) => ({ low: xs.reduce((a, x) => a + x.low, 0), typical: xs.reduce((a, x) => a + x.typical, 0), high: xs.reduce((a, x) => a + x.high, 0) });

(async function () {
  await window.PETCOST_DATA.ready();
  const D = window.PETCOST_DATA, E = window.PetCostEngine, B = D.baseCosts, P = D.procedures, I = D.insurance.monthlyPremium;
  const pet = (sp, o) => E.computePet(sp, Object.assign({ stage: "adult", state: "US", lifestyle: "standard", insurance: "no", indoor: "indoor" }, o));
  const dogM = pet("dog", { size: "medium" }), cat = pet("cat", {});
  const dogRoutine = sum(B.dog.routine_vet, B.dog.vaccines), catRoutine = sum(B.cat.routine_vet, B.cat.vaccines);
  const dRV = sum(B.dog.routine_vet, B.dog.vaccines, B.dog.preventatives), cRV = sum(B.cat.routine_vet, B.cat.vaccines, B.cat.preventatives);
  const wDog = sum(P.physical_exam, P.vaccines_dog_year), wCat = sum(P.physical_exam, P.vaccines_cat_year);
  const acl = P.acl_surgery, csp = P.c_section_planned;
  const ACL = rng(acl), CSP = rng(csp);

  /* ---------- home page static fallback (the script overwrites it on load) ---------- */
  {
    const F = "index.html", mo = dogM.monthly, lo = Math.round(mo.low), ty = Math.round(mo.typical), hi = Math.round(mo.high);
    re(F, /(id="hp-strip-amt">)\$\d+(<\/strong>\/month <span id="hp-strip-rng">)\(low \$\d+, high \$\d+\)/, `{1}$${ty}{2}(low $${lo}, high $${hi})`);
    re(F, /(id="hp-monthly">)\$\d+/, `{1}$${ty}`);
    re(F, /data-v="\$\d+" style="left:[\d.]+%"/, `data-v="$${ty}" style="left:${((ty - lo) / (hi - lo) * 100).toFixed(1)}%"`);
    re(F, /(id="hp-low">)\$\d+/, `{1}$${lo}`);
    re(F, /(id="hp-high">)\$\d+/, `{1}$${hi}`);
    re(F, /(id="hp-annual">)\$[\d,]+/, `{1}${$(dogM.annual.typical)}`);
    re(F, /(id="hp-lifetime">)\$[\d,]+/, `{1}${$(dogM.lifetime.typical)}`);
  }

  /* ---------- average cost of owning a dog ---------- */
  {
    const F = "guides/average-cost-of-owning-a-dog/index.html";
    const y = $(r100(dogM.annual.typical)), m = $(r10(dogM.monthly.typical)), l = $(r100(dogM.lifetime.typical)), first = $(r100(dogM.firstYear.typical));
    re(F, /about \$[\d,]+ a year as the typical figure/g, `about ${y} a year as the typical figure`, 2);
    re(F, /The median is roughly \$\d+\/month\./g, `The median is roughly ${m}/month.`, 2);
    re(F, /Median household: about \$[\d,]+\. Giant breeds \(about \$[\d,]+ typical\) and premium-lifestyle owners \(about \$[\d,]+\)/g,
      `Median household: about ${y}. Giant breeds (about ${$(r10(pet("dog", { size: "giant" }).annual.typical))} typical) and premium-lifestyle owners (about ${$(r10(pet("dog", { size: "medium", lifestyle: "premium" }).annual.typical))})`, 2);
    re(F, /with about \$[\d,]+ as the typical figure, benchmarked/g, `with about ${l} as the typical figure, benchmarked`, 2);
    re(F, /a typical household spends about \$[\d,]+ a year \(\$\d+ a month\)/, `a typical household spends about ${y} a year (${m} a month)`);
    re(F, /\(about \$[\d,]+ typical\)\. These are planning ranges/, `(about ${l} typical). These are planning ranges`);
    re(F, /(<tr><td>Monthly<\/td><td class="num">\$\d+<\/td><td class="num">)\$\d+/, `{1}${m}`);
    re(F, /(<tr><td>Annual<\/td><td class="num">\$[\d,]+<\/td><td class="num">)\$[\d,]+/, `{1}${y}`);
    re(F, /(<tr><td>First year \(incl\. one-time costs\)<\/td><td class="num">\$[\d,]+<\/td><td class="num">)\$[\d,]+/, `{1}${first}`);
    re(F, /(<tr><td>Lifetime \(12 years\)<\/td><td class="num">\$[\d,]+<\/td><td class="num">)\$[\d,]+/, `{1}${l}`);
    const row = (label, o) => re(F, new RegExp(`(<tr><td>${label}</td>)<td class="num">\\$[\\d,]+</td><td class="num">\\$[\\d,]+</td><td class="num">\\$[\\d,]+</td>`), `{1}${cells(o)}`);
    row("Vaccines \\(annual\\)", B.dog.vaccines); row("Flea/tick &amp; heartworm", B.dog.preventatives); row("ACL/CCL surgery", acl);
    const sizes = {};
    for (const [lab, sz] of [["Toy \\(under 10 lbs\\)", "toy"], ["Small \\(10-25 lbs\\)", "small"], ["Medium \\(25-60 lbs\\)", "medium"], ["Large \\(60-90 lbs\\)", "large"], ["Giant \\(90\\+ lbs\\)", "giant"]]) {
      const r = sizes[sz] = pet("dog", { size: sz });
      re(F, new RegExp(`(<tr><td>${lab}</td><td>[^<]*</td>)<td class="num">\\$[\\d,]+</td><td class="num">\\$[\\d,]+</td>`), `{1}<td class="num">${$(r10(r.annual.typical))}</td><td class="num">${$(r100(r.lifetime.typical))}</td>`);
    }
    const tl = [sizes.toy, sizes.small].map(r => r100(r.lifetime.typical)).sort((a, b) => a - b);
    re(F, /the size table above puts their typical lifetime cost at about \$[\d,]+–\$[\d,]+/g, `the size table above puts their typical lifetime cost at about ${$(tl[0])}–${$(tl[1])}`, 2);
    for (const [lab, lf] of [["<strong>Basic</strong>", "basic"], ["<strong>Standard</strong> \\(median\\)", "standard"], ["<strong>Premium</strong>", "premium"]])
      re(F, new RegExp(`(<tr><td>${lab}</td>)<td class="num">\\$[\\d,]+</td>`), `{1}<td class="num">${$(r10(pet("dog", { size: "medium", lifestyle: lf }).annual.typical))}</td>`);
    re(F, /Routine vet care for a dog averages about \$\d+ per year, with a range of \$[\d,]+–\$[\d,]+\. Annual vaccines add \$\d+–\$\d+ and flea, tick, and heartworm prevention adds \$\d+–\$\d+, so planned veterinary spending totals roughly \$[\d,]+–\$[\d,]+ a year\./g,
      `Routine vet care for a dog averages about ${$(B.dog.routine_vet.typical)} per year, with a range of ${rng(B.dog.routine_vet)}. Annual vaccines add ${rng(B.dog.vaccines)} and flea, tick, and heartworm prevention adds ${rng(B.dog.preventatives)}, so planned veterinary spending totals roughly ${rng(dRV)} a year.`, 2);
  }

  /* ---------- average cost of owning a cat ---------- */
  {
    const F = "guides/average-cost-of-owning-a-cat/index.html";
    const yr = $(r10(cat.annual.typical)), mo = $(r10(cat.monthly.typical)), life = $(r100(cat.lifetime.typical)), yrs = cat.years;
    re(F, /about \$[\d,]+ over an 11-year lifetime/g, `about ${life} over an 11-year lifetime`, 2);
    re(F, /Median is roughly \$\d+\/month for an indoor adult cat\./g, `Median is roughly ${mo}/month for an indoor adult cat.`, 2);
    re(F, /with a median of about \$[\d,]+\./g, `with a median of about ${yr}.`, 2);
    re(F, /About \$[\d,]+ over a typical 11-year lifespan in 2026/g, `About ${life} over a typical 11-year lifespan in 2026`, 2);
    const vet = sum(B.cat.routine_vet, B.cat.vaccines, B.cat.dental);
    re(F, /Routine vet care for a healthy adult indoor cat runs \$\d+–\$\d+ a year, about \$\d+ typical\. Annual vaccines add \$\d+–\$\d+ and dental care \$\d+–\$\d+, so planned vet spending comes to roughly \$[\d,]+–\$[\d,]+ a year, about \$\d+ typical\./g,
      `Routine vet care for a healthy adult indoor cat runs ${rng(B.cat.routine_vet)} a year, about ${$(B.cat.routine_vet.typical)} typical. Annual vaccines add ${rng(B.cat.vaccines)} and dental care ${rng(B.cat.dental)}, so planned vet spending comes to roughly ${rng(vet)} a year, about ${$(vet.typical)} typical.`, 2);
    re(F, /about <strong>\$\d+ a month<\/strong> \(\$60–\$240\), or <strong>\$[\d,]+ a year<\/strong>/, `about <strong>${mo} a month</strong> ($60–$240), or <strong>${yr} a year</strong>`);
    re(F, /the average lifetime cost over a typical 11-year lifespan is about <strong>\$[\d,]+<\/strong>/, `the average lifetime cost over a typical 11-year lifespan is about <strong>${life}</strong>`);
    re(F, /(<tr><td>Monthly<\/td><td class="num">\$\d+<\/td><td class="num">)\$\d+/, `{1}${mo}`);
    re(F, /(<tr><td>Annual<\/td><td class="num">\$[\d,]+<\/td><td class="num">)\$[\d,]+/, `{1}${yr}`);
    re(F, /(<tr><td>First year \(incl\. one-time costs\)<\/td><td class="num">\$[\d,]+<\/td><td class="num">)\$[\d,]+/, `{1}${$(r100(cat.firstYear.typical))}`);
    re(F, /(<tr><td>Lifetime \(11 years\)<\/td><td class="num">\$[\d,]+<\/td><td class="num">)\$[\d,]+/, `{1}${life}`);
    const row = (label, o) => re(F, new RegExp(`(<tr><td>${label}</td>)<td class="num">\\$[\\d,]+</td><td class="num">\\$[\\d,]+</td><td class="num">\\$[\\d,]+</td>`), `{1}${cells(o)}`);
    row("Litter", B.cat.litter); row("Vaccines \\(annual\\)", B.cat.vaccines); row("Flea/tick &amp; heartworm", B.cat.preventatives); row("Dental care", B.cat.dental);
    if (yrs !== 11) errs.push("cat lifespan is no longer 11 years; the cat-guide patterns assume it");
  }

  /* ---------- dog vs cat lifetime ---------- */
  {
    const F = "guides/dog-vs-cat-lifetime-cost/index.html";
    re(F, /our own model puts a typical cat at about \$[\d,]+ over an 11-year lifespan/, `our own model puts a typical cat at about ${$(r100(cat.lifetime.typical))} over an 11-year lifespan`);
    re(F, /<td>\$[\d,]+–\$[\d,]+\/yr<\/td><td>\$[\d,]+–\$[\d,]+\/yr<\/td><\/tr>/, `<td>${rng(dRV)}/yr</td><td>${rng(cRV)}/yr</td></tr>`);
    re(F, /runs about \$[\d,]+–\$[\d,]+ a year for a cat and \$[\d,]+–\$[\d,]+ a year for a dog/g, `runs about ${rng(cRV)} a year for a cat and ${rng(dRV)} a year for a dog`, 2);
  }
  re("cat-cost-calculator/index.html", /Our own model puts a typical cat at about \$[\d,]+ over an 11-year life expectancy/g, `Our own model puts a typical cat at about ${$(r100(cat.lifetime.typical))} over an 11-year life expectancy`, 2);

  /* ---------- vet visit guides: routine lines and the wellness visit (exam + a year of vaccines) ---------- */
  {
    const F = "guides/dog-vet-visit-cost/index.html";
    re(F, /Adding vaccines \(\$\d+–\$\d+\) and flea, tick and heartworm preventatives \(\$\d+–\$\d+\) brings the yearly total to \$[\d,]+–\$[\d,]+\./g,
      `Adding vaccines (${rng(B.dog.vaccines)}) and flea, tick and heartworm preventatives (${rng(B.dog.preventatives)}) brings the yearly total to ${rng(dRV)}.`, 2);
    re(F, /Vaccines add \$\d+–\$\d+ and parasite preventatives \$\d+–\$\d+\./g, `Vaccines add ${rng(B.dog.vaccines)} and parasite preventatives ${rng(B.dog.preventatives)}.`, 2);
    lit(F, "Our dog cost calculator budgets $80–$300 a year for an adult dog's vaccines, about $150 typical.", `Our dog cost calculator budgets ${rng(B.dog.vaccines)} a year for an adult dog's vaccines, about ${$(B.dog.vaccines.typical)} typical.`, 1);
    re(F, /(<tr><td>Vaccines<\/td>)<td class="num">\$80<\/td><td class="num">\$150<\/td><td class="num">\$300<\/td>/, `{1}${cells(B.dog.vaccines)}`);
    re(F, /(<tr><td>Flea, tick and heartworm preventatives<\/td>)<td class="num">\$120<\/td><td class="num">\$240<\/td><td class="num">\$420<\/td>/, `{1}${cells(B.dog.preventatives)}`);
    re(F, /(<tr><td>All three lines<\/td>)<td class="num">\$300<\/td><td class="num">\$570<\/td><td class="num">\$1,170<\/td>/, `{1}${cells(dRV)}`);
    const C = "guides/cat-vet-visit-cost/index.html";
    re(C, /Adding vaccines \(\$60–\$220, the high end for an outdoor cat\) and parasite preventatives \(\$80–\$280\) brings the yearly total to \$190–\$800\./g,
      `Adding vaccines (${rng(B.cat.vaccines)}) and parasite preventatives (${rng(B.cat.preventatives)}) brings the yearly total to ${rng(cRV)}.`, 2);
    lit(C, "a year of adult-cat vaccines ($60–$160, about $110 typical)", `a year of adult-cat vaccines (${rng(P.vaccines_cat_year)}, about ${$(P.vaccines_cat_year.typical)} typical)`, 1);
    re(C, /(<tr><td>Vaccines<\/td>)<td class="num">\$60<\/td><td class="num">\$100<\/td><td class="num">\$220<\/td>/, `{1}${cells(B.cat.vaccines)}`);
    re(C, /(<tr><td>Parasite preventatives<\/td>)<td class="num">\$80<\/td><td class="num">\$160<\/td><td class="num">\$280<\/td>/, `{1}${cells(B.cat.preventatives)}`);
    re(C, /(<tr><td>All three lines<\/td>)<td class="num">\$190<\/td><td class="num">\$340<\/td><td class="num">\$800<\/td>/, `{1}${cells(cRV)}`);
    // wellness visit = exam + a year of vaccines (procedures.csv), as fix-vet-visit-ranges-2026-12.js set it
    const W = { dog: [F, "guides/affordable-vet-near-me/index.html", "guides/vet-visit-cost-without-insurance/index.html", "guides/index.html", "vet-costs/index.html"],
      cat: [C, "guides/affordable-vet-near-me/index.html", "guides/vet-visit-cost-without-insurance/index.html", "guides/index.html", "vet-costs/index.html"] };
    const WN = { [F]: [9, 0], [C]: [0, 9], "guides/affordable-vet-near-me/index.html": [5, 5], "guides/vet-visit-cost-without-insurance/index.html": [10, 10], "guides/index.html": [1, 1], "vet-costs/index.html": [1, 1] };
    for (const f of new Set([...W.dog, ...W.cat])) {
      const [nd, nc] = WN[f];
      if (nd) lit(f, "$135–$430", rng(wDog), nd);
      if (nc) lit(f, "$115–$290", rng(wCat), nc);
    }
    for (const f of [F, "guides/affordable-vet-near-me/index.html", "guides/vet-visit-cost-without-insurance/index.html"])
      lit(f, `Routine wellness visit + vaccines</td><td class="num">$135</td><td class="num">$255</td><td class="num">$430</td>`, `Routine wellness visit + vaccines</td>${cells(wDog)}`, 1);
    lit(C, `Routine wellness visit + vaccines</td><td class="num">$115</td><td class="num">$175</td><td class="num">$290</td>`, `Routine wellness visit + vaccines</td>${cells(wCat)}`, 1);
    lit(F, "about $255 typical", `about ${$(wDog.typical)} typical`, 3);
    lit(C, "about $175 typical", `about ${$(wCat.typical)} typical`, 2);
    lit("guides/affordable-vet-near-me/index.html", "about $255 typical", `about ${$(wDog.typical)} typical`, 3);
    lit("guides/affordable-vet-near-me/index.html", `Core vaccines (annual, adult dog)</td><td class="num">$80</td><td class="num">$190</td><td class="num">$300</td>`, `Core vaccines (annual, adult dog)</td>${cells(P.vaccines_dog_year)}`, 1);
    const V = "guides/vet-visit-cost-without-insurance/index.html";
    lit(V, "(about $255 typical), or", `(about ${$(wDog.typical)} typical), or`, 2);
    lit(V, "for a cat (about $175)", `for a cat (about ${$(wCat.typical)})`, 2);
  }

  /* ---------- routine care (routine vet + vaccines) on the hubs and the vet bill calculator ---------- */
  for (const H of ["guides/index.html", "vet-costs/index.html"]) {
    lit(H, "routine care with vaccines runs $180–$750 a year.", `routine care with vaccines runs ${rng(dogRoutine)} a year.`, 1);
    lit(H, "routine vet bills with vaccines $110–$520 a year.", `routine vet bills with vaccines ${rng(catRoutine)} a year.`, 1);
  }
  {
    const V = "vet-bill-calculator/index.html";
    lit(V, "$180–$750", rng(dogRoutine), 6);
    lit(V, "$110–$520", rng(catRoutine), 6);
    lit(V, "plan on about $330 a year for a dog", `plan on about ${$(dogRoutine.typical)} a year for a dog`, 2);
    lit(V, "and $180 a year for a cat", `and ${$(catRoutine.typical)} a year for a cat`, 2);
  }

  /* ---------- vaccine figures ---------- */
  {
    const F = "guides/dog-vaccine-cost/index.html";
    lit(F, "annual vaccine cost is $80–$300.", `annual vaccine cost is ${rng(B.dog.vaccines)}.`, 2);
    lit(F, "Most adult dogs total <strong>$80–$300/year</strong>.", `Most adult dogs total <strong>${rng(B.dog.vaccines)}/year</strong>.`, 1);
    lit(F, `<tr><td>Adult annual vaccines</td><td>—</td><td class="num">$80</td><td class="num">$150</td><td class="num">$300</td></tr>`, `<tr><td>Adult annual vaccines</td><td>—</td>${cells(B.dog.vaccines)}</tr>`, 1);
    const C = "guides/cat-vaccine-cost/index.html";
    lit(C, "annual vaccine cost is $60–$160.", `annual vaccine cost is ${rng(B.cat.vaccines)}.`, 2);
    lit(C, "Most adult indoor cats total <strong>$60–$160/year</strong>.", `Most adult indoor cats total <strong>${rng(B.cat.vaccines)}/year</strong>.`, 1);
    lit(C, `<tr><td>Adult annual indoor</td><td>—</td><td class="num">$60</td><td class="num">$100</td><td class="num">$160</td></tr>`, `<tr><td>Adult annual indoor</td><td>—</td>${cells(B.cat.vaccines)}</tr>`, 1);
    for (const H of ["vet-costs/index.html"]) {
      lit(H, "$80–$300/year for adult dogs; puppy series $80–$300.", `${rng(B.dog.vaccines)}/year for adult dogs; puppy series $80–$300.`, 1);
      lit(H, "<h3>Cat vaccines</h3><p class=\"muted\">$60–$220/year.", `<h3>Cat vaccines</h3><p class="muted">${rng(B.cat.vaccines)}/year.`, 1);
      lit(H, "Adult dog vaccines run $80–$300 a year", `Adult dog vaccines run ${rng(B.dog.vaccines)} a year`, 2);
    }
  }

  /* ---------- parasite prevention on state hubs ---------- */
  lit("states/florida-pet-cost/index.html", "Prevention is non-negotiable, $120–$420/year.", `Prevention is non-negotiable, ${rng(B.dog.preventatives)}/year.`, 1);
  lit("states/texas-pet-cost/index.html", "a non-negotiable cost line ($120–$420/year).", `a non-negotiable cost line (${rng(B.dog.preventatives)}/year).`, 1);

  /* ---------- ACL / CCL surgery (procedures.csv acl_surgery: CareCredit TPLO, national average and state range) ---------- */
  {
    const F = "guides/dog-acl-surgery-cost/index.html";
    // Overall range spans the page's technique table: lateral suture low ($2,000) to TTA high ($7,000).
    lit(F, "Dog ACL Surgery Cost Without Insurance: $2,000–$7,500 (2026)", "Dog ACL Surgery Cost Without Insurance: $2,000–$7,000 (2026)", 4);
    lit(F, "Dog ACL (knee) surgery costs $2,000–$7,500 without insurance. TPLO runs $4,000–$7,500,", `Dog ACL (knee) surgery costs $2,000–$7,000 without insurance. TPLO runs ${ACL},`, 3);
    lit(F, "Dog ACL (knee) surgery costs <strong>$2,000–$7,500</strong> without insurance", "Dog ACL (knee) surgery costs <strong>$2,000–$7,000</strong> without insurance", 1);
    lit(F, "TPLO (most common): <strong>$4,000–$7,500</strong>.", `TPLO (most common): <strong>${ACL}</strong> (national average ${$(acl.typical)}).`, 1);
    lit(F, "TPLO (most common): $4,000–$7,500.", `TPLO (most common): ${ACL}, national average ${$(acl.typical)}.`, 2);
    lit(F, "$4,000–$7,500 for TPLO (typically about $5,500)", `${ACL} for TPLO (national average ${$(acl.typical)})`, 2);
    lit(F, "which costs $2,000–$7,500 depending on the technique", "which costs $2,000–$7,000 depending on the technique", 2);
    lit(F, "TPLO for medium to giant breeds runs $4,000–$7,500,", `TPLO for medium to giant breeds runs ${ACL},`, 2);
    re(F, /(<tr><td>TPLO<\/td><td>[^<]*<\/td>)<td class="num">\$4,000<\/td><td class="num">\$5,500<\/td><td class="num">\$7,500<\/td>/, `{1}${cells(acl)}`);
    lit("guides/dog-broken-leg-cost/index.html", "$2,000–$7,500 for", `${ACL} for`, 2);
    lit("guides/dog-supplements/index.html", `<td class="num">$4,500 ($2,000–$7,500)</td>`, `<td class="num">${$(acl.typical)} (${ACL})</td>`, 1);
    lit("guides/dog-surgery-cost/index.html", "<strong>Torn ACL (CCL)</strong> costs $2,000–$7,500 without insurance.", `<strong>Torn ACL (CCL)</strong> costs ${ACL} without insurance for TPLO, the most common repair.`, 1);
    lit("guides/pet-surgery-cost/index.html", "ACL/CCL repair $2,000–$7,500 (TPLO $4,000–$7,500)", `ACL/CCL repair ${ACL} (TPLO)`, 2);
    lit("guides/pet-surgery-cost/index.html", "$2,000–$7,500 dog · $1,200–$4,500 cat", `${ACL} dog · $1,200–$4,500 cat`, 1);
    lit("guides/vet-visit-cost-without-insurance/index.html", "Dog ACL surgery</a> — $2,000–$7,500.", `Dog ACL surgery</a> — ${ACL}.`, 1);
    lit("vet-costs/index.html", `surgery</a></td><td class="num">$2,000</td><td class="num">$4,500</td><td class="num">$7,500</td>`, `surgery</a></td>${cells(acl)}`, 1);
    lit("vet-costs/index.html", "<h3>Dog ACL surgery</h3><p class=\"muted\">$2,000–$7,500.</p>", `<h3>Dog ACL surgery</h3><p class="muted">${ACL}.</p>`, 1);
    lit("guides/index.html", "<h3>Dog ACL surgery</h3><p class=\"muted\">$2,000–$7,500 by technique and clinic.</p>", `<h3>Dog ACL surgery</h3><p class="muted">${ACL} for TPLO, by state.</p>`, 1);
    lit("guides/is-pet-insurance-worth-it/index.html", "a single cruciate repair ($2,000–$7,500)", `a single cruciate repair (${ACL})`, 2);
  }

  /* ---------- planned C-section (procedures.csv c_section_planned) ---------- */
  {
    const F = "guides/dog-c-section-cost/index.html";
    lit(F, "$700–$2,000", CSP, 14);
    lit(F, "$1,300", $(csp.typical), 9);
    re(F, /(<td class="num">)\$700(<\/td><td class="num">)\$1,229(<\/td><td class="num">)\$2,000(<\/td>)/, `{1}${$(csp.low)}{2}${$(csp.typical)}{3}${$(csp.high)}{4}`);
    const S = "guides/dog-surgery-cost/index.html";
    lit(S, `planned</td><td class="num">$700</td><td class="num">$1,300</td><td class="num">$2,000</td>`, `planned</td>${cells(csp)}`, 1);
    lit(S, "A planned C-section is $700–$2,000;", `A planned C-section is ${CSP};`, 1);
    lit("guides/index.html", "Planned $700–$2,000; emergency", `Planned ${CSP}; emergency`, 1);
  }

  /* ---------- insurance premiums by life stage ---------- */
  {
    const F = "guides/is-pet-insurance-worth-it/index.html", pu = I.dog.puppy, se = I.dog.senior;
    lit(F, "$31–$89 a month", `${rng(pu)} a month`, 2);
    lit(F, "$78–$195 a month", `${rng(se)} a month`, 2);
    lit(F, `<tr><td>Puppy (under 1)</td><td class="num">$31</td><td class="num">$56</td><td class="num">$89</td></tr>`, `<tr><td>Puppy (under 1)</td>${cells(pu)}</tr>`, 1);
    lit(F, `<tr><td>Senior dog</td><td class="num">$78</td><td class="num">$117</td><td class="num">$195</td></tr>`, `<tr><td>Senior dog</td>${cells(se)}</tr>`, 1);
    // the engine's split for a 12-year dog (calculator.js lifetime phases): 1 puppy year, 9 adult, 2 senior at typical rates
    const dogLife = Math.round((pu.typical * 12 + I.dog.adult.typical * 12 * 9 + se.typical * 12 * 2) / 500) * 500;
    lit(F, "a dog's premiums total roughly <strong>$12,000</strong> over 12 years", `a dog's premiums total roughly <strong>${$(dogLife)}</strong> over 12 years`, 1);
    const S = "pet-insurance-vs-savings/index.html";
    lit(S, `<td>Puppy</td><td class="num">$31</td><td class="num">$56</td><td class="num">$89</td>`, `<td>Puppy</td>${cells(pu)}`, 1);
    lit(S, `<td>Senior</td><td class="num">$78</td><td class="num">$117</td><td class="num">$195</td>`, `<td>Senior</td>${cells(se)}`, 1);
  }

  /* ---------- calculator pages: base-cost tables and source lists ---------- */
  {
    const CC = "https://www.carecredit.com/vetmed/costs/";
    const F = "dog-cost-calculator/index.html";
    lit(F, `<tr><td>Vaccines</td><td class="num">$80</td><td class="num">$150</td><td class="num">$300</td></tr>`, `<tr><td>Vaccines</td>${cells(B.dog.vaccines)}</tr>`, 1);
    lit(F, `<tr><td>Heartworm / flea / tick prevention</td><td class="num">$120</td><td class="num">$240</td><td class="num">$420</td></tr>`, `<tr><td>Heartworm / flea / tick prevention</td>${cells(B.dog.preventatives)}</tr>`, 1);
    lit(F, `ASPCA pet care cost sheet</a> — preventives, grooming, supplies and first-year costs</li>`,
      `ASPCA pet care cost sheet</a> — first-year costs</li>\n        <li><a href="${CC}" rel="noopener" target="_blank">CareCredit veterinary cost data</a> (2025 Synchrony cost study) — vaccines and parasite prevention. Grooming, training, boarding, supplies and license are our estimates built from published prices; the <a href="/about/">methodology page</a> lists each basis</li>`, 1);
    const C = "cat-cost-calculator/index.html";
    lit(C, `<tr><td>Litter</td><td class="num">$120</td><td class="num">$210</td><td class="num">$480</td></tr>`, `<tr><td>Litter</td>${cells(B.cat.litter)}</tr>`, 1);
    lit(C, `<tr><td>Vaccines</td><td class="num">$60</td><td class="num">$100</td><td class="num">$220</td></tr>`, `<tr><td>Vaccines</td>${cells(B.cat.vaccines)}</tr>`, 1);
    lit(C, `<tr><td>Flea / tick / parasite prevention</td><td class="num">$80</td><td class="num">$160</td><td class="num">$280</td></tr>`, `<tr><td>Flea / tick / parasite prevention</td>${cells(B.cat.preventatives)}</tr>`, 1);
    lit(C, `<tr><td>Dental (annualized)</td><td class="num">$0</td><td class="num">$100</td><td class="num">$600</td></tr>`, `<tr><td>Dental (annualized)</td>${cells(B.cat.dental)}</tr>`, 1);
    lit(C, `ASPCA pet care cost sheet</a> — preventives, grooming, supplies and first-year costs</li>`,
      `ASPCA pet care cost sheet</a> — first-year costs</li>\n        <li><a href="${CC}" rel="noopener" target="_blank">CareCredit veterinary cost data</a> (2025 Synchrony cost study and its cat cost guide) — vaccines, parasite prevention, litter, dental care and grooming. Typical litter, dental, grooming and supplies figures are our estimates; the <a href="/about/">methodology page</a> lists each basis</li>`, 1);
  }

  /* ---------- /about/ methodology tables (from the CSV rows) ---------- */
  {
    const F = "about/index.html";
    const L = (url, text) => `<a href="${url}" rel="noopener" target="_blank">${text}</a>`;
    const CC = "https://www.carecredit.com/vetmed/costs/", CCAT = "https://www.carecredit.com/well-u/pet-care/costs-of-owning-a-cat/";
    const SRC = {
      "dog:Vaccines": `Sum of ${L(CC, "CareCredit per-vaccine averages (2025 cost study)")}`,
      "dog:Preventatives (flea/tick/heartworm)": `${L(CC, "CareCredit monthly averages (2025 cost study)")} x 12; low and high are our estimate`,
      "dog:Grooming": `Our estimate, from ${L("https://www.carecredit.com/well-u/pet-care/dog-grooming-cost/", "CareCredit grooming prices (2025)")}`,
      "dog:Training": `Our estimate, from ${L("https://www.petplace.com/article/dogs/pet-behavior-training/professional-dog-training-cost", "PetPlace training prices (2025)")}`,
      "dog:Boarding": `Our estimate, from ${L("https://www.carecredit.com/well-u/pet-care/pet-boarding-cost/", "CareCredit boarding rates (2026)")}`,
      "dog:Supplies": `Our estimate, from ${L("https://www.iii.org/fact-statistic/facts-statistics-pet-ownership-and-insurance", "APPA toy spending (via Insurance Information Institute)")}`,
      "dog:License": `Our estimate, from ${L("https://www.thurstoncountywa.gov/departments/auditor/licensing-services/license-your-pet", "county license fees (2025)")}`,
      "cat:Litter": `${L(CCAT, "CareCredit cat costs (2026)")}; typical is our estimate`,
      "cat:Vaccines": `Sum of ${L(CC, "CareCredit per-vaccine averages (2025 cost study)")}`,
      "cat:Preventatives (flea/tick/heartworm)": `${L(CC, "CareCredit monthly average (2025 cost study)")} x 12; low and high are our estimate`,
      "cat:Dental": `${L(CCAT, "CareCredit cat costs (2026)")} for the high ($59–$719, no period given; reading it as a year is our estimate); low and typical are our estimate`,
      "cat:Supplies": `Our estimate, from ${L("https://www.iii.org/fact-statistic/facts-statistics-pet-ownership-and-insurance", "APPA toy spending (via Insurance Information Institute)")}`,
      "cat:Grooming": `${L(CCAT, "CareCredit cat costs (2026)")}; typical is our estimate`,
    };
    const KEY = { Vaccines: "vaccines", "Preventatives (flea/tick/heartworm)": "preventatives", Grooming: "grooming", Training: "training", Boarding: "boarding", Supplies: "supplies", License: "license", Litter: "litter", Dental: "dental" };
    let s = get(F);
    const at = s.indexOf("(cat, U.S. average before multipliers)");
    if (at < 0) errs.push(F + ": cat table heading not found");
    let n = 0;
    const fix = (part, sp) => part.replace(/<tr><td>([^<]+)<\/td><td class="num">\$[\d,]+<\/td><td class="num">\$[\d,]+<\/td><td class="num">\$[\d,]+<\/td><td>.*?<\/td><\/tr>/g, (m, label) => {
      const k = sp + ":" + label; if (!SRC[k]) return m;
      n++; return `<tr><td>${label}</td>${cells(B[sp][KEY[label]])}<td>${SRC[k]}</td></tr>`;
    });
    s = fix(s.slice(0, at), "dog") + fix(s.slice(at), "cat");
    if (n !== 13) errs.push(`${F}: ${n} methodology rows rewritten, expected 13`);
    put(F, s);
    lit(F, "the pet care cost sheet (2021) for preventatives, grooming, training, license, litter and cat dental care (base costs) and for spay/neuter,", "the pet care cost sheet (2021) for spay/neuter,", 1);
    lit(F, "<li><strong>CareCredit (Synchrony)</strong> — published cost pages behind most procedure cost ranges, and the emergency-fund ranges</li>",
      "<li><strong>CareCredit (Synchrony)</strong> — published cost pages behind most procedure cost ranges, the emergency-fund ranges, and the vaccine, parasite prevention, litter, cat dental and cat grooming base costs</li>", 1);
    lit(F, "The adult premiums are NAPHIA's 2026 averages; the puppy, kitten and senior premiums are our estimates.",
      "The adult premiums are NAPHIA's 2026 averages; the puppy, kitten and senior premiums are our estimates: the dog puppy and senior factors are the median of published age-to-price ratios (Embrace, Spot, Insurify, 2026), and the kitten and senior cat factors are our May 2026 factors scaled to NAPHIA's 2026 average, checked against published ratios (CNBC Select, Insurify, 2026).", 1);
  }

  /* ---------- write; rebuild charts whose first table changed; bump Article dateModified ---------- */
  if (errs.length) { console.error("ABORT, nothing written\n" + errs.join("\n")); process.exit(1); }
  for (const [f, s] of writes) if (f.endsWith(".html")) writes.set(f, s.replace(/("@type":"Article",[^}]*?"dateModified":")[\d-]+"/, `$1${MODIFIED}"`));
  const firstTable = s => (s.match(/<table class="cost-table">[\s\S]*?<\/table>/) || [""])[0];
  const charted = [...writes].filter(([f, s]) => /^guides\/[^/]+\/index\.html$/.test(f) && s.includes("<!-- cost-chart -->") && firstTable(s) !== firstTable(rd(f))).map(([f]) => f.split("/")[1]);
  console.log(`${DRY ? "would write" : "writing"} ${writes.size} file(s):\n  ` + [...writes.keys()].join("\n  "));
  console.log("charts to rebuild: " + (charted.join(", ") || "none"));
  if (DRY) return;
  for (const [f, s] of writes) fs.writeFileSync(path.join(ROOT, f), s);
  // Same CSS mapping as apply-procedure-audit-2026-12.js, applied to the regenerated chart block only.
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
})().catch(e => { console.error(e); process.exit(1); });
