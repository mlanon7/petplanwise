#!/usr/bin/env node
/* Growth plan phase 3, part 3: the TPLO and life-stage premium figures that
   sync-fresh-sources-pages-2026-12.js did not reach (found by a site-wide grep
   for the old values afterwards). TPLO now follows procedures.csv acl_surgery
   (CareCredit: national average and state range for TPLO); puppy and senior
   dog premiums follow insurance-monthly-premium.csv.
   Exact literals with expected counts; any mismatch aborts before writing.
   Usage: node scripts/fix-fresh-sources-residuals-2026-12.js [--dry] */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, ".."), DRY = process.argv.includes("--dry");
const rd = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const writes = new Map(), errs = [];
const get = f => writes.has(f) ? writes.get(f) : rd(f);
function lit(f, from, to, n) {
  const s = get(f), c = s.split(from).length - 1;
  if (c !== n) { errs.push(`${f}: "${from.slice(0, 80)}" found ${c}x, expected ${n}`); return; }
  writes.set(f, s.split(from).join(to));
}
const csv = f => { const [h, ...rows] = rd("assets/data/csv/" + f).trim().split(/\r?\n/); const k = h.split(","); return rows.map(r => Object.fromEntries(r.split(",").map((v, i) => [k[i], v]))); };
const acl = csv("procedures.csv").find(r => r.key === "acl_surgery");
const prem = Object.fromEntries(csv("insurance-monthly-premium.csv").map(r => [r.species + "-" + r.stage, r]));
if (!acl || acl.low !== "2793") throw new Error("run apply-fresh-sources-2026-12.js first");
const $ = n => "$" + Math.round(+n).toLocaleString("en-US");
const ACL = `${$(acl.low)}–${$(acl.high)}`, T = $(acl.typical);
const cells = o => `<td class="num">${$(o.low)}</td><td class="num">${$(o.typical)}</td><td class="num">${$(o.high)}</td>`;
// 80% reimbursement after a $500 deductible, as the page's example states
const insuredPay = $(500 + 0.2 * (+acl.typical - 500));

{
  const F = "guides/dog-surgery-cost/index.html";
  lit(F, "ACL (TPLO) $4,000–$7,500,", `ACL (TPLO) ${ACL},`, 2);
  lit(F, "$5,500 for TPLO knee surgery", `${T} for TPLO knee surgery`, 2);
  lit(F, "and $4,000–$7,500 for TPLO.", `and ${ACL} for TPLO.`, 2);
  // the orthopedic span's high was TPLO's old $7,500; TTA's $7,000 is now the highest listed technique
  lit(F, "costs $1,200–$7,500 per joint: FHO $2,210–$5,080, lateral suture $2,000–$3,500, TTA $3,500–$7,000, TPLO $4,000–$7,500,",
    `costs $1,200–$7,000 per joint: FHO $2,210–$5,080, lateral suture $2,000–$3,500, TTA $3,500–$7,000, TPLO ${ACL},`, 2);
  lit(F, "TPLO ($4,000–$7,500), and total hip", `TPLO (${ACL}), and total hip`, 2);
  lit(F, "On a $5,500 TPLO with 80% reimbursement and a $500 deductible, you would pay about $1,500.",
    `On a ${T} TPLO with 80% reimbursement and a $500 deductible, you would pay about ${insuredPay}.`, 2);
  lit(F, `ACL/CCL</a>: TPLO</td><td class="num">$4,000</td><td class="num">$5,500</td><td class="num">$7,500</td>`, `ACL/CCL</a>: TPLO</td>${cells(acl)}`, 1);
  lit(F, `<strong>Torn ACL (CCL)</strong> costs ${ACL} without insurance for TPLO, the most common repair.`, "<strong>Torn ACL (CCL)</strong> costs $2,000–$7,000 without insurance, depending on the technique.", 1);
  lit(F, "TPLO, the most common repair for medium to giant breeds, is $4,000–$7,500.", `TPLO, the most common repair for medium to giant breeds, is ${ACL} (national average ${T}).`, 1);
  lit(F, `<tr><td>TPLO at the typical $5,500, no insurance</td><td class="num">$5,500</td></tr>`, `<tr><td>TPLO at the typical ${T}, no insurance</td><td class="num">${T}</td></tr>`, 1);
  lit(F, `<tr><td>TPLO at $5,500, insured</td><td class="num">$1,500</td></tr>`, `<tr><td>TPLO at ${T}, insured</td><td class="num">${insuredPay}</td></tr>`, 1);
}
{
  const F = "guides/pet-surgery-cost/index.html";
  lit(F, "TPLO/CCL ($4,000–$7,500/knee)", `TPLO/CCL (${ACL}/knee)`, 2);
  lit(F, "ACL (TPLO) repair runs <strong>$4,000–$7,500</strong>", `ACL (TPLO) repair runs <strong>${ACL}</strong>`, 1);
}
lit("breeds/pitbull-cost/index.html", "surgical repair $2,000–$7,500.", `surgical repair (TPLO) ${ACL}.`, 1);
{
  const F = "breeds/beagle-cost/index.html", pu = prem["dog-puppy"], se = prem["dog-senior"];
  lit(F, "$31–$89 a month for a puppy", `${$(pu.low)}–${$(pu.high)} a month for a puppy`, 2);
  lit(F, "Senior dogs cost more, about $78–$195 a month.", `Senior dogs cost more, about ${$(se.low)}–${$(se.high)} a month.`, 2);
}

if (errs.length) { console.error("ABORT, nothing written\n" + errs.join("\n")); process.exit(1); }
console.log(`${DRY ? "would write" : "wrote"} ${writes.size} file(s): ` + [...writes.keys()].join(", "));
if (!DRY) for (const [f, s] of writes) fs.writeFileSync(path.join(ROOT, f), s);
