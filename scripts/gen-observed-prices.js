#!/usr/bin/env node
/* Re-runnable generator for the observed clinic-price data (plan item RP1).
   Generalised from scripts/gen-observed-prices-2026-12.js, which stays as the record of
   the five-state pilot. Protocol: _research/observed-prices/PROTOCOL.md.
   States are the <ST>.csv files present in _research/observed-prices/; names come from
   assets/data/csv/state-multipliers.csv. Check raw files first: node scripts/check-observed-raw.js
   Reads the PRIVATE per-clinic files in _research/observed-prices/*.csv (gitignored;
   they hold clinic names and URLs) and writes only aggregates:
     1. assets/data/csv/observed-clinic-prices.csv  (state x service x clinic group)
     2. a three-sentence summary on guides/vet-costs-by-state/ (between <!-- observed-prices -->
        markers) that links to /vet-price-report/, plus a Sources line. The report page itself is
        built from the CSV by scripts/gen-vet-price-report.js.
   gen-vet-costs-by-state.js is guarded out of date, so this script owns the section.
   Rules: one value per clinic per service (midpoint of low/high); dog spay/neuter uses the
   band containing 45 lb, else "medium", else the unbanded price; juvenile (under 6 months)
   prices only when no adult price is posted; rows flagged excluded (inferred, garbled,
   snippet, not on the page, higher tier, temporary promotion, not a routine exam) are dropped; rows noted paused or discontinued are
   dropped (that row only); a corporate_chain price dated before the collection year is
   published as the chain's estimate; cells with fewer than 3 clinics are omitted. A state
   meets the minimum when its full-service office_exam cell is published.
   Refuses to run unless every raw file passes check-observed-raw.js.
   Usage: node scripts/gen-observed-prices.js [--states CA,FL,...] */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const { check, excluded, PAUSED, identityGuard } = require("./check-observed-raw");
const ROOT = path.resolve(__dirname, "..");
const RAW = path.join(ROOT, "_research/observed-prices");
const ONLY = process.argv.includes("--states") ? process.argv[process.argv.indexOf("--states") + 1].split(",") : null; // e.g. --states CA,FL
const STATES = fs.readdirSync(RAW).filter(f => /^[A-Z]{2}\.csv$/.test(f)).map(f => f.slice(0, 2)).filter(s => !ONLY || ONLY.includes(s)).sort();
assert(STATES.length, "no <ST>.csv files in " + RAW);
for (const s of STATES) { const e = check(s, fs.readFileSync(path.join(RAW, s + ".csv"), "utf8")); assert(!e.length, `${s}.csv fails the file checks (run node scripts/check-observed-raw.js):\n  ` + e.join("\n  ")); }
const ALL = "US" + STATES.length; // the all-states aggregate key, US5 for the pilot
const SERVICES = ["office_exam", "dog_spay", "dog_neuter", "cat_spay", "cat_neuter", "dental_cleaning", "rabies_vaccine"];
const GROUP = { private_general: "full_service", corporate_chain: "full_service", low_cost_nonprofit: "low_cost", shelter_clinic: "low_cost", mobile: "low_cost" };
// Clinics whose raw clinic_type misstates their price tier (the collector's own row note says so).
const CLINIC_GROUP_OVERRIDE = { CA08: "low_cost", NJ06: "low_cost", OK01: "low_cost", OR14: "low_cost", DC06: "low_cost", WI08: "full_service", KS09: "full_service" }; // CA08, NJ06, OK01, OR14, DC06: spay/neuter- or surgery-focused, not full-service; WI08: nonprofit, KS09: house-call vet, both charging full-service prices
const SURGERY_ONLY = /surgery only|at surgery only/i; // rabies sold only as a spay/neuter add-on: not a standalone price (vaccine rows only)
const METHOD_URL = "https://petplanwise.com/vet-price-report/#method"; // clinic URLs are withheld
const MIN_CLINICS = 3;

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
const STATE_ROWS = parseCSV(fs.readFileSync(path.join(ROOT, "assets/data/csv/state-multipliers.csv"), "utf8"));
const STATE_NAME = Object.fromEntries(STATE_ROWS.map(r => [r.state, r.name]));
STATE_NAME[ALL] = STATES.includes("DC") ? `All ${STATES.length - 1} states and D.C.` : `All ${STATES.length} states`;
for (const s of STATES) assert(STATE_NAME[s], `${s}.csv: no name for ${s} in state-multipliers.csv`);
const listJoin = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
const orList = a => listJoin(a).replace(/ and ([^,]*)$/, " or $1");

