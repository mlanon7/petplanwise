/* =============================================================
   Calculator scenario tests — pure Node, no framework.
   Run with: node tests/calculator.test.js
   ============================================================= */
"use strict";

/* Node 24+ marks some globals as non-writable. Use defineProperty with configurable. */
function defineGlobal(name, value) {
  Object.defineProperty(global, name, { value: value, writable: true, configurable: true });
}
defineGlobal("localStorage", { _s: {}, getItem(k){return this._s[k]||null;}, setItem(k,v){this._s[k]=String(v);}, removeItem(k){delete this._s[k];} });
defineGlobal("document", {
  addEventListener: () => {}, querySelectorAll: () => [], querySelector: () => null,
  head: { querySelector: () => null, appendChild: () => {} },
  createElement: () => ({ setAttribute: () => {}, appendChild: () => {} }),
  body: { insertBefore: () => {}, firstChild: null, appendChild: () => {} }
});
defineGlobal("window", {
  location: { origin: "x", pathname: "/", search: "", hash: "" },
  history: {}, addEventListener: () => {}
});
defineGlobal("navigator", {});
defineGlobal("URLSearchParams", class { constructor(){} get(){return null;} set(){} toString(){return "";}});
/* Minimal fetch stub for sync data load — tests load CSVs from disk via fs. */
defineGlobal("fetch", function (url) {
  const fs = require("fs");
  const path = require("path");
  const ROOT = path.join(__dirname, "..");
  const rel = String(url).replace(/^\//, "");
  const full = path.join(ROOT, rel);
  return Promise.resolve({
    ok: fs.existsSync(full),
    text: () => Promise.resolve(fs.existsSync(full) ? fs.readFileSync(full, "utf8") : "")
  });
});

const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
// NOTE: assets/js/calculator.js must stay byte-identical to the dated engine
// that ships (assets/js/calculator-<cachebust>.js). They drifted once — the
// plain copy went stale while the lifetime fix landed only in the dated copy,
// so the tests silently validated a non-shipped engine. Keep them in sync
// (scripts/bump-cache-bust.js could copy dated -> plain to enforce this).
//
// The 7 legacy data shims (base-costs.js, multipliers.js, ...) were no-op
// files; they have been deleted. csv-loader.js populates PETCOST_DATA.
const FILES = [
  "assets/data/csv-loader.js",
  "assets/js/calculator.js"
];
for (const f of FILES) eval(fs.readFileSync(path.join(ROOT, f), "utf8"));

/* Wait for async CSV bootstrap to finish, then run synchronous assertions. */
(async function main() {
  if (window.PETCOST_DATA && typeof window.PETCOST_DATA.ready === "function") {
    await window.PETCOST_DATA.ready();
  }
  const E = window.PetCostEngine;
  let pass = 0, fail = 0;

  function assert(name, cond, detail) {
    if (cond) { pass++; console.log("  PASS  " + name); }
    else { fail++; console.log("  FAIL  " + name + (detail ? " — " + detail : "")); }
  }
  function inRange(name, val, lo, hi) {
    const ok = val >= lo && val <= hi;
    assert(name + " (" + Math.round(val) + " in [" + lo + ", " + hi + "])", ok);
  }

  console.log("\n--- Engine surface ---");
  assert("computePet exists", typeof E.computePet === "function");
  assert("PETCOST_DATA loaded", !!window.PETCOST_DATA);
  assert("breeds loaded", Object.keys(window.PETCOST_DATA.breeds || {}).length >= 12);
  assert("cities loaded", Object.keys(window.PETCOST_DATA.cityMultipliers || {}).length >= 18);
  assert("emergency scenarios loaded", Object.keys(window.PETCOST_DATA.emergencyScenarios || {}).length >= 10);
  assert("insurance compat shape", !!(window.PETCOST_DATA.insurance && window.PETCOST_DATA.insurance.monthlyPremium));

  console.log("\n--- Lifestyle multiplier (basic < standard < premium) ---");
  const lBase  = E.computePet("dog", { size: "medium", stage: "adult", state: "TX", lifestyle: "basic",    insurance: "no" });
  const lStand = E.computePet("dog", { size: "medium", stage: "adult", state: "TX", lifestyle: "standard", insurance: "no" });
  const lPrem  = E.computePet("dog", { size: "medium", stage: "adult", state: "TX", lifestyle: "premium",  insurance: "no" });
  console.log("  Basic    annual=$" + Math.round(lBase.annual.typical));
  console.log("  Standard annual=$" + Math.round(lStand.annual.typical));
  console.log("  Premium  annual=$" + Math.round(lPrem.annual.typical));
  assert("basic < standard", lBase.annual.typical < lStand.annual.typical);
  assert("standard < premium", lStand.annual.typical < lPrem.annual.typical);
  assert("premium > 1.4x basic", lPrem.annual.typical > lBase.annual.typical * 1.4);

  console.log("\n--- Dog scenarios ---");
  const r1 = E.computePet("dog", { size: "medium", stage: "adult", state: "TX", lifestyle: "standard", insurance: "no" });
  inRange("Medium adult TX standard monthly", r1.monthly.typical, 100, 300);
  inRange("Medium adult TX standard annual",  r1.annual.typical,  1200, 4000);

  const r2 = E.computePet("dog", { size: "giant", stage: "senior", state: "NY", lifestyle: "premium", insurance: "yes" });
  assert("Giant senior NY premium > medium adult standard", r2.monthly.typical > r1.monthly.typical * 2);

  console.log("\n--- Cat scenarios ---");
  const r4 = E.computePet("cat", { stage: "adult", state: "CA", lifestyle: "standard", insurance: "no", indoor: "indoor" });
  inRange("Cat adult CA indoor monthly", r4.monthly.typical, 60, 200);

  console.log("\n--- Age multiplier (puppy/senior routine_vet > adult) ---");
  const aPup = E.computePet("dog", { size: "medium", stage: "puppy",  state: "TX", lifestyle: "standard", insurance: "no" });
  const aAdt = E.computePet("dog", { size: "medium", stage: "adult",  state: "TX", lifestyle: "standard", insurance: "no" });
  const aSen = E.computePet("dog", { size: "medium", stage: "senior", state: "TX", lifestyle: "standard", insurance: "no" });
  const vPup = aPup.breakdown.find(b => b.key === "routine_vet").cost.typical;
  const vAdt = aAdt.breakdown.find(b => b.key === "routine_vet").cost.typical;
  const vSen = aSen.breakdown.find(b => b.key === "routine_vet").cost.typical;
  assert("puppy routine_vet > adult", vPup > vAdt * 1.3);
  assert("senior routine_vet > adult", vSen > vAdt * 1.3);

  console.log("\n--- Breed multiplier verification ---");
  const bGen   = E.computePet("dog", { size: "small", stage: "adult", state: "TX", lifestyle: "standard", insurance: "no" });
  const bFr    = E.computePet("dog", { breed: "french-bulldog", stage: "adult", state: "TX", lifestyle: "standard", insurance: "no" });
  const bBull  = E.computePet("dog", { breed: "bulldog", stage: "adult", state: "TX", lifestyle: "standard", insurance: "no" });
  const line = (r, k) => r.breakdown.find(b => b.key === k).cost.typical;
  assert("Frenchie healthRisk raises routine vet care", line(bFr, "routine_vet") > line(bGen, "routine_vet") * 1.5);
  assert("healthRisk does not scale preventives or vaccines", line(bFr, "preventatives") === line(bGen, "preventatives") && line(bFr, "vaccines") === line(bGen, "vaccines"));
  assert("Vaccines do not scale with size", line(E.computePet("dog", { size: "giant", stage: "adult" }), "vaccines") === line(E.computePet("dog", { size: "toy", stage: "adult" }), "vaccines"));
  assert("Bulldog (1.70) > Frenchie (1.55)", bBull.annual.typical > bFr.annual.typical);

  console.log("\n--- City multiplier verification ---");
  const cTx  = E.computePet("dog", { size: "medium", stage: "adult", state: "TX", lifestyle: "standard", insurance: "no" });
  const cMan = E.computePet("dog", { size: "medium", stage: "adult", city: "manhattan-ny", lifestyle: "standard", insurance: "no" });
  // 1.10, not 1.15: location scales only vet, vaccines, grooming and boarding; the larger
  // (unscaled) CareCredit preventatives row of growth-plan phase 3 lowered the ratio to ~1.13.
  assert("Manhattan > TX", cMan.annual.typical > cTx.annual.typical * 1.10);

  console.log("\n--- Insurance toggle ---");
  const iNo  = E.computePet("dog", { size: "medium", stage: "adult", state: "TX", lifestyle: "standard", insurance: "no"  });
  const iYes = E.computePet("dog", { size: "medium", stage: "adult", state: "TX", lifestyle: "standard", insurance: "yes" });
  assert("Insurance:yes > insurance:no", iYes.annual.typical > iNo.annual.typical);

  console.log("\n--- Lifetime sanity ---");
  inRange("Medium adult lifetime", r1.lifetime.typical, 10000, 60000);
  assert("Lifetime > annual × 5", r1.lifetime.typical > r1.annual.typical * 5);

  console.log("\n--- Lifetime is phase-weighted (regression: senior selection no longer inflates lifetime) ---");
  const lifeAdult = E.computePet("dog", { size: "medium", stage: "adult",  state: "TX", lifestyle: "standard", insurance: "no" }).lifetime.typical;
  const lifeSenior = E.computePet("dog", { size: "medium", stage: "senior", state: "TX", lifestyle: "standard", insurance: "no" }).lifetime.typical;
  assert("Senior selection lifetime is within 15% of adult lifetime (phase-weighted)", Math.abs(lifeAdult - lifeSenior) / lifeAdult < 0.15);
  const lifeSeniorPrem = E.computePet("dog", { size: "giant", stage: "senior", city: "manhattan-ny", lifestyle: "premium", insurance: "yes" }).lifetime.typical;
  inRange("Giant senior Manhattan premium lifetime (was $74K-$213K in old logic)", lifeSeniorPrem, 30000, 120000);

  console.log("\n--- Insurance vs. savings: one bill, limit applied once ---");
  const iv = o => E.insuranceVsSavings(Object.assign({ premium: 70, deductible: 500, reimbursement: 80, annualLimit: 10000, bill: 3500, years: 8 }, o));
  const base = iv({});
  assert("Premiums = monthly x 12 x years", base.premiums === 6720);
  assert("Payout = (bill - deductible) x 80%", base.payout === 2400);
  assert("Default case: savings ahead by premiums - payout", base.winner === "savings" && base.difference === 4320);
  assert("Break-even = deductible + premiums / rate", base.breakEven === 500 + 6720 / 0.8);
  assert("Annual limit caps one bill once (not limit x years)", iv({ bill: 50000, annualLimit: 5000 }).payout === 5000);
  assert("Break-even unreachable when the limit is below the premiums", iv({ annualLimit: 5000 }).breakEven === null);
  assert("Bill at the deductible pays nothing", iv({ bill: 500 }).payout === 0);
  assert("0% reimbursement: no payout, no break-even", iv({ reimbursement: 0 }).payout === 0 && iv({ reimbursement: 0 }).breakEven === null);
  assert("Bill at break-even comes out even", iv({ bill: base.breakEven }).winner === "even");
  const bad = iv({ premium: -50, reimbursement: 150, years: 0, bill: NaN });
  assert("Invalid inputs are clamped (premium >= 0, rate <= 100%, years >= 1, bill >= 0)", bad.premiums === 0 && bad.reimbursement === 100 && bad.years === 1 && bad.bill === 0);

  console.log("\n=========================================");
  console.log("RESULT: " + pass + " passed, " + fail + " failed");
  console.log("=========================================\n");
  process.exit(fail > 0 ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
