#!/usr/bin/env node
/* State hubs (plan item RP6): one line of posted-price medians from
   assets/data/csv/observed-clinic-prices.csv on each hub whose state met the minimum
   (a published full-service office_exam cell), linking to /vet-price-report/.
   Hubs for states under the minimum get no line (and lose one if they had it).
   The line goes before the "<State>-specific ..." heading. Idempotent.
   Usage: node scripts/add-hub-posted-prices-2026-12.js */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const { rowsOf } = require("./check-observed-raw");
const ROOT = path.resolve(__dirname, "..");
const parse = f => { const [h, ...rs] = rowsOf(fs.readFileSync(path.join(ROOT, "assets/data/csv", f), "utf8")); return rs.map(r => Object.fromEntries(h.map((k, i) => [k, r[i]]))); };
const rows = parse("observed-clinic-prices.csv");
const NAME = Object.fromEntries(parse("state-multipliers.csv").map(r => [r.state, r.name]));
const cell = (s, v, g) => rows.find(r => r.state === s && r.service === v && r.clinic_group === g);
const usd = n => "$" + (+n).toLocaleString("en-US");
const chain = r => /every value here is from a chain clinic/.test(r.source_note) ? ", chain clinics only" : "";
const [Y, M] = rows[0].collected.split("-");
const WHEN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][M - 1] + " " + Y;
const LINE = /^[ \t]*<p data-posted-prices>.*\r?\n\r?\n/m; // the line and the blank line after it

let added = 0, updated = 0, none = 0;
for (const dir of fs.readdirSync(path.join(ROOT, "states"))) {
  const m = dir.match(/^(.+)-pet-cost$/); if (!m) continue;
  const st = Object.keys(NAME).find(k => NAME[k].toLowerCase().replace(/[^a-z]+/g, "-") === m[1]);
  assert(st, "no state for " + dir);
  const f = path.join(ROOT, "states", dir, "index.html");
  let s = fs.readFileSync(f, "utf8"); const before = s;
  s = s.replace(LINE, "");
  const ex = cell(st, "office_exam", "full_service");
  if (ex) {
    const fsp = cell(st, "dog_spay", "full_service"), lcp = cell(st, "dog_spay", "low_cost");
    const spay = [fsp && `${usd(fsp.median)} at full-service clinics (${fsp.clinics} clinics${chain(fsp)})`, lcp && `${usd(lcp.median)} at low-cost clinics (${lcp.clinics} clinics)`].filter(Boolean);
    const line = `<p data-posted-prices><strong>Posted clinic prices.</strong> In ${WHEN}, the median exam fee posted by full-service clinics in ${NAME[st]} was ${usd(ex.median)} (${ex.clinics} clinics${chain(ex)})` +
      (spay.length ? `, and the median dog spay ${spay.join(" and ")}` : "") +
      `. These are posted prices, not quotes; see the <a href="/vet-price-report/">vet price report</a>.</p>`;
    const re = /^([ \t]*)(<h2>[^<]*-specific (?:budget items|considerations)<\/h2>)(\r?\n)/m;
    assert(re.test(s), "no -specific heading in " + dir);
    s = s.replace(re, (all, ind, h2, nl) => `${ind}${line}${nl}${nl}${ind}${h2}${nl}`);
    // the figures on the page must be the CSV cells
    for (const c of [ex, fsp, lcp].filter(Boolean)) assert(s.includes(usd(c.median) + (c === ex ? ` (${c.clinics} clinics` : ` at `)), `${dir}: ${c.service} figure missing`);
  } else none++;
  if (s !== before) { fs.writeFileSync(f, s); before.match(LINE) ? updated++ : added++; }
}
console.log(`hubs: ${added} added, ${updated} updated, ${none} under the minimum (no line)`);
