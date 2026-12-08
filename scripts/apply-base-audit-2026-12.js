#!/usr/bin/env node
/* Apply the December 2026 citation audit to the base data and the state
   multipliers, then patch every page that states a figure derived from them.

   1) CSVs. base-costs, first-year-one-time, emergency-fund and life-expectancy
      gain source_url,last_reviewed columns (the loader reads by header name,
      so trailing columns are safe). Values change only where the source
      measures the same thing as the row. Rows with no page-level source keep
      their values and an empty source_url.
   2) state-multipliers.csv: multiplier = 0.5 x BEA RPP all items (2024)
      + 0.5 x BLS OEWS vet-technician mean-wage ratio (May 2025), half-up to
      2 decimals. city-multipliers.csv keeps each city's ratio to its state.
   3) Pages (see the bottom half): vet-costs-by-state, state hubs, breed FAQ
      figures (via sync-breed-faq-figures-2026-12.js), guides, NAPHIA wording.

   Idempotent: CSVs are written whole from the tables below; page edits are
   skipped once the new text is in place.
   Usage: node scripts/apply-base-audit-2026-12.js [--dry] */
"use strict";
// Already applied 2026-12. Its page wording was later removed from the site; re-running would restore it.
throw new Error("apply-base-audit-2026-12.js: already applied; do not re-run.");
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const DRY = process.argv.includes("--dry");
const REV = "2026-12";
const rd = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const writes = new Map(), errs = [];
const get = f => writes.has(f) ? writes.get(f) : rd(f);
const put = (f, s) => { if (s !== rd(f)) writes.set(f, s); else writes.delete(f); };
const csv = (header, rows) => header + "\n" + rows.map(r => r.join(",")).join("\n") + "\n";

/* ---------- 1. base data ---------- */
const III = "https://www.iii.org/fact-statistic/facts-statistics-pet-ownership-and-insurance"; // APPA 2024-25 NPOS
const ASPCA = "https://www.aspca.org/sites/default/files/pet_care_costs.pdf"; // ASPCA 2021 update
const NAPHIA = "https://naphia.org/wp-content/uploads/2026/06/NAPHIA_SOI2026_Report_HIGHLIGHTS_26-06-24.pdf"; // $836 dog / $435 cat A&I, 2025
const ADOPT = "https://www.adoptapet.com/blog/adoption/pet-adoption-fees";
const CCER = "https://www.carecredit.com/well-u/pet-care/emergency-vet-visit-cost-and-veterinary-financing/";
const MONTOYA = "https://www.frontiersin.org/articles/10.3389/fvets.2023.1082102/full";

// [species, category, low, typical, high, source_url]
const BASE = [
  ["dog", "food", 240, 420, 1200, III],          // was 480: APPA $293, ASPCA $300; capped at 1.4x the higher source
  ["dog", "treats", 60, 80, 300, III],           // was 120: APPA $60, ASPCA $60
  ["dog", "routine_vet", 100, 180, 450, III],    // was 150/300/600: APPA total vet $331 includes vaccines; 331 - 150 vaccines
  ["dog", "vaccines", 80, 150, 300, ""],
  ["dog", "preventatives", 120, 240, 420, ASPCA],
  ["dog", "grooming", 0, 240, 1200, ASPCA],
  ["dog", "training", 0, 150, 900, ASPCA],
  ["dog", "boarding", 0, 240, 900, ""],
  ["dog", "insurance", 300, 840, 1080, NAPHIA],  // was 600: NAPHIA 2025 average $836/yr
  ["dog", "supplies", 80, 180, 420, ""],
  ["dog", "license", 10, 20, 40, ASPCA],
  ["cat", "food", 180, 310, 720, III],           // was 360: APPA $194, ASPCA $225; capped at 1.4x the higher source
  ["cat", "treats", 35, 55, 180, III],           // was 40/80: APPA $42, ASPCA $36
  ["cat", "litter", 120, 210, 480, ASPCA],       // was 240: ASPCA $150 (2021); capped at 1.4x
  ["cat", "routine_vet", 50, 80, 300, III],      // was 120/240/480: APPA total vet $179 includes vaccines; 179 - 100 vaccines
  ["cat", "vaccines", 60, 100, 220, ""],
  ["cat", "preventatives", 80, 160, 280, ASPCA],
  ["cat", "dental", 0, 100, 600, ASPCA],         // annualised; ASPCA $300 is one cleaning
  ["cat", "insurance", 240, 420, 720, NAPHIA],
  ["cat", "supplies", 60, 120, 280, ""],
  ["cat", "grooming", 0, 60, 300, ""],
];
put("assets/data/csv/base-costs.csv", csv("species,category,low,typical,high,source_url,last_reviewed", BASE.map(r => [...r, REV])));

const ONE = [
  ["dog", "adoption", 50, 300, 3500, ADOPT],
  ["dog", "spay_neuter", 100, 300, 600, ASPCA],
  ["dog", "starter_kit", 150, 280, 500, ""],
  ["dog", "crate_bed", 60, 120, 280, ""],
  ["dog", "initial_vet", 150, 280, 500, ASPCA],
  ["dog", "microchip", 20, 50, 80, ASPCA],        // low was 25: ASPCA $20
  ["cat", "adoption", 25, 150, 600, ADOPT],
  ["cat", "spay_neuter", 75, 200, 400, ASPCA],
  ["cat", "starter_kit", 80, 160, 320, ASPCA],
  ["cat", "initial_vet", 120, 220, 420, ASPCA],
  ["cat", "microchip", 20, 50, 80, ASPCA],        // low was 25: ASPCA $20
];
put("assets/data/csv/first-year-one-time.csv", csv("species,category,low,typical,high,source_url,last_reviewed", ONE.map(r => [...r, REV])));

put("assets/data/csv/emergency-fund.csv", csv("species,low,typical,high,source_url,last_reviewed",
  [["dog", 1500, 3000, 6000, CCER, REV], ["cat", 1000, 2000, 4500, CCER, REV]]));

// Cats: Montoya 2023 (the same Banfield-based study as the dog rows) gives 11.18 years at birth for all
// cats. No source gives indoor-only vs indoor+outdoor figures, and Kent et al. 2022 (PLOS ONE, 3,108
// necropsies) found indoor/outdoor cats did not live significantly shorter than indoor-only cats, so
// both rows use the all-cats figure. (Was 15 / 10 with no source.)
put("assets/data/csv/life-expectancy.csv", csv("species,group,years,source_url,last_reviewed", [
  ["dog", "toy", 14, MONTOYA], ["dog", "small", 14, MONTOYA], ["dog", "medium", 12, MONTOYA],
  ["dog", "large", 11, MONTOYA], ["dog", "giant", 9, MONTOYA], ["cat", "indoor", 11, MONTOYA], ["cat", "outdoor", 11, MONTOYA],
].map(r => [...r, REV])));