/* ---------- read + filter ---------- */
const raw = STATES.flatMap(s => parseCSV(fs.readFileSync(path.join(RAW, s + ".csv"), "utf8")));
const allClinics = new Set(raw.map(r => r.clinic_id));
// collection window from the accessed dates
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthName = ym => MONTHS[+ym.slice(5, 7) - 1] + " " + ym.slice(0, 4);
const accessed = raw.map(r => r.accessed.slice(0, 7)).sort();
const FIRST = accessed[0], LAST = accessed[accessed.length - 1];
const COLLECTED = FIRST === LAST ? FIRST : `${FIRST} to ${LAST}`, REVIEWED = LAST;
const WINDOW = FIRST === LAST ? monthName(FIRST) : `${monthName(FIRST)} to ${monthName(LAST)}`;
const IN_WINDOW = FIRST === LAST ? `In ${WINDOW}` : `Between ${monthName(FIRST)} and ${monthName(LAST)}`;
const COLLECTION_YEAR = +FIRST.slice(0, 4);
const dropped = { surgeryOnly: 0, flagged: 0, paused: 0, unknownType: 0, noBand: [] };
const rows = raw.filter(r => {
  if (PAUSED.test(r.includes_notes)) { dropped.paused++; return false; }
  if (excluded(r.includes_notes)) { dropped.flagged++; return false; }
  if (!GROUP[r.clinic_type]) { dropped.unknownType++; return false; }
  if (r.service === "rabies_vaccine" && SURGERY_ONLY.test(r.weight_band + " " + r.includes_notes)) { dropped.surgeryOnly++; return false; }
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
const perClinic = []; // { state, clinic, group, service, v, estDate }
// a chain price whose page date is before the collection year is the chain's estimate; returns its date label, or ""
const chainEstimate = r => r.clinic_type === "corporate_chain" && /^\d{4}/.test(r.page_date_hint) && +r.page_date_hint.slice(0, 4) < COLLECTION_YEAR
  ? (r.page_date_hint.length === 7 ? monthName(r.page_date_hint) : r.page_date_hint) : "";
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
    estDate: chainEstimate(r0), chain: r0.clinic_type === "corporate_chain" && !CLINIC_GROUP_OVERRIDE[r0.clinic_id] });
}

