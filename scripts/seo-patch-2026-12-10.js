#!/usr/bin/env node
/* One-shot SEO correctness patch (audit/SEO_AUDIT_AND_PLAN_FOR_CODEX_2026-12-10.md, tasks A1-A2).
   - Removes the legacy <h2>Quick answer</h2> block on five state pages: it duplicated the
     generated lede and quoted ranges the engine does not produce.
   - Fixes the Arizona row label, the homepage guide count and the dog-surgery title floor. */
const fs = require("fs"), path = require("path"), assert = require("assert");
const ROOT = path.resolve(__dirname, "..");
const edit = (rel, fn) => { const f = path.join(ROOT, rel); const a = fs.readFileSync(f, "utf8"); const b = fn(a); if (a !== b) { fs.writeFileSync(f, b); console.log("updated " + rel); } };

for (const s of ["arizona", "georgia", "illinois", "north-carolina", "pennsylvania"]) {
  edit(`states/${s}-pet-cost/index.html`, h => h.replace(/[ \t]*<h2>Quick answer<\/h2>\r?\n[ \t]*<p>[^\n]*<\/p>\r?\n(?:[ \t]*\r?\n)?/, ""));
}
edit("states/arizona-pet-cost/index.html", h => h.replace("Valley fever testing &amp; (endemic)", "Valley fever testing (endemic)"));
edit("index.html", h => h.replace("40+ guides →", "70+ guides →"));
edit("guides/dog-surgery-cost/index.html", h => h.split("$150–$8,000").join("$200–$8,000")); // title, social titles, headline, both FAQ answers (visible + JSON-LD)
edit("guides/index.html", h => h.replace("Dog surgery runs $150–$8,000:", "Dog surgery runs $200–$8,000:"));

// self-check: one quick answer per state page, no leftovers
for (const d of fs.readdirSync(path.join(ROOT, "states"))) {
  const f = path.join(ROOT, "states", d, "index.html"); if (!fs.existsSync(f)) continue;
  const n = (fs.readFileSync(f, "utf8").match(/quick answer/gi) || []).length;
  assert(n <= 1, d + ": " + n + " quick-answer blocks");
}
assert(!fs.readFileSync(path.join(ROOT, "guides/dog-surgery-cost/index.html"), "utf8").includes("$150–$8,000"));
console.log("ok");