// Premiums: NAPHIA publishes one all-ages average per species, so only the adult rows cite it.
{
  const F = "assets/data/csv/insurance-monthly-premium.csv";
  const lines = get(F).trim().split(/\r?\n/);
  put(F, lines.map((l, i) => {
    if (!i) return l;
    const c = l.split(","); c[5] = c[1] === "adult" ? NAPHIA : ""; c[6] = REV; return c.join(",");
  }).join("\n") + "\n");
}

/* ---------- 2. state multipliers ---------- */
const BEA = "https://apps.bea.gov/regional/zip/SARPP.zip";
const METHOD = "0.5 x BEA RPP all items 2024 + 0.5 x BLS OEWS May 2025 mean wage SOC 29-2056 state/US (series OEUS{FIPS}0000000000029205604 / OEUN000000000000029205604)";
// state: [old multiplier, BEA RPP all items 2024 / US, BLS vet-tech mean wage / US $49,120]
const ST = {
  AL: [0.92, 0.89, 0.75], AK: [1.18, 1.02, 1.30], AZ: [1.02, 1.01, 0.97], AR: [0.90, 0.87, 0.78], CA: [1.28, 1.11, 1.25],
  CO: [1.10, 1.03, 1.06], CT: [1.18, 1.04, 1.13], DE: [1.05, 1.00, 0.99], FL: [1.06, 1.03, 0.94], GA: [0.96, 0.96, 0.89],
  HI: [1.30, 1.10, 1.01], ID: [0.96, 0.95, 0.86], IL: [1.04, 1.00, 1.02], IN: [0.94, 0.93, 0.99], IA: [0.92, 0.88, 0.96],
  KS: [0.92, 0.90, 0.95], KY: [0.92, 0.90, 0.83], LA: [0.94, 0.88, 0.73], ME: [1.05, 0.97, 1.05], MD: [1.12, 1.05, 1.07],
  MA: [1.22, 1.06, 1.08], MI: [0.96, 0.96, 1.05], MN: [1.02, 0.99, 1.13], MS: [0.88, 0.87, 0.76], MO: [0.92, 0.91, 0.87],
  MT: [0.98, 0.95, 0.90], NE: [0.92, 0.90, 0.91], NV: [1.06, 1.00, 1.09], NH: [1.10, 1.04, 1.04], NJ: [1.18, 1.09, 1.07],
  NM: [0.94, 0.92, 0.88], NY: [1.30, 1.08, 1.24], NC: [0.98, 0.94, 0.98], ND: [0.94, 0.89, 0.97], OH: [0.94, 0.93, 0.98],
  OK: [0.90, 0.88, 0.86], OR: [1.10, 1.03, 1.15], PA: [1.02, 0.98, 0.96], RI: [1.10, 1.02, 1.01], SC: [0.96, 0.94, 0.88],
  SD: [0.92, 0.89, 0.89], TN: [0.94, 0.92, 0.89], TX: [0.98, 0.97, 0.86], UT: [1.00, 0.99, 0.86], VT: [1.06, 0.98, 1.03],
  VA: [1.04, 1.01, 1.11], WA: [1.16, 1.07, 1.22], WV: [0.90, 0.89, 0.80], WI: [0.96, 0.94, 0.98], WY: [0.96, 0.93, 0.80],
  DC: [1.32, 1.10, 1.33],
};
const r2 = x => Math.round(x * 100 + 1e-9) / 100; // half-up; inputs are already 2-decimal ratios
const NEW = Object.fromEntries(Object.entries(ST).map(([a, [, b, t]]) => [a, r2(0.5 * b + 0.5 * t)]));
const OLD = Object.fromEntries(Object.entries(ST).map(([a, [o]]) => [a, o]));
// self-check: a few hand-computed values
[["NY", 1.16], ["CA", 1.18], ["MS", 0.82], ["TX", 0.92], ["HI", 1.06]].forEach(([a, v]) => { if (NEW[a] !== v) throw new Error(`blend ${a} = ${NEW[a]}, expected ${v}`); });
put("assets/data/csv/state-multipliers.csv", csv("state,multiplier,bea_rpp_all_items_2024,bls_vet_tech_wage_ratio_2025,source_url,last_reviewed,method",
  Object.entries(ST).map(([a, [, b, t]]) => [a, NEW[a].toFixed(2), b.toFixed(2), t.toFixed(2), BEA, REV, METHOD])));

// city: [slug, name, state, old multiplier]; new = old x new_state / old_state
const CITY = [
  ["new-york-ny", "New York City", "NY", 1.36], ["manhattan-ny", "Manhattan", "NY", 1.45], ["brooklyn-ny", "Brooklyn", "NY", 1.30],
  ["los-angeles-ca", "Los Angeles", "CA", 1.30], ["san-francisco-ca", "San Francisco", "CA", 1.45], ["san-diego-ca", "San Diego", "CA", 1.20],
  ["miami-fl", "Miami", "FL", 1.18], ["tampa-fl", "Tampa", "FL", 1.04], ["orlando-fl", "Orlando", "FL", 1.05],
  ["austin-tx", "Austin", "TX", 1.06], ["dallas-tx", "Dallas-Fort Worth", "TX", 1.00], ["houston-tx", "Houston", "TX", 0.98],
  ["san-antonio-tx", "San Antonio", "TX", 0.92], ["chicago-il", "Chicago", "IL", 1.10], ["boston-ma", "Boston", "MA", 1.28],
  ["seattle-wa", "Seattle", "WA", 1.22], ["denver-co", "Denver", "CO", 1.14], ["phoenix-az", "Phoenix", "AZ", 1.04],
  ["atlanta-ga", "Atlanta", "GA", 1.02], ["washington-dc", "Washington DC", "DC", 1.34],
];
const CITY_NEW = Object.fromEntries(CITY.map(([s, , st, m]) => [s, r2(m * NEW[st] / OLD[st])]));
put("assets/data/csv/city-multipliers.csv", csv("slug,name,state,multiplier,last_reviewed,notes",
  CITY.map(([s, n, st]) => [s, n, st, CITY_NEW[s].toFixed(2), REV, "Unsourced estimate: old city/state ratio kept and rescaled to the 2026-12 state multiplier"])));

/* ---------- 3. pages: computed from the engine reading the CSVs above ---------- */
const def = (n, v) => Object.defineProperty(global, n, { value: v, writable: true, configurable: true });
def("localStorage", { getItem: () => null, setItem() {}, removeItem() {} });
def("document", { addEventListener() {}, querySelectorAll: () => [], querySelector: () => null,
  head: { querySelector: () => null, appendChild() {} }, createElement: () => ({ setAttribute() {}, appendChild() {} }),
  body: { insertBefore() {}, firstChild: null, appendChild() {} } });