/* ---------- aggregate ---------- */
function q(sorted, p) { // linear interpolation between order statistics
  const i = (sorted.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}
const r0 = x => Math.round(x);
const out = [];
for (const state of [...STATES, ALL]) for (const service of SERVICES) for (const group of ["full_service", "low_cost"]) {
  const vals = perClinic.filter(p => (state === ALL || p.state === state) && p.service === service && p.group === group);
  if (vals.length < MIN_CLINICS) continue;
  const s = vals.map(p => p.v).sort((a, b) => a - b);
  const estV = vals.filter(p => p.estDate), est = estV.length;
  let note = `Prices posted on ${vals.length} clinic websites; one value per clinic (midpoint of the posted range, or the starting price)`;
  if (service === "dog_spay" || service === "dog_neuter") note += "; 40-50 lb dog where priced by weight";
  if (est) note += `; ${est} chain-clinic ${est === 1 ? "price is an estimate" : "prices are estimates"} dated ${orList([...new Set(estV.map(p => p.estDate))])}`;
  if (vals.every(p => p.chain)) note += "; every value here is from a chain clinic, so this reflects chain pricing, not independent clinics";
  note += ". Not a quote.";
  out.push({ state, service, clinic_group: group, clinics: vals.length, median: r0(q(s, 0.5)), p25: r0(q(s, 0.25)), p75: r0(q(s, 0.75)),
    min: r0(s[0]), max: r0(s[s.length - 1]), collected: COLLECTED, source_url: METHOD_URL, source_note: note, last_reviewed: REVIEWED });
}

/* ---------- privacy self-check ---------- */
const names = new Set();
for (const r of raw) {
  try { const p = new URL(r.url).hostname.split("."), h = p[p.length - 2] || p[0]; /* the domain label, not a generic subdomain such as "clinic." */ if (h.length > 3) names.add(h.toLowerCase()); } catch (e) { /* no url */ }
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
  if (c !== "state") assert(!/^[a-z]{2}\d{2}$/.test(f), `clinic id leaked in ${c}`); // the state column holds our own keys, e.g. the "US51" aggregate
}
assert(out.every(r => r.clinics >= MIN_CLINICS && r.p25 <= r.median && r.median <= r.p75 && r.min <= r.p25 && r.p75 <= r.max));
assert.deepStrictEqual(q([1, 2, 3, 4], 0.5), 2.5);

const assertNoIdentity = identityGuard(raw); // RP4

const csvField = v => /[",]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
const csvText = [cols.join(","), ...out.map(r => cols.map(c => csvField(r[c])).join(","))].join("\n") + "\n";
assertNoIdentity(csvText, "observed-clinic-prices.csv");
fs.writeFileSync(path.join(ROOT, "assets/data/csv/observed-clinic-prices.csv"), csvText);

/* ---------- page section ---------- */
const nClinics = new Set(perClinic.map(p => p.clinic)).size;
const nPrices = perClinic.length;
const cell = (state, service, group) => out.find(r => r.state === state && r.service === service && r.clinic_group === group);
const money = n => "$" + n.toLocaleString("en-US");
const metStates = STATES.filter(s => cell(s, "office_exam", "full_service"));
const exFS = cell(ALL, "office_exam", "full_service"), exLC = cell(ALL, "office_exam", "low_cost");
const section = `<!-- observed-prices -->
    <h2 id="posted-clinic-prices">What clinics post: prices from ${nClinics} clinic websites</h2>
    <p>${IN_WINDOW} we collected ${nPrices.toLocaleString("en-US")} prices that ${nClinics} veterinary clinics in ${STATE_NAME[ALL].replace(/^All/, "all")} post on their own websites. The median full-service exam fee was ${money(exFS.median)} (${exFS.clinics} clinics)${exLC ? ` and the median low-cost exam fee ${money(exLC.median)} (${exLC.clinics} clinics)` : ""}, and ${metStates.length} of the ${STATES.length} had enough clinics for a state figure. The state map, the full table, the method and the limits are in our <a href="/vet-price-report/">vet price report</a>; these are posted prices, not quotes.</p>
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
const SRC = `      <li><a href="/assets/data/csv/observed-clinic-prices.csv">PetPlanWise — posted prices from ${nClinics} veterinary clinics in ${STATES.length} states, ${WINDOW} (aggregate CSV)</a></li>\n`;
html = html.replace(/      <li><a href="\/assets\/data\/csv\/observed-clinic-prices\.csv">[^\n]*\n/, "");
html = html.replace(/(<section><div class="container sources">\s*<h2>Sources<\/h2>\s*<ul>\n(?:      <!-- price-sources -->[\s\S]*?<!-- \/price-sources -->\n)?)/, "$1" + SRC);
assert(html.includes(SRC), "sources list not found");
assertNoIdentity(section + SRC, "guides/vet-costs-by-state (generated section)");
fs.writeFileSync(PAGE, html);
const written = parseCSV(fs.readFileSync(path.join(ROOT, "assets/data/csv/observed-clinic-prices.csv"), "utf8"));
assert(written.every(r => +r.clinics >= MIN_CLINICS), `RP4: a published cell has fewer than ${MIN_CLINICS} clinics`);
console.log(`RP4: no clinic id or URL host (${assertNoIdentity.count} patterns) in the CSV or generated HTML; all ${written.length} cells have >= ${MIN_CLINICS} clinics`);

console.log(`raw: ${allClinics.size} clinics, ${raw.length} rows, collected ${COLLECTED} | dropped rows: ${dropped.flagged} flagged, ${dropped.paused} paused/discontinued, ${dropped.unknownType} unknown type, ${dropped.surgeryOnly} surgery-day-only | no usable weight band: ${dropped.noBand.length}`);
console.log(`used: ${nClinics} clinics, ${nPrices} clinic-service prices | output rows: ${out.length}`);
// minimum (Appendix A): the state's full-service office_exam cell is published, so its map tile can show a median
console.log("state  raw clinics  used clinics  cells  full-service exam clinics  minimum");
let met = 0;
for (const s of STATES) {
  const ex = cell(s, "office_exam", "full_service"); if (ex) met++;
  console.log(`${s}     ${String(new Set(raw.filter(r => r.state === s).map(r => r.clinic_id)).size).padEnd(13)}${String(new Set(perClinic.filter(p => p.state === s).map(p => p.clinic)).size).padEnd(14)}${String(out.filter(r => r.state === s).length).padEnd(7)}${String(ex ? ex.clinics : 0).padEnd(27)}${ex ? "met" : "NOT MET"}`);
}
console.log(`${met} of ${STATES.length} states meet the minimum`);
