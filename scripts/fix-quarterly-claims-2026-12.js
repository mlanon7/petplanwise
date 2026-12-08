#!/usr/bin/env node
/* One-shot (TR4 follow-up): remove "reviewed quarterly" claims that the
   data history does not support (CSV changes: 2026-05, 2026-08, 2026-12).
   Exact match counts are asserted; --dry prints what would change. */
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const DRY = process.argv.includes("--dry");

const FAQ_OLD = "We review every cost table at least quarterly against AVMA, NAPHIA, BLS CPI, and Banfield's State of Pet Health. Last full review: December 2026.";
const FAQ_NEW = "There is no fixed schedule. We update a figure when its cited source, such as NAPHIA, CareCredit, the APPA survey or the ASPCA, publishes new data, or when a check finds it out of date. Last full review: December 2026.";

const EDITS = [
  // visible FAQ + FAQPage JSON-LD answer stay identical
  ["index.html", FAQ_OLD, FAQ_NEW, 2],
  ["guides/average-cost-of-owning-a-dog/index.html",
    "<p>The CSV dataset is reviewed quarterly. NAPHIA and AVMA reports drop annually; BLS CPI is monthly. The \"Last reviewed\" date at the top of the page reflects the most recent full audit.</p>",
    "<p>There is no fixed review schedule. We update a figure when its cited source publishes new data or when a check finds it out of date. The last full review was in December 2026; the review date at the top of the page shows when this page was last checked.</p>", 1],
  ["embed/index.html",
    "Static cost tables get stale; this calculator pulls live U.S. averages and updates quarterly.</li>",
    "Static cost tables get stale; this calculator loads the current figures from our dataset, so it shows each update as soon as we make it.</li>", 1],
];

for (const [rel, from, to, want] of EDITS) {
  const file = path.join(ROOT, rel);
  const src = fs.readFileSync(file, "utf8");
  const got = src.split(from).length - 1;
  if (got !== want) throw new Error(`${rel}: expected ${want} match(es), found ${got}`);
  console.log(`${DRY ? "[dry] " : ""}${rel}: ${got} replacement(s)`);
  if (!DRY) fs.writeFileSync(file, src.split(from).join(to), "utf8");
}
