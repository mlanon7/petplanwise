#!/usr/bin/env node
/* List every source host cited by the CSV data files.
   For each CSV in assets/data/csv/ with a source_url (or second_source_url)
   column: each host, how many rows cite it, newest last_reviewed, and how
   many rows have no source. Read-only. Usage: node scripts/list-cited-sources.js */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const DIR = path.join(ROOT, "assets", "data", "csv");

// Reuse the site's own CSV parser so quoting rules match the runtime.
const ctx = { window: {}, fetch: () => new Promise(() => {}) };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "assets", "data", "csv-loader.js"), "utf8"), ctx);
const parseCSV = ctx.window.PETCOST_DATA._parseCSV;

const all = {};
for (const file of fs.readdirSync(DIR).filter((f) => f.endsWith(".csv")).sort()) {
  const rows = parseCSV(fs.readFileSync(path.join(DIR, file), "utf8"));
  const cols = ["source_url", "second_source_url"].filter((c) => rows.length && c in rows[0]);
  if (!cols.length) continue;
  const hosts = {};
  let unsourced = 0;
  for (const r of rows) {
    const urls = cols.map((c) => r[c]).filter(Boolean);
    if (!urls.length) unsourced++;
    for (const u of urls) {
      let h;
      try { h = new URL(u).host.replace(/^www\./, ""); } catch (e) { h = "INVALID:" + u; }
      const e = (hosts[h] = hosts[h] || { rows: 0, newest: "" });
      e.rows++;
      if ((r.last_reviewed || "") > e.newest) e.newest = r.last_reviewed;
      const a = (all[h] = all[h] || { rows: 0, files: new Set() });
      a.rows++; a.files.add(file);
    }
  }
  console.log(`\n${file}  (${rows.length} rows, ${unsourced} without a source)`);
  for (const [h, e] of Object.entries(hosts).sort((a, b) => b[1].rows - a[1].rows || a[0].localeCompare(b[0])))
    console.log(`  ${h.padEnd(34)} ${String(e.rows).padStart(4)}  newest ${e.newest || "-"}`);
}

console.log("\nAll hosts:");
for (const [h, a] of Object.entries(all).sort((x, y) => y[1].rows - x[1].rows || x[0].localeCompare(y[0])))
  console.log(`  ${h.padEnd(34)} ${String(a.rows).padStart(4)}  ${[...a.files].join(", ")}`);
