#!/usr/bin/env node
/* State pages: every yearly budget and state percentage is generated from the shipped engine and
   state-multipliers.csv, so the quick answer, the FAQ and the /states/ cards agree with the
   calculator on the same page (the Google Neon / Codex review found NY +30% printed against +16%
   in the CSV, and "$1,900/year" against an engine total of $2,376).

   Scenario = the state page widget's defaults: medium adult dog, indoor adult cat, standard
   lifestyle; quoted with and without the engine's insurance premium.
   Writes: each states/<slug>-pet-cost/ lede + the two budget FAQ answers (visible and JSON-LD),
   and the percentages, highest/lowest metrics and top/bottom strip on states/index.html.
   Usage: node scripts/gen-state-figures.js [--check]   (--check: exit 1 if any page differs) */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const ROOT = path.resolve(__dirname, "..");
const CHECK = process.argv.includes("--check");
const ABBR = { arizona: "AZ", california: "CA", colorado: "CO", florida: "FL", georgia: "GA", illinois: "IL", indiana: "IN", maryland: "MD", massachusetts: "MA", michigan: "MI", minnesota: "MN", missouri: "MO", nevada: "NV", "new-jersey": "NJ", "new-york": "NY", "north-carolina": "NC", ohio: "OH", oklahoma: "OK", oregon: "OR", pennsylvania: "PA", tennessee: "TN", texas: "TX", virginia: "VA", washington: "WA", wisconsin: "WI" };

// "+16%", "−7%" (true minus sign, as the site prints it), "0%"
const pctOf = m => { const p = Math.round((m - 1) * 100); return (p > 0 ? "+" : p < 0 ? "−" : "") + Math.abs(p) + "%"; };
const relWord = m => m >= 1.03 ? "above" : m <= 0.97 ? "below" : "close to";

