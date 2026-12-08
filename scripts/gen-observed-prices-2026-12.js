#!/usr/bin/env node
/* One-shot, re-runnable: the December 2026 observed clinic-price pilot.
   Reads the PRIVATE per-clinic files in _research/observed-prices/*.csv (gitignored;
   they hold clinic names and URLs) and writes only aggregates:
     1. assets/data/csv/observed-clinic-prices.csv  (state x service x clinic group)
     2. the "What clinics actually charge" section on guides/vet-costs-by-state/
        (between <!-- observed-prices --> markers) plus a Sources line.
   gen-vet-costs-by-state.js is guarded out of date, so this script owns the section.
   Rules: one value per clinic per service (midpoint of low/high, or low when the price is
   "starting at"); dog spay/neuter uses the band containing 45 lb, else the unbanded price;
   juvenile (under 6 months) prices only when no adult price is posted; rows flagged as
   inferred/garbled/snippet/not on the page are dropped; clinics noted as paused or
   discontinued are dropped; cells with fewer than 3 clinics are omitted.
   Usage: node scripts/gen-observed-prices-2026-12.js */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const ROOT = path.resolve(__dirname, "..");
const RAW = path.join(ROOT, "_research/observed-prices");
const STATES = ["CA", "FL", "NY", "OH", "TX"];
const STATE_NAME = { CA: "California", FL: "Florida", NY: "New York", OH: "Ohio", TX: "Texas", US5: "All 5 states" };
const SERVICES = ["office_exam", "dog_spay", "dog_neuter", "cat_spay", "cat_neuter", "dental_cleaning", "rabies_vaccine"];
const SERVICE_LABEL = { office_exam: "Exam", dog_spay: "Dog spay", dog_neuter: "Dog neuter", cat_spay: "Cat spay", cat_neuter: "Cat neuter", dental_cleaning: "Dental cleaning", rabies_vaccine: "Rabies vaccine" };
const GROUP = { private_general: "full_service", corporate_chain: "full_service", low_cost_nonprofit: "low_cost", shelter_clinic: "low_cost", mobile: "low_cost" };
// Clinics whose raw clinic_type misstates their price tier (the collector's own row note says so).
const CLINIC_GROUP_OVERRIDE = { CA08: "low_cost" }; // surgery/dental-focused, low-cost-level prices; not full-service
const SURGERY_ONLY = /surgery only|at surgery only/i; // e.g. rabies sold only as a spay/neuter add-on: not a standalone price
const METHOD_URL = "https://petplanwise.com/guides/vet-costs-by-state/#posted-clinic-prices"; // clinic URLs are withheld
const MIN_CLINICS = 3, COLLECTED = "2026-12", REVIEWED = "2026-12";

function parseCSV(text) { // quote-aware; the raw notes contain commas
  const out = []; let row = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(f); f = ""; if (row.some(x => x !== "")) out.push(row); row = []; }
    else f += c;
  }
  if (f !== "" || row.length) { row.push(f); out.push(row); }
  const [h, ...rest] = out;
  return rest.map(r => Object.fromEntries(h.map((k, i) => [k, (r[i] || "").trim()])));
}

/* ---------- read + filter ---------- */
const raw = STATES.flatMap(s => parseCSV(fs.readFileSync(path.join(RAW, s + ".csv"), "utf8")));
const allClinics = new Set(raw.map(r => r.clinic_id));
const BAD_ROW = /inferred|garbled|snippet|not on (the )?page/i;
const pausedClinics = new Set(raw.filter(r => /paused|discontinu/i.test(r.includes_notes + " " + r.page_date_hint)).map(r => r.clinic_id));
const dropped = { surgeryOnly: 0, flagged: 0, paused: 0, unknownType: 0, noBand: [] };
const rows = raw.filter(r => {
  if (pausedClinics.has(r.clinic_id)) { dropped.paused++; return false; }
  if (BAD_ROW.test(r.includes_notes.replace(/city inferred[^;]*/i, ""))) { dropped.flagged++; return false; } // a guessed city is not a guessed price
  if (!GROUP[r.clinic_type]) { dropped.unknownType++; return false; }
  if (SURGERY_ONLY.test(r.weight_band + " " + r.includes_notes)) { dropped.surgeryOnly++; return false; }
  return SERVICES.includes(r.service) && r.price_low !== "";
});

