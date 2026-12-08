#!/usr/bin/env node
/* Growth plan phase 3 follow-up: static cost tables that sit next to a
   calculator must agree with it. Rewrites, from the engine and the CSVs:
   - Breed pages: the first-year / annual table rows for food, prevention,
     grooming, litter, vet care and insurance. Year-1 rows = the calculator
     with Puppy/Kitten selected; Annual rows = Adult (the page default). Both
     at U.S. average, standard care, no insurance, indoor. Insurance rows =
     the premium the calculator adds when insurance is on (monthly x 12).
     One-time rows (purchase, spay/neuter, starter kit, vaccine series) are
     not calculator categories and are left alone. The "Where these numbers
     come from" note under the table is rewritten to say this.
   - Beagle: the routine vet care table and the prose that restates it.
   - State hubs: prevention and vaccine rows = the general calculator's
     default (medium adult dog, that state); insurance = the adult dog premium
     per month (the calculator applies no state factor to it); routine exam
     and dental cleaning = procedures.csv x the state multiplier, rounded to
     $5, as on /guides/vet-costs-by-state/. The FAQ "budget $X/year for
     routine care, preventatives, and insurance" = the calculator's routine
     vet care + vaccines + flea/tick & heartworm + adult premium, to $50.
   Idempotent: every figure is recomputed from the data on each run.
   Usage: node scripts/sync-static-cost-tables-2026-12.js [--dry] */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, ".."), DRY = process.argv.includes("--dry");
const def = (n, v) => Object.defineProperty(global, n, { value: v, writable: true, configurable: true });
def("localStorage", { getItem: () => null, setItem() {}, removeItem() {} });
def("document", { addEventListener() {}, querySelectorAll: () => [], querySelector: () => null,
  head: { querySelector: () => null, appendChild() {} }, createElement: () => ({ setAttribute() {}, appendChild() {} }),
  body: { insertBefore() {}, firstChild: null, appendChild() {} } });
