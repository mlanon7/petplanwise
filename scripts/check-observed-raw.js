#!/usr/bin/env node
/* File checks for the private raw clinic-price files (plan item RP1; protocol Appendix A,
   "File checks", frozen in _research/observed-prices/PROTOCOL.md):
   header matches; state equals the file name; clinic_type and service are from the lists;
   species is any, dog or cat; prices are numbers (both filled) and low is not above high;
   url starts with http; page_date_hint is none, YYYY or YYYY-MM; accessed is a date;
   clinic_id matches the state; no duplicate of clinic, service, band and species among the
   rows the generator uses (rows flagged as excluded, see EXCLUDED, are skipped for that test).
   Not checkable here: the metro-area limit, the town under 100,000, the clinic targets.
   Usage: node scripts/check-observed-raw.js              all <ST>.csv in _research/observed-prices/
          node scripts/check-observed-raw.js CO.csv ...   named files
   Exit 1 if any file fails. A built-in self-test runs first. */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const RAW = path.resolve(__dirname, "../_research/observed-prices");
const HEADER = "state,clinic_id,city,clinic_type,service,species,weight_band,price_low,price_high,includes_notes,url,page_date_hint,accessed";
const TYPES = ["private_general", "corporate_chain", "low_cost_nonprofit", "shelter_clinic", "mobile"];
const SERVICES = ["office_exam", "dog_spay", "dog_neuter", "cat_spay", "cat_neuter", "dental_cleaning", "rabies_vaccine"];
const SPECIES = ["any", "dog", "cat"];
const NUM = /^\d+(\.\d+)?$/; // a number without symbols
const HINT = /^(none|\d{4}|\d{4}-(0[1-9]|1[0-2]))$/;
// Rows kept in a raw file for the record but not used (pilot files only; new collection leaves them out).
// "city inferred" flags a guessed city, not a guessed price, so it does not exclude the row.
const EXCLUDED = /inferred|garbled|snippet|not on (the )?page|higher tier|temporary promotion|not a routine exam/i;
const excluded = notes => EXCLUDED.test(notes.replace(/city inferred[^;]*/i, ""));
const PAUSED = /paused|discontinu/i; // per row: the clinic says this service is not running

function rowsOf(text) { // quote-aware; returns arrays of raw fields, blank lines skipped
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
  if (q) out.push(["__UNCLOSED_QUOTE__"]);
  return out;
}

function validDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + "T00:00:00Z");
  return !isNaN(d) && d.toISOString().slice(0, 10) === s;
}

function check(st, text) { // returns a list of "line N: problem" strings
  const errs = [], rows = rowsOf(text.replace(/^﻿/, ""));
  if (!rows.length) return ["file is empty"];
  const [h, ...body] = rows;
  if (h.join(",") !== HEADER) errs.push("line 1: header does not match the protocol");
  const cols = HEADER.split(","), seen = new Map();
  body.forEach((r, i) => {
    const n = i + 2, bad = m => errs.push(`line ${n}: ${m}`); // shortcut: line = record number + 1; off if a field holds a newline
    if (r.length !== cols.length) return bad(`${r.length} fields, expected ${cols.length}`);
    const o = Object.fromEntries(cols.map((k, j) => [k, r[j].trim()]));
    if (o.state !== st) bad(`state "${o.state}" is not ${st}`);
    if (!new RegExp(`^${st}\\d{2}$`).test(o.clinic_id)) bad(`clinic_id "${o.clinic_id}" does not match ${st}NN`);
    if (!TYPES.includes(o.clinic_type)) bad(`clinic_type "${o.clinic_type}" not in the list`);
    if (!SERVICES.includes(o.service)) bad(`service "${o.service}" not in the list`);
    if (!SPECIES.includes(o.species)) bad(`species "${o.species}" is not any, dog or cat`);
    if (!NUM.test(o.price_low)) bad(`price_low "${o.price_low}" is not a number`);
    if (!NUM.test(o.price_high)) bad(`price_high "${o.price_high}" is not a number (a single price fills both)`);
    if (NUM.test(o.price_low) && NUM.test(o.price_high) && +o.price_low > +o.price_high) bad(`price_low ${o.price_low} is above price_high ${o.price_high}`);
    if (!/^http/.test(o.url)) bad(`url "${o.url}" does not start with http`);
    if (!HINT.test(o.page_date_hint)) bad(`page_date_hint "${o.page_date_hint}" is not none, YYYY or YYYY-MM`);
    if (!validDate(o.accessed)) bad(`accessed "${o.accessed}" is not a YYYY-MM-DD date`);
    if (excluded(o.includes_notes)) return;
    const k = [o.clinic_id, o.service, o.weight_band, o.species].join("|");
    if (seen.has(k)) bad(`duplicate of line ${seen.get(k)} (clinic, service, band, species)`); else seen.set(k, n);
  });
  return errs;
}