const value = r => r.price_high === "" ? +r.price_low : (+r.price_low + +r.price_high) / 2;
const juvenile = r => /under 6 mo/i.test(r.weight_band);
function weightRange(band) { // [lo, hi] in lb, or null when the band names no weight
  const b = band.toLowerCase();
  if (!/lb/.test(b) || /all sizes|all weights|no weight|any weight|lb not stated/.test(b)) return null;
  let m;
  if ((m = b.match(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*lb/))) return [+m[1], +m[2]];
  if ((m = b.match(/(?:under|up to)\s*(\d+(?:\.\d+)?)\s*lb/))) return [0, +m[1]];
  if ((m = b.match(/(?:over|above)\s*(\d+(?:\.\d+)?)\s*lb|(\d+(?:\.\d+)?)\s*(?:\+\s*lb|lb and above)/))) return [+(m[1] || m[2]), Infinity];
  return null;
}
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;

// one value per clinic per service
const perClinic = []; // { state, clinic, group, service, v, chain2025 }
const byKey = new Map();
for (const r of rows) { const k = r.clinic_id + "|" + r.service; if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(r); }
for (const [k, rs] of byKey) {
  let c = rs.some(r => !juvenile(r)) ? rs.filter(r => !juvenile(r)) : rs;
  const svc = rs[0].service;
  if (svc === "dog_spay" || svc === "dog_neuter") {
    const ranged = c.map(r => [r, weightRange(r.weight_band)]);
    const hit = ranged.filter(([, w]) => w && w[0] <= 45 && 45 <= w[1]).map(([r]) => r);
    const medium = c.filter(r => /\bmedium\b/i.test(r.weight_band) && !weightRange(r.weight_band));
    const unbanded = c.filter(r => !weightRange(r.weight_band) && !/small|large|giant|highest|lowest/i.test(r.weight_band));
    c = hit.length ? hit : medium.length ? medium : unbanded;
    if (!c.length) { dropped.noBand.push(k); continue; }
  }
  if (svc === "rabies_vaccine" && c.some(r => /\b1[- ]year\b|^1 year/i.test(r.weight_band)) && c.some(r => /3[- ]year/i.test(r.weight_band) && !/1/.test(r.weight_band)))
    c = c.filter(r => !/3[- ]year/i.test(r.weight_band) || /1/.test(r.weight_band)); // prefer the 1-year shot
  const r0 = c[0];
  perClinic.push({ state: r0.state, clinic: r0.clinic_id, group: CLINIC_GROUP_OVERRIDE[r0.clinic_id] || GROUP[r0.clinic_type], service: svc, v: mean(c.map(value)),
    chain2025: r0.clinic_type === "corporate_chain" && /2025/.test(r0.page_date_hint) });
}