(async () => {
  const E = await require("./lib-engine")();
  const fmt = E.fmt, M = E.D.stateMultipliers;
  const base = { size: "medium", stage: "adult", lifestyle: "standard", indoor: "indoor" };
  const calc = (sp, st, ins) => E.computePet(sp, { ...base, state: st, insurance: ins }).annual;
  const usDog = calc("dog", "US", "no").typical;
  // self-check: the multiplier must move the total in its own direction, and insurance must add
  assert(calc("dog", "NY", "no").typical > usDog && calc("dog", "OK", "no").typical < usDog, "state direction");
  assert(calc("dog", "US", "yes").typical > usDog, "insurance adds");

  const changed = [];
  const write = (rel, before, after) => {
    if (before === after) return;
    changed.push(rel);
    if (!CHECK) fs.writeFileSync(path.join(ROOT, rel), after);
  };

  for (const [slug, st] of Object.entries(ABBR)) {
    const rel = `states/${slug}-pet-cost/index.html`, file = path.join(ROOT, rel);
    const orig = fs.readFileSync(file, "utf8");
    const N = (fs.readFileSync(path.join(ROOT, "assets/data/csv/state-multipliers.csv"), "utf8").match(new RegExp("^" + st + ",.*,([^,\\r\\n]+)\\r?$", "m")) || [])[1];
    assert(N, "state name for " + st);
    const m = M[st]; assert(m > 0.5 && m < 1.5, "multiplier " + st);
    const d = calc("dog", st, "no"), dy = calc("dog", st, "yes"), c = calc("cat", st, "no"), cy = calc("cat", st, "yes");
    const tot = Math.round((d.typical / usDog - 1) * 100);
    const totTxt = tot === 0 ? "leaves these totals within 1% of the U.S. average"
      : `puts these totals about ${Math.abs(tot)}% ${tot > 0 ? "above" : "below"} the U.S. average`;
    const priceTxt = Math.round((m - 1) * 100) === 0 ? `${N} vet, grooming and boarding prices are at the U.S. average`
      : `${N} vet, grooming and boarding prices run about ${Math.abs(Math.round((m - 1) * 100))}% ${m > 1 ? "above" : "below"} the U.S. average`;

    const lede = `<p class="lede prose"><strong>Quick answer:</strong> A medium-size adult dog in ${N} costs about <strong>${fmt(d.typical)} a year</strong> for food, routine vet care, preventives, grooming, boarding and supplies, or about ${fmt(dy.typical)} with pet insurance. An indoor adult cat costs about <strong>${fmt(c.typical)} a year</strong>, or about ${fmt(cy.typical)} with insurance. ${priceTxt}, which ${totTxt}. These are the Annual figures from the calculator below, not vet quotes.</p>`;
    const qOwn = `How much does it cost to own a pet in ${N}?`;
    const aOwn = `A medium-size adult dog costs about ${fmt(d.typical)} a year in ${N} for food, routine vet care, preventives, grooming, boarding and supplies, or about ${fmt(dy.typical)} with pet insurance. An indoor adult cat costs about ${fmt(c.typical)} a year, or about ${fmt(cy.typical)} with insurance.`;
    const qDog = `How much does a dog cost per year in ${N}?`;
    const aDog = `About ${fmt(d.typical)} a year for a medium-size adult dog (${fmt(d.low)}–${fmt(d.high)} from basic to premium choices), before pet insurance. Insurance for an adult dog adds about ${fmt(dy.typical - d.typical)} a year. Emergency care is extra; see the emergency costs on this page.`;

    let s = orig;
    const ledeRe = /<p class="lede prose">[\s\S]*?<\/p>/;
    assert(ledeRe.test(s), rel + ": no lede");
    s = s.replace(ledeRe, () => lede);
    for (const [q, a] of [[qOwn, aOwn], [qDog, aDog]]) {
      const vis = s.match(new RegExp("<summary>" + q.replace(/[?.]/g, "\\$&") + "</summary><p>([^<]*)</p>"));
      if (!vis) continue; // the hand-written pages have no FAQ block
      const ldOld = `"name":"${q}","acceptedAnswer":{"@type":"Answer","text":"${vis[1]}"}`;
      assert(s.includes(ldOld), rel + ": FAQ markup does not match the visible answer for " + q);
      s = s.replace(`<summary>${q}</summary><p>${vis[1]}</p>`, () => `<summary>${q}</summary><p>${a}</p>`)
           .replace(ldOld, () => `"name":"${q}","acceptedAnswer":{"@type":"Answer","text":"${a}"}`);
    }
    write(rel, orig, s);
  }

  // /states/ hub
  const rel = "states/index.html", orig = fs.readFileSync(path.join(ROOT, rel), "utf8");
  const ranked = Object.entries(ABBR).sort((x, y) => M[y[1]] - M[x[1]]);
  const NAME = slug => slug.split("-").map(w => w[0].toUpperCase() + w.slice(1)).join(" ");
  const maxAbs = Math.max(...ranked.map(([, st]) => Math.abs(M[st] - 1)));
  const [hiSlug, hiSt] = ranked[0], [loSlug, loSt] = ranked[ranked.length - 1];
  const summary = `Of the 25 states covered, vet, grooming and boarding prices run highest in ${NAME(hiSlug)} (${pctOf(M[hiSt])}) and lowest in ${NAME(loSlug)} (${pctOf(M[loSt])}).`;
  // one signed bar per state: right of the centre line is above the U.S. average, left is below
  const rows = ranked.map(([slug, st]) => {
    const d = M[st] - 1, w = (Math.abs(d) / maxAbs * 50).toFixed(1);
    const cls = d > 0.005 ? "up" : d < -0.005 ? "down" : "flat";
    return `      <li><a href="/states/${slug}-pet-cost/"><span class="st-name">${NAME(slug)}</span><span class="st-bar ${cls}" aria-hidden="true"><i style="width:${w}%"></i></span><span class="st-pct">${pctOf(M[st])}</span></a></li>`;
  });
  const eol = /\r\n/.test(orig) ? "\r\n" : "\n";
  let s = orig.replace(/(<p class="state-summary">)[\s\S]*?(<\/p>)/, (all, a, b) => a + summary + b);
  s = s.replace(/(<ol class="state-rank">\r?\n)[\s\S]*?(\r?\n    <\/ol>)/, (all, a, b) => a + rows.join("\n").replace(/\n/g, eol) + b);
  assert((s.match(/<li><a href="\/states\//g) || []).length === 25, "25 ranked states");
  write(rel, orig, s);

  if (CHECK) {
    if (changed.length) { console.log("STATE FIGURES: out of date: " + changed.join(", ") + " (run node scripts/gen-state-figures.js)"); process.exit(1); }
    console.log("STATE FIGURES: ok (25 state pages + hub match the engine)");
  } else console.log(`state figures: ${changed.length} file(s) updated`);
})().catch(e => { console.error(e); process.exit(1); });
