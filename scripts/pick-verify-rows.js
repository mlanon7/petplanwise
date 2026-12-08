#!/usr/bin/env node
/* Picks the five rows per state that a fresh agent re-opens to verify (plan item RP3;
   protocol Appendix A, "Verification"). Deterministic: the order is a PRNG seeded by the state
   code, so a re-run picks the same rows. Only rows the generator can use are eligible (not
   flagged excluded, not paused, not surgery-only). Picks spread first across clinics and
   services, then clinics only, then anything left.
   Prints private data (clinic URLs) to the console only; never write it to a public file.
   Usage: node scripts/pick-verify-rows.js           every <ST>.csv in _research/observed-prices/
          node scripts/pick-verify-rows.js CO WY     named states */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const { rowsOf, excluded, PAUSED, HEADER } = require("./check-observed-raw");
const RAW = path.resolve(__dirname, "../_research/observed-prices");
const N = 5;
const SURGERY_ONLY = /surgery only|at surgery only/i; // same rule as gen-observed-prices.js

function rng(seedText) { // FNV-1a hash of the state code -> mulberry32
  let h = 2166136261;
  for (const c of seedText) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  let a = h >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function pick(st, text) { // returns up to N rows: { line, ...fields }
  const cols = HEADER.split(",");
  const rows = rowsOf(text.replace(/^﻿/, "")).slice(1).map((r, i) => ({ line: i + 2, ...Object.fromEntries(cols.map((k, j) => [k, (r[j] || "").trim()])) }))
    .filter(r => !excluded(r.includes_notes) && !PAUSED.test(r.includes_notes) && !SURGERY_ONLY.test(r.weight_band + " " + r.includes_notes));
  const rand = rng(st);
  for (let i = rows.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; } // Fisher-Yates
  const out = [], clinics = new Set(), services = new Set();
  for (const pass of [r => !clinics.has(r.clinic_id) && !services.has(r.service), r => !clinics.has(r.clinic_id), () => true])
    for (const r of rows) if (out.length < N && !out.includes(r) && pass(r)) { out.push(r); clinics.add(r.clinic_id); services.add(r.service); }
  return out.sort((a, b) => a.line - b.line);
}

{ // self-check: deterministic, spread, and flagged rows never picked
  const svc = ["office_exam", "dog_spay", "cat_spay", "cat_neuter", "rabies_vaccine", "dental_cleaning"];
  const lines = [HEADER];
  for (let c = 1; c <= 8; c++) for (const s of svc) lines.push(`ZZ,ZZ0${c},Town,private_general,${s},any,,50,50,${c === 1 ? "higher tier (not used)" : ""},https://x.example/${c},none,2026-12-07`);
  const text = lines.join("\n") + "\n", a = pick("ZZ", text);
  assert.deepStrictEqual(a, pick("ZZ", text), "picks must be deterministic");
  assert.strictEqual(a.length, N);
  assert.strictEqual(new Set(a.map(r => r.clinic_id)).size, N, "picks must spread across clinics");
  assert.strictEqual(new Set(a.map(r => r.service)).size, N, "picks must spread across services");
  assert(!a.some(r => r.clinic_id === "ZZ01"), "an excluded row was picked");
  assert.notDeepStrictEqual(a.map(r => r.line), pick("YY", text.replace(/ZZ/g, "YY")).map(r => r.line), "the seed should depend on the state");
}

if (require.main === module) {
  const args = process.argv.slice(2).map(s => s.replace(/\.csv$/i, "").toUpperCase());
  const states = args.length ? args : fs.readdirSync(RAW).filter(f => /^[A-Z]{2}\.csv$/.test(f)).map(f => f.slice(0, 2)).sort();
  for (const st of states) {
    const rows = pick(st, fs.readFileSync(path.join(RAW, st + ".csv"), "utf8"));
    console.log(`${st}: ${rows.length} rows to verify${rows.length < N ? " (fewer than " + N + " eligible)" : ""}`);
    for (const r of rows) console.log(`  line ${r.line}  ${r.clinic_id}  ${r.service}  species=${r.species}  band="${r.weight_band}"  price=${r.price_low === r.price_high ? r.price_low : r.price_low + "-" + r.price_high}  ${r.url}`);
  }
}
module.exports = { pick };