/* ---------- self-test: each bad row must fail, the good ones must pass ---------- */
{
  const row = (over = {}) => HEADER.split(",").map(k => ({ state: "CO", clinic_id: "CO01", city: "Denver", clinic_type: "private_general", service: "office_exam",
    species: "any", weight_band: "", price_low: "65", price_high: "65", includes_notes: '"exam, no vaccines"', url: "https://x.example/p", page_date_hint: "none", accessed: "2026-12-07" }[k] ?? "")).map((v, i) => { const k = HEADER.split(",")[i]; return k in over ? over[k] : v; }).join(",");
  const file = (...rows) => HEADER + "\n" + rows.join("\n") + "\n";
  const good = row();
  assert.deepStrictEqual(check("CO", file(good)), []);
  assert.deepStrictEqual(check("CO", file(good, row({ page_date_hint: "2026-03", service: "rabies_vaccine" }), row({ page_date_hint: "2025", service: "cat_spay", species: "cat" }))), []);
  // a second tier flagged as excluded is not a duplicate
  assert.deepStrictEqual(check("CO", file(good, row({ price_low: "95", price_high: "95", includes_notes: "comprehensive exam; higher tier (not used)" }))), []);
  const bad = {
    header: ["state,clinic_id\n" + good + "\n"],
    state: [file(row({ state: "WY" }))],
    id: [file(row({ clinic_id: "WY01" })), file(row({ clinic_id: "CO1" }))],
    type: [file(row({ clinic_type: "vet_hospital" }))],
    service: [file(row({ service: "microchip" }))],
    species: [file(row({ species: "dogs" }))],
    price: [file(row({ price_low: "$65" })), file(row({ price_low: "" })), file(row({ price_low: "90", price_high: "60" })), file(row({ price_high: "7O" })), file(row({ price_high: "" }))],
    url: [file(row({ url: "www.x.example/p" }))],
    hint: [file(row({ page_date_hint: "Last updated May 2025" })), file(row({ page_date_hint: "2025-13" }))],
    date: [file(row({ accessed: "Dec 7 2026" })), file(row({ accessed: "2026-02-30" }))],
    fields: [file(row({ includes_notes: "exam, no vaccines" }))], // unquoted comma
    duplicate: [file(good, good)],
  };
  for (const [what, list] of Object.entries(bad)) for (const text of list)
    assert(check("CO", text).length > 0, `self-test: a bad ${what} row passed: ${text}`);
  assert(!excluded("city inferred from address; exam") && excluded("value inferred from garbled table") && excluded("x; higher tier (not used)") && PAUSED.test("Program marked paused"));
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const files = args.length ? args.map(a => path.resolve(RAW, a)) : fs.readdirSync(RAW).filter(f => /^[A-Z]{2}\.csv$/.test(f)).sort().map(f => path.join(RAW, f));
  let failed = 0;
  for (const file of files) {
    const st = path.basename(file, ".csv");
    const errs = /^[A-Z]{2}$/.test(st) ? check(st, fs.readFileSync(file, "utf8")) : [`file name must be <ST>.csv`];
    if (errs.length) { failed++; console.log(`FAIL ${path.basename(file)}: ${errs.length} problem(s)`); errs.forEach(e => console.log("  " + e)); }
    else console.log(`ok   ${path.basename(file)}`);
  }
  console.log(`${files.length - failed}/${files.length} files pass (self-test passed)`);
  process.exit(failed ? 1 : 0);
}
// RP4: no clinic_id or URL host (full, or any label but the TLD) from the raw rows may appear in
// anything published. Returns assertNoIdentity(text, where). Used by gen-observed-prices.js and
// gen-vet-price-report.js. raw: row objects with clinic_id and url.
function identityGuard(raw) {
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const IDENT = [];
  for (const r of raw) {
    if (r.clinic_id) IDENT.push(new RegExp("\\b" + esc(r.clinic_id) + "\\b", "i"));
    let h; try { h = new URL(r.url).hostname.toLowerCase().replace(/^www\./, ""); } catch (e) { continue; }
    IDENT.push(new RegExp(esc(h), "i"));
    // shortcut: generic subdomain words are skipped by list, extend it if a new one trips the guard
    for (const l of h.split(".").slice(0, -1)) if (!/^(www\d*|assets|static|cdn|files|media|images?|clinic|locations|sites)$/.test(l)) IDENT.push(new RegExp("\\b" + esc(l) + "\\b", "i"));
  }
  const pats = [...new Map(IDENT.map(re => [re.source, re])).values()];
  const assertNoIdentity = (text, where) => { for (const re of pats) assert(!re.test(text), `RP4: clinic identity /${re.source}/ found in ${where}`); };
  const r = raw.find(x => x.clinic_id && /^http/.test(x.url)); // self-check: the guard must catch a planted id and host
  if (r) { assert.throws(() => assertNoIdentity(`x ${r.clinic_id} y`, "test")); assert.throws(() => assertNoIdentity(new URL(r.url).hostname, "test")); }
  assertNoIdentity.count = pats.length;
  return assertNoIdentity;
}

module.exports = { check, rowsOf, excluded, PAUSED, HEADER, identityGuard };