def("window", { location: { origin: "x", pathname: "/", search: "", hash: "" }, history: {}, addEventListener() {} });
def("navigator", {});
def("fetch", url => { const f = path.join(ROOT, String(url).replace(/^\//, ""));
  return Promise.resolve({ ok: fs.existsSync(f), text: () => Promise.resolve(fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "") }); });
for (const f of ["assets/data/csv-loader.js", "assets/js/calculator.js"]) eval(fs.readFileSync(path.join(ROOT, f), "utf8"));

const usd = n => "$" + Math.round(n).toLocaleString("en-US");
const r5 = n => Math.round(n / 5) * 5, usd5 = n => usd(r5(n));
const sum = (...xs) => xs.reduce((a, x) => ({ low: a.low + x.low, typical: a.typical + x.typical, high: a.high + x.high }), { low: 0, typical: 0, high: 0 });
const scale = (x, m) => ({ low: x.low * m, typical: x.typical * m, high: x.high * m });
const cells = (x, f = usd) => `<td class="num">${f(x.low)}</td><td class="num">${f(x.typical)}</td><td class="num">${f(x.high)}</td>`;
const ROW = /<tr><td>([^<]+)<\/td><td class="num">[^<]*<\/td><td class="num">[^<]*<\/td><td class="num">[^<]*<\/td><\/tr>/g;
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

(async function () {
  await window.PETCOST_DATA.ready();
  const D = window.PETCOST_DATA, E = window.PetCostEngine;
  const prem = (sp, st) => scale(D.insurance.monthlyPremium[sp][st], 1);
  let touched = 0; const log = [];
  const save = (rel, before, html, what) => {
    if (html === before) return;
    touched++; log.push(rel + ": " + what.join(", "));
    if (!DRY) fs.writeFileSync(path.join(ROOT, rel), html);
  };

  /* ---------- breed pages ---------- */
  for (const d of fs.readdirSync(path.join(ROOT, "breeds"))) {
    const rel = "breeds/" + d + "/index.html";
    if (/-cost-in-/.test(d) || !fs.existsSync(path.join(ROOT, rel))) continue;
    let html = fs.readFileSync(path.join(ROOT, rel), "utf8"); const before = html;
    const m = html.match(/<div data-calculator="(dog|cat)"[^>]*data-breed="([^"]+)"/); if (!m) continue;
    const sp = m[1], young = sp === "dog" ? "puppy" : "kitten";
    const opts = st => ({ breed: m[2], stage: st, state: "US", lifestyle: "standard", insurance: "no", indoor: "indoor" });
    const cat = st => { const o = {}; E.computePet(sp, opts(st)).breakdown.forEach(b => { o[b.key] = b.cost; }); return o; };
    const A = cat("adult"), Y = cat(young), what = [];
    // label -> [new label, figure]
    const map = label => {
      if (/^Year-1 food( \(large breed\))?$/.test(label)) return [label, Y.food];
      if (label === "Year-1 food &amp; treats") return [label, sum(Y.food, Y.treats)];
      if (/^Year-1 prevention/.test(label)) return [sp === "cat" ? "Year-1 prevention (flea/tick)" : label, Y.preventatives];
      if (/^Year-1 grooming/.test(label)) return [label, Y.grooming];
      if (label === "Year-1 litter") return [label, Y.litter];
      if (label === "Annual food") return [label, A.food];
      if (label === "Annual prevention") return [label, A.preventatives];
      if (label === "Annual grooming") return [label, A.grooming];
      if (/^Annual vet care/.test(label)) return ["Annual vet care (checkups + vaccines)", sum(A.routine_vet, A.vaccines)];
      if (/^Insurance \(optional/.test(label)) return ["Insurance (optional, per year)", scale(prem(sp, "adult"), 12)];
      if (label === "Insurance (year 1)") return [label, scale(prem(sp, young), 12)];
      if (d === "beagle-cost" && label === "Exams and checkups") return [label, A.routine_vet];
      if (d === "beagle-cost" && label === "Vaccines") return [label, A.vaccines];
      if (d === "beagle-cost" && label === "Flea/tick and heartworm prevention") return [label, A.preventatives];
      return null;
    };
    // Beagle prose restates its vet table: replace the old stated figures before the table changes.
    if (d === "beagle-cost") {
      const old = {}; let mm; const R = new RegExp(ROW.source, "g");
      while ((mm = R.exec(html))) { const v = mm[0].match(/\$[\d,]+/g); old[mm[1]] = v; }
      const T = html.match(/<tr><td><strong>Routine vet total<\/strong><\/td><td class="num"><strong>(\$[\d,]+)<\/strong><\/td><td class="num"><strong>(\$[\d,]+)<\/strong><\/td><td class="num"><strong>(\$[\d,]+)<\/strong><\/td><\/tr>/);
      if (!T || !old["Vaccines"] || !old["Flea/tick and heartworm prevention"] || !old["Exams and checkups"]) throw new Error("beagle vet table not found");
      const n = s => Number(s.replace(/[$,]/g, "")), tot = sum(A.routine_vet, A.vaccines, A.preventatives);
      const subs = [
        [usd5(n(T[1])) + "–" + usd5(n(T[3])), usd5(tot.low) + "–" + usd5(tot.high)],
        ["about " + usd5(n(T[2])) + " typical", "about " + usd5(tot.typical) + " typical"],
        [old["Exams and checkups"][0] + "–" + old["Exams and checkups"][2] + " for exams", usd(A.routine_vet.low) + "–" + usd(A.routine_vet.high) + " for exams"],
        [old["Vaccines"][0] + "–" + old["Vaccines"][2] + " for vaccines", usd(A.vaccines.low) + "–" + usd(A.vaccines.high) + " for vaccines"],
        [old["Flea/tick and heartworm prevention"][0] + "–" + old["Flea/tick and heartworm prevention"][2] + " for flea", usd(A.preventatives.low) + "–" + usd(A.preventatives.high) + " for flea"]];
      for (const [a, b] of subs) if (a !== b) { what.push(a + " -> " + b + " x" + (html.split(a).length - 1)); html = html.split(a).join(b); }
      html = html.replace(T[0], () => `<tr><td><strong>Routine vet total</strong></td><td class="num"><strong>${usd(tot.low)}</strong></td><td class="num"><strong>${usd(tot.typical)}</strong></td><td class="num"><strong>${usd(tot.high)}</strong></td></tr>`);
    }
    html = html.replace(ROW, (row, label) => {
      const x = map(label); if (!x) return row;
      const neu = `<tr><td>${x[0]}</td>${cells(x[1])}</tr>`;
      if (neu !== row) what.push(label);
      return neu;
    });
    // Honest provenance note under the table.
    const NOTE = /(<strong>Where these numbers come from:<\/strong> Purchase ranges from AKC \/ CFA breeder directories and adoption-fee averages\. )[\s\S]*?(Full bibliography: )/;
    const src = sp === "dog"
      ? "Food, prevention, grooming, vet care and insurance rows are this page's calculator at U.S. average prices and standard care: year-1 rows for the puppy year, annual rows for an adult. Its inputs: food and routine vet care from APPA spending data (via the Insurance Information Institute); vaccines and flea/tick and heartworm prevention from CareCredit national averages; grooming is our estimate; the typical adult insurance premium is NAPHIA's 2026 average for a dog (the low and high premiums, and the puppy premium, are our estimates). Each input's source: <a href=\"/data/\">/data/</a>. "
      : "Food, litter, prevention, grooming, vet care and insurance rows are this page's calculator at U.S. average prices and standard care: year-1 rows for the kitten year, annual rows for an adult. Its inputs: food and routine vet care from APPA spending data (via the Insurance Information Institute); vaccines, flea/tick prevention, litter and grooming ranges from CareCredit (the litter and grooming typicals are our estimates); the typical adult insurance premium is NAPHIA's 2026 average for a cat (the low and high premiums, and the kitten premium, are our estimates). Each input's source: <a href=\"/data/\">/data/</a>. ";
    // Insurance prose that quoted breed premium ranges not in the data: restate the calculator's
    // adult premium row (the same figures as the "Insurance (optional, per year)" row / 12).
    const pa = prem(sp, "adult");
    const PLAN = "Our planning range for an adult " + sp + "'s premium is " + usd(pa.low) + "–" + usd(pa.high) + "/month, about " + usd(pa.typical) + " typical";
    for (const [re, tail] of [
      [/Our planning range for an adult (?:dog|cat)'s premium is \$\d+–\$\d+\/month, about \$\d+ typical\./g, "."],
      [/(?:[A-Z][\w-]*(?: [A-Z][\w-]*)* premiums (?:average|run)|Average Lab premiums run|Premiums run|Premiums) \$\d+\s*[–-]\s*\$\d+(?:\/month| a month)(?: for accident(?:-and-| &amp; | and )illness coverage)?(?: in most states)?(?: \(checked \d{4}-\d{2}\))?\./g, "."],
      [/Premiums for DSHs are the cheapest cat tier \(\$\d+[–-]\$\d+\/mo\)\.|DSH premiums are the cheapest cat tier — \$\d+[–-]\$\d+\/month\./g, "."],
      [/Premiums run above average \(\$\d+[–-]\$\d+\/month\), and/g, ", and"]]) {
      const h2 = html.replace(re, () => PLAN + tail);
      if (h2 !== html) { what.push("insurance prose"); html = h2; }
    }
    // "Largest routine lines" FAQ sentences: name the two biggest adult lines by typical
    // (the same figures as the page's annual table) instead of hand-written ranges.
    const lines = [["food", A.food], ["vet care", sum(A.routine_vet, A.vaccines)],
      [sp === "dog" ? "flea/tick and heartworm prevention" : "flea/tick prevention", A.preventatives], ["grooming", A.grooming]]
      .sort((a, b) => b[1].typical - a[1].typical);
    const rg = x => usd(x.low) + "–" + usd(x.high);
    html = html.replace(/(After purchase, )?([A-Za-z][a-z/ ]{2,45}) \((\$[\d,]+–\$[\d,]+)( a year)?\) and ([a-z][a-z/ ]{2,45}) \((\$[\d,]+–\$[\d,]+)( a year)?\) are the largest routine (lines|yearly costs)/g, (s, ap, _a, _b, y1, _c, _d, y2, kind) => {
      const first = lines[0][0], name1 = ap ? first : first[0].toUpperCase() + first.slice(1);
      const neu = (ap || "") + name1 + " (" + rg(lines[0][1]) + (y1 || "") + ") and " + lines[1][0] + " (" + rg(lines[1][1]) + (y2 || "") + ") are the largest routine " + kind;
      if (neu !== s) what.push("largest lines");
      return neu;
    });
    html = html.replace(/optional insurance adds \$[\d,]+–\$[\d,]+ a year/g, s => { const neu = "optional insurance adds " + rg(scale(prem(sp, "adult"), 12)) + " a year"; if (neu !== s) what.push("insurance adds"); return neu; });
    // Grooming claims on the two grooming-heavy pages, restated from the calculator's grooming line.
    const G = A.grooming;
    for (const [re, f] of d === "persian-cat-cost" ? [
      [/(Approximately \$[\d,]+ per year)(?:, heavily driven by professional grooming \(\$[\d,]+–\$[\d,]+\/year\)|\. Grooming has the widest range of any line(?:: \$[\d,]+–\$[\d,]+ a year for an adult| \(\$[\d,]+–\$[\d,]+ a year for an adult\)))\./g, (s, a) => a + ". Grooming has the widest range of any line (" + rg(G) + " a year for an adult)."]
    ] : d === "poodle-cost" ? [
      [/Grooming is the largest variable cost — (?:\$[\d,]+–\$[\d,]+ annually for full grooms every 4–8 weeks|\$[\d,]+–\$[\d,]+ a year \(about \$[\d,]+ typical\), depending on how much is done by a groomer)\./g, () => "Grooming is the largest variable cost — " + rg(G) + " a year (about " + usd(G.typical) + " typical), depending on how much is done by a groomer."],
      [/Grooming is the largest variable cost — typically <strong>(?:\$[\d,]+–\$[\d,]+\/year|about \$[\d,]+\/year)<\/strong>(?:, within \$[\d,]+–\$[\d,]+)?\./g, () => "Grooming is the largest variable cost — typically <strong>about " + usd(G.typical) + "/year</strong>, within " + rg(G) + "."],
      [/ — \$80–\$120 per session, the single largest recurring line item\./g, () => " — $80–$120 per session."]
    ] : []) html = html.replace(re, (...a) => { const neu = f(...a); if (neu !== a[0]) what.push("grooming claim"); return neu; });
    if (NOTE.test(html)) { const h2 = html.replace(NOTE, (_, a, b) => a + src + b); if (h2 !== html) { what.push("sources note"); html = h2; } }
    save(rel, before, html, what);
  }

  /* ---------- state hubs ---------- */
  const P = D.procedures;
  for (const d of fs.readdirSync(path.join(ROOT, "states"))) {
    const rel = "states/" + d + "/index.html";
    if (!fs.existsSync(path.join(ROOT, rel))) continue;
    let html = fs.readFileSync(path.join(ROOT, rel), "utf8"); const before = html, what = [];
    const st = (html.match(/data-calculator="general" data-state="([A-Z]{2})"/) || [])[1]; if (!st) continue;
    const r = {}; E.computePet("dog", { size: "medium", stage: "adult", state: st, lifestyle: "standard", insurance: "no", indoor: "indoor" }).breakdown.forEach(b => { r[b.key] = b.cost; });
    const sm = D.stateMultipliers[st] || 1, ins = prem("dog", "adult");
    html = html.replace(ROW, (row, label) => {
      let x = null;
      if (/^(Annual )?[Hh]eartworm( \+ flea\/tick)?( \+ Lyme)?( prevention)?( \(12 mo\))?$/.test(label)) x = ["Heartworm + flea/tick (12 mo)", cells(r.preventatives)];
      else if (label === "Annual vaccines (core)" || label === "Annual vaccines") x = ["Annual vaccines", cells(r.vaccines)];
      else if (/^Insurance \((medium )?adult dog/.test(label)) x = ["Insurance (adult dog, per month)", cells(ins)];
      else if (/^Routine vet visit/.test(label)) x = [label, cells(scale(P.physical_exam, sm), usd5)];
      else if (label === "Dog dental cleaning") x = [label, cells(scale(P.dental_cleaning, sm), usd5)];
      if (!x) return row;
      const neu = `<tr><td>${x[0]}</td>${x[1]}</tr>`;
      if (neu !== row) what.push(label);
      return neu;
    });
    const bud = sum(r.routine_vet, r.vaccines, r.preventatives, scale(ins, 12));
    html = html.replace(/budget \$[\d,]+\/year for routine care, preventatives, and insurance/g, s => {
      const neu = "budget " + usd(Math.round(bud.typical / 50) * 50) + "/year for routine care, preventatives, and insurance";
      if (neu !== s) what.push("FAQ budget");
      return neu;
    });
    // Quick answer + its FAQ: same basis for both species (routine vet care, vaccines,
    // flea/tick (+ heartworm for dogs) and the adult premium x 12), dog to $50, cat to $50.
    const c = {}; E.computePet("cat", { stage: "adult", state: st, lifestyle: "standard", insurance: "no", indoor: "indoor" }).breakdown.forEach(b => { c[b.key] = b.cost; });
    const catBud = sum(c.routine_vet, c.vaccines, c.preventatives, scale(prem("cat", "adult"), 12));
    const dogY = usd(Math.round(bud.typical / 50) * 50), catY = usd(Math.round(catBud.typical / 50) * 50);
    const swap = (re, f, tag) => { html = html.replace(re, (...a) => { const neu = f(...a); if (neu !== a[0]) what.push(tag); return neu; }); };
    swap(/(<strong>Quick answer:<\/strong> [A-Z][A-Za-z ]+ dog owners )(?:typically spend|budget about) <strong>\$[\d,]+\/year<\/strong>(?: for routine care, preventatives, and insurance)?; (?:cats|for a cat, about) <strong>\$[\d,]+\/year<\/strong>\./g,
      (_, a) => a + "budget about <strong>" + dogY + "/year</strong> for routine care, preventatives, and insurance; for a cat, about <strong>" + catY + "/year</strong>.", "quick answer");
    swap(/([A-Z][A-Za-z ]+ dog owners )(?:typically spend|budget about) \$[\d,]+\/year on routine care, preventatives, and insurance\. (?:Cats average around|The same items for a cat come to about) \$[\d,]+\/year\./g,
      (_, a) => a + "budget about " + dogY + "/year for routine care, preventatives, and insurance. The same items for a cat come to about " + catY + "/year.", "pet-cost FAQ");
    // Insurance prose: restate the calculator's adult-dog premium row (national; no state factor).
    swap(/(?:[A-Z][A-Za-z ]+ (?:insurers (?:average|quote|offer plan ranges of)|plans range) \$\d+\s*[–-]\s*\$\d+\/month[^.]*|Monthly premiums run \$\d+\s*[–-]\s*\$\d+ for accident\/illness plans|Accident-and-illness premiums for an adult dog run \$\d+–\$\d+\/month, about \$\d+ typical; that is a national range, and the calculator applies no state factor to premiums)\./g,
      () => "Accident-and-illness premiums for an adult dog run " + usd(ins.low) + "–" + usd(ins.high) + "/month, about " + usd(ins.typical) + " typical; that is a national range, and the calculator applies no state factor to premiums.", "insurance prose");
    save(rel, before, html, what);
  }
  /* ---------- pet-surgery-cost: bloat range = procedures.csv bloat_gdv (as on is-pet-insurance-worth-it) ---------- */
  {
    const rel = "guides/pet-surgery-cost/index.html", b = P.bloat_gdv, rg = usd(b.low) + "–" + usd(b.high);
    let html = fs.readFileSync(path.join(ROOT, rel), "utf8"); const before = html;
    html = html.replace(/(bloat \(GDV\) surgery |bloat\/GDV \(|bloat \(GDV\) surgery<\/a><\/td><td class="num">)\$[\d,]+–\$[\d,]+|\$[\d,]+–\$[\d,]+( bloat\. Price table)/g,
      (s, a, c) => a ? a + rg : rg + c);
    save(rel, before, html, ["bloat " + rg]);
  }
  console.log(log.join("\n"));
  console.log((DRY ? "dry run: " : "written: ") + touched + " pages");
})();