def("window", { location: { origin: "x", pathname: "/", search: "", hash: "" }, history: {}, addEventListener() {} });
def("navigator", {});
// the engine reads the pending CSVs, so --dry shows the real result
def("fetch", url => { const f = String(url).replace(/^\//, ""); const ok = fs.existsSync(path.join(ROOT, f));
  return Promise.resolve({ ok, text: () => Promise.resolve(ok ? get(f) : "") }); });
for (const f of ["assets/data/csv-loader.js", "assets/js/calculator.js"]) eval(rd(f));

const $ = n => "$" + Math.round(n).toLocaleString("en-US");
const r5 = n => Math.round(n / 5) * 5, r10 = n => Math.round(n / 10) * 10, r100 = n => Math.round(n / 100) * 100;
const fmt5 = n => $(r5(n));
const rng = o => `${$(o.low)}–${$(o.high)}`;
const pct = m => Math.round(Math.abs(m - 1) * 100);
const AN = n => /^(8|11|18)(\D|$)/.test(String(n)) ? "an" : "a"; // "an 11-year"
const EOL = f => get(f).includes("\r\n") ? "\r\n" : "\n";
// replace or record a miss; skipped silently once the new text is present
function sub(f, from, to) {
  let s = get(f);
  if (typeof from === "string") { if (s.includes(from)) s = s.split(from).join(to); else if (!s.includes(to)) errs.push(`${f}: missing "${from.slice(0, 70)}"`); }
  else {
    // string replacements expand only {n} group references, so "$160" stays literal
    const hit = s.search(from) >= 0;
    if (!hit && !(typeof to === "string" && !/\{\d\}/.test(to) && s.includes(to))) errs.push(`${f}: no match ${from}`);
    if (hit) s = s.replace(from, typeof to === "string" ? (...g) => to.replace(/\{(\d)\}/g, (x, k) => g[k]) : to);
  }
  put(f, s);
}

(async function () {
  await window.PETCOST_DATA.ready();
  const D = window.PETCOST_DATA, E = window.PetCostEngine;
  const B = D.baseCosts, P = D.procedures;
  const sum = (...xs) => ({ low: xs.reduce((a, x) => a + x.low, 0), typical: xs.reduce((a, x) => a + x.typical, 0), high: xs.reduce((a, x) => a + x.high, 0) });
  const dogRoutine = sum(B.dog.routine_vet, B.dog.vaccines), catRoutine = sum(B.cat.routine_vet, B.cat.vaccines);
  const pet = (sp, o) => E.computePet(sp, Object.assign({ stage: "adult", state: "US", lifestyle: "standard", insurance: "no", indoor: "indoor" }, o));
  const dogM = pet("dog", { size: "medium" }), cat = pet("cat", {});

  const NAMES = { AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware", FL: "Florida", GA: "Georgia",
    HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland",
    MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey",
    NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina",
    SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming", DC: "Washington, D.C." };
  const byName = Object.fromEntries(Object.entries(NAMES).map(([a, n]) => [n, a]));
  const prose = a => a === "WA" ? "Washington state" : NAMES[a];
  const sorted = Object.keys(NEW).sort((a, b) => NEW[b] - NEW[a] || NAMES[a].localeCompare(NAMES[b]));
  const top = sorted.slice(0, 5), bot = sorted.slice(-5).reverse();
  const spread = Math.round((NEW[top[0]] / NEW[bot[0]] - 1) * 10) * 10;
  const list = xs => xs.slice(0, -1).map(prose).join(", ") + ", and " + prose(xs[xs.length - 1]);

  /* 3a. vet-costs-by-state (patched in place; see apply-procedure-audit-2026-12.js for why) */
  {
    const F = "guides/vet-costs-by-state/index.html", ex = P.physical_exam, er = P.emergency_exam;
    let rows = 0, s = get(F);
    s = s.replace(/<tr((?: [^>]*)?)><td data-v="([^"]+)">(.*?)<\/td><td class="num" data-v="[\d.]+">\d+<\/td><td class="num" data-v="\d+">([^<]*)<\/td><td class="num" data-v="\d+">([^<]*)<\/td><td class="num" data-v="\d+">[^<]*<\/td><\/tr>/g,
      (m, attr, key, cell, exCell, erCell) => {
        rows++;
        if (key === "0") return `<tr${attr}><td data-v="0">${cell}</td><td class="num" data-v="1">100</td><td class="num" data-v="${ex.typical}">${exCell}</td><td class="num" data-v="${er.typical}">${erCell}</td><td class="num" data-v="${dogRoutine.typical}">${$(dogRoutine.typical)}</td></tr>`;
        const a = byName[key]; if (!a) { errs.push(`${F}: unknown state ${key}`); return m; }
        const k = NEW[a], e = { low: r5(ex.low * k), typical: r5(ex.typical * k), high: r5(ex.high * k) }, g = { low: r5(er.low * k), typical: r5(er.typical * k), high: r5(er.high * k) };
        return `<tr${attr}><td data-v="${key}">${cell}</td><td class="num" data-v="${k}">${Math.round(k * 100)}</td><td class="num" data-v="${e.typical}">${rng(e)}</td><td class="num" data-v="${g.typical}">${rng(g)}</td><td class="num" data-v="${r5(dogRoutine.typical * k)}">${fmt5(dogRoutine.typical * k)}</td></tr>`;
      });
    if (rows !== 52) errs.push(`${F}: expected 52 table rows, found ${rows}`);
    put(F, s);
    sub(F, /routine care about \$\d+ a year for a dog/g, `routine care about ${$(dogRoutine.typical)} a year for a dog`);
    sub(F, /routine care for a dog about <strong>\$\d+ a year<\/strong>/, `routine care for a dog about <strong>${$(dogRoutine.typical)} a year</strong>`);
    sub(F, /Routine care for a healthy dog runs about \$\d+ a year\./g, `Routine care for a healthy dog runs about ${$(dogRoutine.typical)} a year.`);
    // a "$127" in the other audit's replacement string was read as "$1" + "27"
    sub(F, /and in Mississippi\.27 \(Hawaii\)/, "and $127 (Hawaii)");
    sub(F, /Prices vary by roughly \d+% across states: the same visit costs <strong>\$\d+<\/strong> typical in [^<]+? and <strong>\$\d+<\/strong> in [A-Z][a-z]+(?: [A-Z][a-z]+)?\./,
      `Prices vary by roughly ${spread}% across states: the same visit costs <strong>${fmt5(ex.typical * NEW[top[0]])}</strong> typical in ${NAMES[top[0]]} and <strong>${fmt5(ex.typical * NEW[bot[0]])}</strong> in ${NAMES[bot[0]]}.`);
    const most = `${NAMES[top[0]]} (about ${pct(NEW[top[0]])}% above the national average), followed by ${list(top.slice(1))}. A routine exam in these markets typically runs ${fmt5(ex.typical * NEW[top[4]])}–${fmt5(ex.typical * NEW[top[0]])}.`;
    sub(F, /(?:Washington, D\.C\.|[A-Z][a-z]+(?: [A-Z][a-z]+)?) \(about \d+% above the national average\), followed by .*? A routine exam in these markets typically runs \$\d+–\$\d+\./g, most);
    const least = `${NAMES[bot[0]]} (about ${pct(NEW[bot[0]])}% below the national average), followed by ${list(bot.slice(1, 4))}. A typical routine exam there costs around ${fmt5(ex.typical * NEW[bot[0]])}.`;
    sub(F, /[A-Z][a-z]+(?: [A-Z][a-z]+)? \(about \d+% below the national average\), followed by .*? A typical routine exam there costs around \$\d+\./g, least);
    const li = xs => xs.map(a => `${NAMES[a]} (index ${Math.round(NEW[a] * 100)}, typical exam ~${fmt5(ex.typical * NEW[a])})`).join(", ");
    sub(F, /(<li><strong>Most expensive:<\/strong> ).*?(\.<\/li>)/, `{1}${li(top)}{2}`);
    sub(F, /(<li><strong>Least expensive:<\/strong> ).*?(\.<\/li>)/, `{1}${li(bot)}{2}`);
    sub(F, /The cheapest-to-most-expensive spread is roughly \d+%\./g, `The cheapest-to-most-expensive spread is roughly ${spread}%.`);
    sub(F, /Budget the national \$[\d,]+–\$[\d,]+\/year for a dog's routine vet care/, `Budget the national ${rng(dogRoutine)}/year for a dog's routine vet care`);
    sub(F, /Cat routine care runs roughly \d+% less\./, `Cat routine care runs roughly ${Math.round((1 - catRoutine.typical / dogRoutine.typical) * 20) * 5}% less.`);
    const HOW_OLD = "Each state figure is the national benchmark multiplied by a per-state cost index derived from regional cost-of-living differences.";
    const HOW_NEW = `Each state figure is the national benchmark multiplied by a per-state cost index: half the state's BEA regional price parity for all items (2024) and half its mean wage for veterinary technicians relative to the U.S. average (BLS, May 2025). Annual routine care is our base routine vet care plus vaccines for a dog (${$(dogRoutine.typical)}), in line with the $331 average total veterinary spend in APPA's 2024-2025 survey.`;
    sub(F, HOW_OLD, HOW_NEW);
    const SRC = `<li><a href="https://www.bls.gov/cpi/" rel="noopener" target="_blank">BLS CPI — veterinary services</a></li>`;
    const SRC_ADD = `\n      <li><a href="${BEA}" rel="noopener" target="_blank">BEA — Regional price parities by state, 2024 (data file)</a></li>\n      <li><a href="https://www.bls.gov/oes/current/oes292056.htm" rel="noopener" target="_blank">BLS OEWS — Veterinary technologists and technicians, May 2025</a></li>`;
    if (!get(F).includes(SRC_ADD)) sub(F, SRC, SRC + SRC_ADD);
  }

  /* 3b. state hubs and guides that state a state's percentage */
  const st = (f, from, to) => sub("states/" + f + "-pet-cost/index.html", from, to);
  const cityPct = s => pct(CITY_NEW[s]);
  st("california", /~\d+% above the national average/g, `~${pct(NEW.CA)}% above the national average`);
  st("california", /roughly <strong>\d+% above the national average/, `roughly <strong>${pct(NEW.CA)}% above the national average`);
  st("california", /CA general practice exam fees are (?:about )?[\d–]+% above the national (?:median|average)\./,
    `Our California state multiplier is ${NEW.CA.toFixed(2)} (BEA price levels plus veterinary technician wages), so state-adjusted costs such as exams run about ${pct(NEW.CA)}% above the national average.`);
  st("florida", /Florida pet costs run about <strong>\d+% (?:above|below) the U\.S\. average/, `Florida pet costs run about <strong>${pct(NEW.FL)}% ${NEW.FL >= 1 ? "above" : "below"} the U.S. average`);
  st("georgia", /Georgia pet costs run roughly <strong>\d+% below the national average/, `Georgia pet costs run roughly <strong>${pct(NEW.GA)}% below the national average`);
  st("north-carolina", /North Carolina pet costs run roughly <strong>\d+% below the national average/, `North Carolina pet costs run roughly <strong>${pct(NEW.NC)}% below the national average`);
  st("texas", /Texas pet costs sit roughly <strong>[\d–]+% below the national average/, `Texas pet costs sit roughly <strong>${pct(NEW.TX)}% below the national average`);
  st("new-york", /roughly <strong>\d+% above national average<\/strong> in NYC/, `roughly <strong>${cityPct("new-york-ny")}% above national average</strong> in NYC`);
  const five = ["CA", "NY", "MA", "NJ", "DC"].map(a => NEW[a]);
  const fiveR = `${pct(Math.min(...five))}–${pct(Math.max(...five))}%`;
  sub("guides/dog-spay-cost/index.html", /CA, NY, MA, NJ, DC clinics cost [\d–]+% above national average\./, `CA, NY, MA, NJ, DC clinics cost ${fiveR} above national average.`);
  sub("guides/dog-vaccine-cost/index.html", /Urban CA, NY, MA, NJ, DC clinics charge [\d–]+% above national median\./, `Urban CA, NY, MA, NJ, DC clinics charge ${fiveR} above national average.`);

  /* 3c. dog guide */
  {
    const F = "guides/average-cost-of-owning-a-dog/index.html";
    const yr = r100(dogM.annual.typical), mo = r10(dogM.monthly.typical), life = r100(dogM.lifetime.typical), first = r100(dogM.firstYear.typical);
    const y = $(yr), m = $(mo), l = $(life);
    sub(F, /about \$[\d,]+ a year as the typical figure/g, `about ${y} a year as the typical figure`);
    sub(F, /The median is roughly \$\d+\/month\./g, `The median is roughly ${m}/month.`);
    sub(F, /Median household: about \$[\d,]+\. Giant breeds \(about \$[\d,]+ typical\) and premium-lifestyle owners \(about \$[\d,]+\)/g,
      `Median household: about ${y}. Giant breeds (about ${$(r10(pet("dog", { size: "giant" }).annual.typical))} typical) and premium-lifestyle owners (about ${$(r10(pet("dog", { size: "medium", lifestyle: "premium" }).annual.typical))})`);
    sub(F, /with about \$[\d,]+ as the typical figure, benchmarked/g, `with about ${l} as the typical figure, benchmarked`);
    sub(F, /a typical household spends about \$[\d,]+ a year \(\$\d+ a month\)/, `a typical household spends about ${y} a year (${m} a month)`);
    sub(F, /\(about \$[\d,]+ typical\)\. These are planning ranges/, `(about ${l} typical). These are planning ranges`);
    sub(F, /(<tr><td>Monthly<\/td><td class="num">\$\d+<\/td><td class="num">)\$\d+/, `{1}${m}`);
    sub(F, /(<tr><td>Annual<\/td><td class="num">\$[\d,]+<\/td><td class="num">)\$[\d,]+/, `{1}${y}`);
    sub(F, /(<tr><td>First year \(incl\. one-time costs\)<\/td><td class="num">\$[\d,]+<\/td><td class="num">)\$[\d,]+/, `{1}${$(first)}`);
    sub(F, /(<tr><td>Lifetime \(12 years\)<\/td><td class="num">\$[\d,]+<\/td><td class="num">)\$[\d,]+/, `{1}${l}`);
    const row = (label, k) => sub(F, new RegExp(`(<tr><td>${label}</td>)<td class="num">\\$[\\d,]+</td><td class="num">\\$[\\d,]+</td><td class="num">\\$[\\d,]+</td>`),
      `{1}<td class="num">${$(B.dog[k].low)}</td><td class="num">${$(B.dog[k].typical)}</td><td class="num">${$(B.dog[k].high)}</td>`);
    row("Food", "food"); row("Treats", "treats"); row("Routine vet care", "routine_vet"); row("Vaccines \\(annual\\)", "vaccines"); row("Insurance \\(optional\\)", "insurance");
    for (const [lab, sz] of [["Toy \\(under 10 lbs\\)", "toy"], ["Small \\(10-25 lbs\\)", "small"], ["Medium \\(25-60 lbs\\)", "medium"], ["Large \\(60-90 lbs\\)", "large"], ["Giant \\(90\\+ lbs\\)", "giant"]]) {
      const r = pet("dog", { size: sz });
      sub(F, new RegExp(`(<tr><td>${lab}</td><td>[^<]*</td>)<td class="num">\\$[\\d,]+</td><td class="num">\\$[\\d,]+</td>`), `{1}<td class="num">${$(r10(r.annual.typical))}</td><td class="num">${$(r100(r.lifetime.typical))}</td>`);
    }
    for (const [lab, lf] of [["<strong>Basic</strong>", "basic"], ["<strong>Standard</strong> \\(median\\)", "standard"], ["<strong>Premium</strong>", "premium"]])
      sub(F, new RegExp(`(<tr><td>${lab}</td>)<td class="num">\\$[\\d,]+</td>`), `{1}<td class="num">${$(r10(pet("dog", { size: "medium", lifestyle: lf }).annual.typical))}</td>`);
    // state table: same states, new values; most/least tags follow the data
    const ST_ROWS = ["DC", "NY", "CA", "MA", "TX", "MS", bot[0]].filter((a, i, xs) => xs.indexOf(a) === i).sort((a, b) => NEW[b] - NEW[a]);
    const label = a => a === "DC" ? "DC" : NAMES[a];
    const eff = a => (NEW[a] >= 1 ? "+" : "−") + pct(NEW[a]) + "%" + (a === top[0] ? " — most expensive" : a === bot[0] ? " — least expensive" : "");
    sub(F, /(<thead><tr><th>State<\/th><th class="num">Multiplier<\/th><th>Effect on annual cost<\/th><\/tr><\/thead>\s*<tbody>\r?\n)[\s\S]*?(\s*<\/tbody>)/,
      `{1}${ST_ROWS.map(a => `        <tr><td>${label(a)}</td><td class="num">${NEW[a].toFixed(2)}</td><td>${eff(a)}</td></tr>`).join(EOL(F))}{2}`);
  }

  /* 3d. cat guide */
  {
    const F = "guides/average-cost-of-owning-a-cat/index.html";
    const yr = $(r10(cat.annual.typical)), mo = $(r10(cat.monthly.typical)), life = $(r100(cat.lifetime.typical)), yrs = cat.years, an = AN(yrs);
    sub(F, /about \$[\d,]+ over an? (?:typical )?\d+-year lifetime/g, `about ${life} over ${an} ${yrs}-year lifetime`);
    sub(F, /Routine vet bills: \$\d+–\$\d+\./g, `Routine vet bills: ${rng(B.cat.routine_vet)}.`);
    sub(F, /Median is roughly \$\d+\/month for an indoor adult cat\./g, `Median is roughly ${mo}/month for an indoor adult cat.`);
    sub(F, /with a median of about \$[\d,]+\./g, `with a median of about ${yr}.`);
    sub(F, /About \$[\d,]+ over a typical \d+-year lifespan in 2026/g, `About ${life} over a typical ${yrs}-year lifespan in 2026`);
    const vet = sum(B.cat.routine_vet, B.cat.vaccines, B.cat.dental);
    sub(F, /Routine vet care for a healthy adult indoor cat runs \$\d+–\$\d+ a year, about \$\d+ typical\. Annual vaccines add \$\d+–\$\d+ and dental care \$\d+–\$\d+, so planned vet spending comes to roughly \$[\d,]+–\$[\d,]+ a year, about \$\d+ typical\./g,
      `Routine vet care for a healthy adult indoor cat runs ${rng(B.cat.routine_vet)} a year, about ${$(B.cat.routine_vet.typical)} typical. Annual vaccines add ${rng(B.cat.vaccines)} and dental care ${rng(B.cat.dental)}, so planned vet spending comes to roughly ${rng(vet)} a year, about ${$(vet.typical)} typical.`);
    sub(F, /about <strong>\$\d+ a month<\/strong> \(\$60–\$240\), or <strong>\$[\d,]+ a year<\/strong>/, `about <strong>${mo} a month</strong> ($60–$240), or <strong>${yr} a year</strong>`);
    sub(F, /the average lifetime cost over a typical \d+-year lifespan is about <strong>\$[\d,]+<\/strong>/, `the average lifetime cost over a typical ${yrs}-year lifespan is about <strong>${life}</strong>`);
    sub(F, /Over an? \d+-year lifespan that's about \$[\d,]+\./, `Over ${an} ${yrs}-year lifespan that's about ${$(r100(435 * yrs))}.`); // NAPHIA $435/yr
    sub(F, /Routine vet bills account for \$\d+–\$\d+ of each year\./, `Routine vet bills account for ${rng(B.cat.routine_vet)} of each year.`);
    sub(F, /(<tr><td>Monthly<\/td><td class="num">\$\d+<\/td><td class="num">)\$\d+/, `{1}${mo}`);
    sub(F, /(<tr><td>Annual<\/td><td class="num">\$[\d,]+<\/td><td class="num">)\$[\d,]+/, `{1}${yr}`);
    sub(F, /(<tr><td>First year \(incl\. one-time costs\)<\/td><td class="num">\$[\d,]+<\/td><td class="num">)\$[\d,]+/, `{1}${$(r100(cat.firstYear.typical))}`);
    sub(F, /<tr><td>Lifetime \(\d+ years\)<\/td><td class="num">(\$[\d,]+)<\/td><td class="num">\$[\d,]+/, `<tr><td>Lifetime (${yrs} years)</td><td class="num">{1}</td><td class="num">${life}`);
    const row = (label, k) => sub(F, new RegExp(`(<tr><td>${label}</td>)<td class="num">\\$[\\d,]+</td><td class="num">\\$[\\d,]+</td><td class="num">\\$[\\d,]+</td>`),
      `{1}<td class="num">${$(B.cat[k].low)}</td><td class="num">${$(B.cat[k].typical)}</td><td class="num">${$(B.cat[k].high)}</td>`);
    row("Food", "food"); row("Treats", "treats"); row("Litter", "litter"); row("Routine vet care", "routine_vet"); row("Insurance \\(optional\\)", "insurance");
    const hi = ["DC", "NY", "CA", "MA"].map(a => NEW[a]), lo = ["MS", "AR", "OK"].map(a => NEW[a]);
    const r = xs => `${Math.min(...xs).toFixed(2)}-${Math.max(...xs).toFixed(2)}`;
    sub(F, /<tr><td>DC \/ NY \/ CA \/ MA<\/td><td class="num">[\d.-]+<\/td><td>[^<]*<\/td><\/tr>/, `<tr><td>DC / NY / CA / MA</td><td class="num">${r(hi)}</td><td>+${pct(Math.min(...hi))}% to +${pct(Math.max(...hi))}%</td></tr>`);
    sub(F, /<tr><td>Texas(?: \/ national median)?<\/td><td class="num">[\d.-]+<\/td><td>[^<]*<\/td><\/tr>/, `<tr><td>Texas</td><td class="num">${NEW.TX.toFixed(2)}</td><td>−${pct(NEW.TX)}%</td></tr>`);
    sub(F, /<tr><td>Mississippi \/ Arkansas \/ OK<\/td><td class="num">[\d.-]+<\/td><td>[^<]*<\/td><\/tr>/, `<tr><td>Mississippi / Arkansas / OK</td><td class="num">${r(lo)}</td><td>−${pct(Math.max(...lo))}% to −${pct(Math.min(...lo))}%</td></tr>`);
  }

  /* 3e. other guides */
  sub("guides/dog-vs-cat-lifetime-cost/index.html", /our own model puts a typical cat at about \$[\d,]+ over an? \d+-year lifespan/, `our own model puts a typical cat at about ${$(r100(cat.lifetime.typical))} over ${AN(cat.years)} ${cat.years}-year lifespan`);
  {
    const d = sum(B.dog.routine_vet, B.dog.vaccines, B.dog.preventatives), c = sum(B.cat.routine_vet, B.cat.vaccines, B.cat.preventatives);
    const F = "guides/dog-vs-cat-lifetime-cost/index.html";
    sub(F, /<td>\$[\d,]+–\$[\d,]+\/yr<\/td><td>\$[\d,]+–\$[\d,]+\/yr<\/td><\/tr>/, `<td>${rng(d)}/yr</td><td>${rng(c)}/yr</td></tr>`);
    sub(F, /runs about \$[\d,]+–\$[\d,]+ a year for a cat and \$[\d,]+–\$[\d,]+ a year for a dog/g, `runs about ${rng(c)} a year for a cat and ${rng(d)} a year for a dog`);
  }
  for (const [g, sp] of [["puppy-first-year-cost", "dog"], ["kitten-first-year-cost", "cat"]]) {
    const o = D.firstYearOneTime[sp].microchip;
    sub(`guides/${g}/index.html`, /<tr><td>Microchip<\/td><td class="num">\$\d+<\/td><td class="num">\$\d+<\/td><td class="num">\$\d+<\/td><\/tr>/, `<tr><td>Microchip</td><td class="num">${$(o.low)}</td><td class="num">${$(o.typical)}</td><td class="num">${$(o.high)}</td></tr>`);
  }

  /* 3e2. routine vet care ranges stated on vet-cost pages */
  {
    const dr = B.dog.routine_vet, cr = B.cat.routine_vet, dv = B.dog.vaccines, cv = B.cat.vaccines;
    const dRV = sum(dr, dv, B.dog.preventatives), cRV = sum(cr, cv, B.cat.preventatives);
    const age = (sp, stg) => D.ageMultipliers[sp][stg].routine_vet;
    const r5r = (o, k) => `${fmt5(o.low * k)}–${fmt5(o.high * k)}`;
    const F = "guides/dog-vet-visit-cost/index.html";
    sub(F, /Plan on \$[\d,]+–\$[\d,]+ a year for routine vet care for a healthy adult dog, about \$\d+ typical\. Vaccines add \$\d+–\$\d+ and parasite preventatives \$\d+–\$\d+\./g,
      `Plan on ${rng(dr)} a year for routine vet care for a healthy adult dog, about ${$(dr.typical)} typical. Vaccines add ${rng(dv)} and parasite preventatives ${rng(B.dog.preventatives)}.`);
    sub(F, /our calculator budgets \$[\d,]+–\$[\d,]+ a year for a puppy and \$[\d,]+–\$[\d,]+ for a senior\./g, `our calculator budgets ${r5r(dr, age("dog", "puppy"))} a year for a puppy and ${r5r(dr, age("dog", "senior"))} for a senior.`);
    sub(F, /brings the yearly total to \$[\d,]+–\$[\d,]+\./g, `brings the yearly total to ${rng(dRV)}.`);
    sub(F, /\$[\d,]+–\$[\d,]+\/Year \(2026\)/g, `${rng(dr)}/Year (2026)`);
    sub(F, /Routine dog vet bills run \$[\d,]+–\$[\d,]+ a year\./g, `Routine dog vet bills run ${rng(dr)} a year.`);
    sub(F, /Routine vet bills for a healthy adult dog run \$[\d,]+–\$[\d,]+ a year, with about \$\d+ typical\. Adding vaccines \(\$\d+–\$\d+\)/g, `Routine vet bills for a healthy adult dog run ${rng(dr)} a year, with about ${$(dr.typical)} typical. Adding vaccines (${rng(dv)})`);
    sub(F, /routine vet bills for a healthy adult dog run <strong>\$[\d,]+–\$[\d,]+<\/strong>, about \$\d+ typical/, `routine vet bills for a healthy adult dog run <strong>${rng(dr)}</strong>, about ${$(dr.typical)} typical`);
    sub(F, /Applying its size multipliers to the \$[\d,]+–\$[\d,]+ adult baseline/, `Applying its size multipliers to the ${rng(dr)} adult baseline`);
    for (const [lab, sz] of [["Toy \\(under 10 lb\\)", "toy"], ["Small \\(10–25 lb\\)", "small"], ["Medium \\(25–60 lb\\)", "medium"], ["Large \\(60–90 lb\\)", "large"], ["Giant \\(90\\+ lb\\)", "giant"]]) {
      const k = D.sizeMultipliers[sz];
      sub(F, new RegExp(`(<tr><td>${lab}</td>)<td class="num">\\$[\\d,]+</td><td class="num">\\$[\\d,]+</td><td class="num">\\$[\\d,]+</td>`), `{1}<td class="num">${fmt5(dr.low * k)}</td><td class="num">${fmt5(dr.typical * k)}</td><td class="num">${fmt5(dr.high * k)}</td>`);
    }
    // state sentence: exam ranges and annual routine care by state, from the multipliers
    const ex = P.physical_exam, exS = a => `${fmt5(ex.low * NEW[a])}–${fmt5(ex.high * NEW[a])}`;
    sub(F, /The same routine exam runs \$\d+–\$\d+ in [A-Z][a-z]+ and \$\d+–\$\d+ in [^(]*?\. California \(\$\d+–\$\d+\) and New York \(\$\d+–\$\d+\) sit near the top; Texas \(\$\d+–\$\d+\) is (?:close to|a little below) the national \$\d+–\$\d+\. Annual routine care (?:plus vaccines )?for a dog ranges from about \$\d+ to \$\d+ by state\./,
      `The same routine exam runs ${exS(bot[0])} in ${NAMES[bot[0]]} and ${exS(top[0])} in ${NAMES[top[0]].replace(/\.$/, "")}. California (${exS("CA")}) and New York (${exS("NY")}) sit near the top; Texas (${exS("TX")}) is a little below the national ${rng(ex)}. Annual routine care plus vaccines for a dog ranges from about ${fmt5(dogRoutine.typical * NEW[bot[0]])} to ${fmt5(dogRoutine.typical * NEW[top[0]])} by state.`);
    sub("guides/average-cost-of-owning-a-dog/index.html", /Routine vet care for a dog averages about \$\d+ per year, with a range of \$[\d,]+–\$[\d,]+\. Annual vaccines add \$\d+–\$\d+ and flea, tick, and heartworm prevention adds \$\d+–\$\d+, so planned veterinary spending totals roughly \$[\d,]+–\$[\d,]+ a year\./g,
      `Routine vet care for a dog averages about ${$(dr.typical)} per year, with a range of ${rng(dr)}. Annual vaccines add ${rng(dv)} and flea, tick, and heartworm prevention adds ${rng(B.dog.preventatives)}, so planned veterinary spending totals roughly ${rng(dRV)} a year.`);
    const C = "guides/cat-vet-visit-cost/index.html";
    sub(C, /Routine cat vet bills run \$\d+–\$\d+ a year;/g, `Routine cat vet bills run ${rng(cr)} a year;`);
    sub(C, /Routine vet bills for a healthy adult cat run \$\d+–\$\d+ a year, with about \$\d+ typical\. Adding vaccines \(\$\d+–\$\d+\) and parasite preventatives \(\$\d+–\$\d+\) brings the yearly total to \$[\d,]+–\$[\d,]+\./g,
      `Routine vet bills for a healthy adult cat run ${rng(cr)} a year, with about ${$(cr.typical)} typical. Adding vaccines (${rng(cv)}) and parasite preventatives (${rng(B.cat.preventatives)}) brings the yearly total to ${rng(cRV)}.`);
    sub(C, /routine vet bills for a healthy adult cat run <strong>\$\d+–\$\d+<\/strong>, about \$\d+ typical/, `routine vet bills for a healthy adult cat run <strong>${rng(cr)}</strong>, about ${$(cr.typical)} typical`);
    for (const H of ["guides/index.html", "vet-costs/index.html"]) {
      sub(H, /routine care runs \$[\d,]+–\$[\d,]+ a year\./g, `routine care with vaccines runs ${rng(dogRoutine)} a year.`);
      sub(H, /routine vet bills \$[\d,]+–\$[\d,]+ a year\./g, `routine vet bills with vaccines ${rng(catRoutine)} a year.`);
    }
    const V = "vet-bill-calculator/index.html";
    sub(V, /Budget \$[\d,]+–\$[\d,]+ a year for a dog's routine vet care, \$[\d,]+–\$[\d,]+ for a cat\./g, `Budget ${rng(dogRoutine)} a year for a dog's routine vet care and vaccines, ${rng(catRoutine)} for a cat.`);
    sub(V, /Start with routine care, which runs about \$[\d,]+–\$[\d,]+ a year for a dog and \$[\d,]+–\$[\d,]+ for a cat\./g, `Start with routine care and vaccines, which run about ${rng(dogRoutine)} a year for a dog and ${rng(catRoutine)} for a cat.`);
    sub(V, /For routine care, plan on about \$\d+ a year for a dog \(\$[\d,]+–\$[\d,]+\) and \$\d+ a year for a cat \(\$[\d,]+–\$[\d,]+\)\./g,
      `For routine care including vaccines, plan on about ${$(dogRoutine.typical)} a year for a dog (${rng(dogRoutine)}) and ${$(catRoutine.typical)} a year for a cat (${rng(catRoutine)}).`);
  }

  /* 3f. homepage static fallback (the script overwrites it on load) */
  {
    const F = "index.html", mo = dogM.monthly, lo = Math.round(mo.low), ty = Math.round(mo.typical), hi = Math.round(mo.high);
    sub(F, /(id="hp-strip-amt">)\$\d+(<\/strong>\/month <span id="hp-strip-rng">)\(low \$\d+, high \$\d+\)/, `{1}$${ty}{2}(low $${lo}, high $${hi})`);
    sub(F, /(id="hp-monthly">)\$\d+/, `{1}$${ty}`);
    sub(F, /data-v="\$\d+" style="left:[\d.]+%"/, `data-v="$${ty}" style="left:${((ty - lo) / (hi - lo) * 100).toFixed(1)}%"`);
    sub(F, /(id="hp-low">)\$\d+/, `{1}$${lo}`);
    sub(F, /(id="hp-high">)\$\d+/, `{1}$${hi}`);
    sub(F, /(id="hp-annual">)\$[\d,]+/, `{1}${$(dogM.annual.typical)}`);
    sub(F, /(id="hp-lifetime">)\$[\d,]+/, `{1}${$(dogM.lifetime.typical)}`);
  }

  /* 3g. two breed pages the FAQ sync script cannot parse */
  {
    const b = pet("dog", { breed: "beagle" });
    sub("breeds/beagle-cost/index.html", /\$26,300/g, $(r100(b.lifetime.typical)));
    const mc = pet("cat", { breed: "maine-coon" });
    sub("breeds/maine-coon-cat-cost/index.html", /\$1,500–\$3,200/g, `${$(r100(mc.annual.typical))}–$3,200`);
    sub("breeds/maine-coon-cat-cost/index.html", /Lifetime: <strong>\$[\d,]+–\$45,000/, `Lifetime: <strong>${$(Math.floor(mc.lifetime.typical / 1000) * 1000)}–$45,000`);
  }

  /* 3h. NAPHIA wording: it publishes one all-ages average per species, not a range or a per-age premium */
  {
    const prem = D.insurance.monthlyPremium, avg = { dog: 836, cat: 435 }; // NAPHIA 2026 highlights, 2025 averages
    const walk = (d, out) => { for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
      if (/^(node_modules|\.git|\.claude|docs|audit|scripts|tests|_research|assets)$/.test(e.name)) continue;
      const p = d ? d + "/" + e.name : e.name; if (e.isDirectory()) walk(p, out); else if (e.name.endsWith(".html")) out.push(p); } return out; };
    const reps = [
      [/NAPHIA's 2026 report puts a typical adult (dog|cat) accident-and-illness premium at about \$\d+–\$\d+ a month \(\$\d+ typical\)\./g,
        (m, sp) => `NAPHIA's 2026 report puts the average ${sp} accident-and-illness premium at $${avg[sp]} a year, about $${prem[sp].adult.typical} a month; our planning range for an adult ${sp} is $${prem[sp].adult.low}–$${prem[sp].adult.high} a month.`],
      [/based on NAPHIA-aligned averages checked 2026-12/g, () => "our estimates, with the adult typical set to NAPHIA's all-ages average (checked 2026-12)"],
      [/NAPHIA-aligned averages, checked 2026-12/g, () => "typical set to NAPHIA's all-ages average, checked 2026-12"],
      [/\(NAPHIA-aligned, checked 2026-12\)/g, () => "(typical set to NAPHIA's all-ages average, checked 2026-12)"],
    ];
    let n = 0;
    for (const f of walk("", [])) { const s = get(f); let t = s; for (const [re, fn] of reps) t = t.replace(re, fn); if (t !== s) { n++; put(f, t); } }
    console.log("NAPHIA wording fixed on " + n + " page(s)");
  }

  /* 3i. about page: base tables straight from base-costs.csv, multiplier text */
  {
    const F = "about/index.html";
    const LBL = { food: "Food", treats: "Treats", litter: "Litter", routine_vet: "Routine vet", vaccines: "Vaccines", preventatives: "Preventatives (flea/tick/heartworm)",
      grooming: "Grooming", training: "Training", boarding: "Boarding", dental: "Dental", insurance: "Pet insurance (optional)", supplies: "Supplies", license: "License" };
    const SRCL = { [III]: "APPA 2024-2025 survey (via Insurance Information Institute)", [ASPCA]: "ASPCA cost sheet (2021)", [NAPHIA]: "NAPHIA 2026 average premium" };
    const srcFor = (sp, k, u) => k === "routine_vet" ? "APPA total vet spend minus our vaccine figure" : (SRCL[u] || "Our estimate (no public source states a comparable figure)");
    const order = { dog: ["food", "treats", "routine_vet", "vaccines", "preventatives", "grooming", "training", "boarding", "insurance", "supplies", "license"],
      cat: ["food", "treats", "litter", "routine_vet", "vaccines", "preventatives", "dental", "insurance", "supplies", "grooming"] };
    const url = Object.fromEntries(BASE.map(r => [r[0] + "/" + r[1], r[5]]));
    for (const sp of ["dog", "cat"]) {
      const body = order[sp].map(k => { const v = B[sp][k], u = url[sp + "/" + k];
        const src = u ? `<a href="${u}" rel="noopener" target="_blank">${srcFor(sp, k, u)}</a>` : srcFor(sp, k, u);
        return `        <tr><td>${LBL[k]}</td><td class="num">${$(v.low)}</td><td class="num">${$(v.typical)}</td><td class="num">${$(v.high)}</td><td>${src}</td></tr>`; }).join(EOL(F));
      sub(F, new RegExp(`(<h3>Annual base cost ranges \\(${sp}, U\\.S\\. average before multipliers\\)</h3>\\s*<table class="cost-table">\\s*<thead>.*?</thead>\\s*<tbody>\\r?\\n)[\\s\\S]*?(\\r?\\n\\s*</tbody>)`), `{1}${body}{2}`);
    }
    sub(F, /<li><strong>State:<\/strong> [^<]*Applied only to/, `<li><strong>State:</strong> ${NEW[bot[0]].toFixed(2)} (${bot[0]}) to ${NEW[top[0]].toFixed(2)} (${top[0]}). Each is half the state's BEA regional price parity for all items (2024) and half its mean wage for veterinary technicians relative to the U.S. average (BLS, May 2025). Applied only to`);
    sub(F, /\(e\.g\. Manhattan [\d.]+\) replaces the state multiplier when chosen\.(?: City values are our estimates\.)*/,`(e.g. Manhattan ${CITY_NEW["manhattan-ny"].toFixed(2)}) replaces the state multiplier when chosen. City values are our estimates.`);
    sub(F, "State multipliers approximate vet labor cost-of-living differences.", "State multipliers blend regional price levels with veterinary technician wages; they are state averages, not local prices.");
    sub(F, "<li><strong>NAPHIA</strong> — 2024 State of the Industry (pet insurance premiums)</li>", "<li><strong>NAPHIA</strong> — 2026 State of the Industry (pet insurance premiums)</li>");
    if (!get(F).includes("<strong>BEA and BLS OEWS</strong>")) sub(F, "<li><strong>BLS CPI</strong> — Veterinary services index, regional breakdowns</li>", "<li><strong>BLS CPI</strong> — Veterinary services index, regional breakdowns</li>\n      <li><strong>BEA and BLS OEWS</strong> — Regional price parities (2024) and veterinary technician wages by state (May 2025), for state multipliers</li>");
  }

  /* 3j. Article dateModified on patched pages */
  for (const [f, s] of writes) if (f.endsWith(".html")) writes.set(f, s.replace(/("dateModified":\s*")[\d-]+"/, (m, p) => p + "2026-12-06\""));

  /* ---------- write, then rebuild charts whose first table changed ---------- */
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
    require("child_process").execFileSync(process.execPath, [path.join(__dirname, "add-cost-charts.js"), ...charted], { cwd: ROOT, stdio: "inherit" });
    for (const g of charted) { const f = path.join(ROOT, "guides", g, "index.html"); fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace(/<!-- cost-chart -->[\s\S]*?<!-- \/cost-chart -->/, polish)); }
  }
  console.log("charts rebuilt: " + (charted.join(", ") || "none"));
  // breed FAQ / quick-answer figures follow the engine
  require("child_process").execFileSync(process.execPath, [path.join(__dirname, "sync-breed-faq-figures-2026-12.js")], { cwd: ROOT, stdio: "inherit" });
})().catch(e => { console.error(e); process.exit(1); });