/* ---------- aggregate ---------- */
function q(sorted, p) { // linear interpolation between order statistics
  const i = (sorted.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}
const r0 = x => Math.round(x);
const out = [];
for (const state of [...STATES, "US5"]) for (const service of SERVICES) for (const group of ["full_service", "low_cost"]) {
  const vals = perClinic.filter(p => (state === "US5" || p.state === state) && p.service === service && p.group === group);
  if (vals.length < MIN_CLINICS) continue;
  const s = vals.map(p => p.v).sort((a, b) => a - b);
  const est = vals.filter(p => p.chain2025).length;
  let note = `Prices posted on ${vals.length} clinic websites; one value per clinic (midpoint of the posted range, or the starting price)`;
  if (service === "dog_spay" || service === "dog_neuter") note += "; 40-50 lb dog where priced by weight";
  if (est) note += `; ${est} chain-clinic ${est === 1 ? "price is an estimate" : "prices are estimates"} dated May 2025`;
  note += ". Not a quote.";
  out.push({ state, service, clinic_group: group, clinics: vals.length, median: r0(q(s, 0.5)), p25: r0(q(s, 0.25)), p75: r0(q(s, 0.75)),
    min: r0(s[0]), max: r0(s[s.length - 1]), collected: COLLECTED, source_url: METHOD_URL, source_note: note, last_reviewed: REVIEWED });
}

/* ---------- privacy self-check ---------- */
const names = new Set();
for (const r of raw) {
  try { const h = new URL(r.url).hostname.replace(/^www\./, "").split(".")[0]; if (h.length > 3) names.add(h.toLowerCase()); } catch (e) { /* no url */ }
  const city = r.city.replace(/\(.*\)/, "").trim().toLowerCase(); if (city.length > 3) names.add(city);
  (r.includes_notes.match(/\b[A-Z][a-z]+(?: [A-Z][a-z]+)+\b/g) || []).forEach(n => names.add(n.toLowerCase())); // multi-word proper names in notes
}
["banfield", "vca", "petco", "petsmart", "thrive", "vetco"].forEach(n => names.add(n));
const cols = ["state", "service", "clinic_group", "clinics", "median", "p25", "p75", "min", "max", "collected", "source_url", "source_note", "last_reviewed"];
for (const row of out) for (const c of cols) {
  if (c === "source_url") { assert.strictEqual(row[c], METHOD_URL); continue; } // our own method page, never a clinic URL
  const f = String(row[c]).toLowerCase();
  assert(!f.includes("http") && !f.includes("www."), `URL leaked in ${c}: ${f}`);
  for (const n of names) assert(!new RegExp("\\b" + n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b").test(f), `clinic name/city "${n}" leaked in ${c}`);
  assert(!/^[a-z]{2}\d{2}$/.test(f), `clinic id leaked in ${c}`);
}
assert(out.every(r => r.clinics >= MIN_CLINICS && r.p25 <= r.median && r.median <= r.p75 && r.min <= r.p25 && r.p75 <= r.max));
assert.deepStrictEqual(q([1, 2, 3, 4], 0.5), 2.5);

const csvField = v => /[",]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
fs.writeFileSync(path.join(ROOT, "assets/data/csv/observed-clinic-prices.csv"), [cols.join(","), ...out.map(r => cols.map(c => csvField(r[c])).join(","))].join("\n") + "\n");

/* ---------- page section ---------- */
const nClinics = new Set(perClinic.map(p => p.clinic)).size;
const nPrices = perClinic.length;
const cell = (state, service, group) => out.find(r => r.state === state && r.service === service && r.clinic_group === group);
const money = n => "$" + n.toLocaleString("en-US");
const procs = parseCSV(fs.readFileSync(path.join(ROOT, "assets/data/csv/procedures.csv"), "utf8"));
const exam = procs.find(p => p.key === "exam_only");
const MULT = Object.fromEntries(parseCSV(fs.readFileSync(path.join(ROOT, "assets/data/csv/state-multipliers.csv"), "utf8")).map(r => [r.state, +r.multiplier]));

const td = (state, service, group) => { const c = cell(state, service, group); return c ? `<td class="num" data-v="${c.median}">${money(c.median)} <span class="muted">(${c.clinics})</span></td>` : `<td class="num muted">n/a</td>`; };
const tableRows = [...STATES, "US5"].map(s => `        <tr${s === "US5" ? ' style="font-weight:600;"' : ""}><td>${STATE_NAME[s]}, full-service</td>${SERVICES.map(v => td(s, v, "full_service")).join("")}</tr>`)
  .concat(`        <tr style="background:rgba(15,118,110,0.07);"><td>All 5 states, low-cost/nonprofit</td>${SERVICES.map(v => td("US5", v, "low_cost")).join("")}</tr>`).join("\n");

// findings, computed from the data
const fs5 = v => cell("US5", v, "full_service"), lc5 = v => cell("US5", v, "low_cost");
const ratio = v => fs5(v).median / lc5(v).median;
const snGap = ["dog_spay", "dog_neuter", "cat_spay", "cat_neuter"].filter(v => fs5(v) && lc5(v));
const lo = Math.min(...snGap.map(ratio)), hi = Math.max(...snGap.map(ratio));
const ex = fs5("office_exam");
const examCompare = ex.median > +exam.high ? "above the top of" : ex.median > +exam.typical ? `above our $${exam.typical} typical but inside` : `at or below our $${exam.typical} typical, inside`;
const examRank = STATES.filter(s => cell(s, "office_exam", "full_service")).sort((a, b) => cell(b, "office_exam", "full_service").median - cell(a, "office_exam", "full_service").median);
const idxRank = [...examRank].sort((a, b) => MULT[b] - MULT[a]);
const findings = [
  `<strong>Spay and neuter cost about a quarter to a third as much at low-cost clinics.</strong> Across the five states, the full-service median is ${lo.toFixed(1)} to ${hi.toFixed(1)} times the low-cost median: a dog spay is ${money(fs5("dog_spay").median)} against ${money(lc5("dog_spay").median)}, and a cat neuter ${money(fs5("cat_neuter").median)} against ${money(lc5("cat_neuter").median)}. Some low-cost clinics limit who can use them, for example by income, and what a price includes (bloodwork, pain medication, an e-collar) varies between clinics of both kinds.`,
  `<strong>Posted exam fees sit ${examCompare} the range in our table.</strong> The median full-service exam fee was ${money(ex.median)} (middle half ${money(ex.p25)} to ${money(ex.p75)}, ${ex.clinics} clinics), against the $${exam.low} to $${exam.high} national range and $${exam.typical} typical used above. Clinics that post an exam fee may not be typical of all clinics, so we have not changed the table.`,
  `<strong>State order is only partly what the cost index predicts.</strong> By median full-service exam fee the states rank ${examRank.map(s => `${STATE_NAME[s]} (${money(cell(s, "office_exam", "full_service").median)})`).join(", ")}; the cost index above ranks them ${idxRank.map(s => STATE_NAME[s]).join(", ")}. With ${Math.min(...examRank.map(s => cell(s, "office_exam", "full_service").clinics))} to ${Math.max(...examRank.map(s => cell(s, "office_exam", "full_service").clinics))} clinics per state, one or two clinics can move a state's median.`,
];

const section = `<!-- observed-prices -->
    <h2 id="posted-clinic-prices">What clinics actually charge: posted prices from ${nClinics} clinics in ${STATES.length} states</h2>
    <p>In December 2026 we collected the prices that veterinary clinics in California, Florida, New York, Ohio and Texas post on their own websites: ${nPrices} prices from ${nClinics} clinics, after leaving out ${allClinics.size - nClinics} clinics whose services were paused or discontinued and any price we could not read clearly from the clinic's page. The table shows the median for each service, with the number of clinics in brackets. Full-service clinics (private practices and chains) are shown separately from low-cost and nonprofit clinics, because the two price very differently. Where a clinic posts a range we use its midpoint; where it posts a starting price we use that; dog spay and neuter prices are for a 40-50 lb dog where the clinic prices by weight. Some chain prices are the chain's own estimates, dated May 2025. Samples are small, cells with fewer than 3 clinics are left out, and clinics that post prices may charge differently from clinics that do not. These are observed prices, not a quote. The full table, including the middle-half range and low and high, is in <a href="/assets/data/csv/observed-clinic-prices.csv" download>observed-clinic-prices.csv</a>.</p>
    <div style="overflow-x:auto;">
    <table class="cost-table" id="observed-prices-table">
      <thead><tr><th>Median posted price (clinics)</th>${SERVICES.map(v => `<th class="num">${SERVICE_LABEL[v]}</th>`).join("")}</tr></thead>
      <tbody>
${tableRows}
      </tbody>
    </table>
    </div>
    <p class="muted" style="font-size:14px;">${tableRows.includes("n/a") ? "n/a: fewer than 3 clinics posted this price. " : ""}Exam fees exclude vaccines and tests. Dental cleaning prices vary in what they include (bloodwork, X-rays, extractions).</p>
    <ul>
${findings.map(f => `      <li>${f}</li>`).join("\n")}
    </ul>
<!-- /observed-prices -->
`;

const PAGE = path.join(ROOT, "guides/vet-costs-by-state/index.html");
let html = fs.readFileSync(PAGE, "utf8");
if (html.includes("<!-- observed-prices -->")) html = html.replace(/<!-- observed-prices -->[\s\S]*?<!-- \/observed-prices -->\n/, section);
else {
  const anchor = /    <div style="border:1px solid var\(--border, #E5E7EB\); border-left:4px solid #0F766E;[^\n]*\n      <strong>Cite or share this data<\/strong>/;
  assert(anchor.test(html), "cite block anchor not found");
  html = html.replace(anchor, m => section + "\n" + m);
}
const SRC = `      <li><a href="/assets/data/csv/observed-clinic-prices.csv">PetPlanWise — posted prices from ${nClinics} veterinary clinics in 5 states, December 2026 (aggregate CSV)</a></li>\n`;
html = html.replace(/      <li><a href="\/assets\/data\/csv\/observed-clinic-prices\.csv">[^\n]*\n/, "");
html = html.replace(/(<section><div class="container sources">\s*<h2>Sources<\/h2>\s*<ul>\n(?:      <!-- price-sources -->[\s\S]*?<!-- \/price-sources -->\n)?)/, "$1" + SRC);
assert(html.includes(SRC), "sources list not found");
fs.writeFileSync(PAGE, html);

console.log(`raw: ${allClinics.size} clinics, ${raw.length} rows | dropped rows: ${dropped.flagged} flagged, ${dropped.paused} from paused/discontinued clinics (${[...pausedClinics].length}), ${dropped.unknownType} unknown type, ${dropped.surgeryOnly} surgery-day-only | no usable weight band: ${dropped.noBand.length}`);
console.log(`used: ${nClinics} clinics, ${nPrices} clinic-service prices | output rows: ${out.length}`);
