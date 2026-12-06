#!/usr/bin/env node
/* Breed pages stated a yearly and a lifetime figure in prose/FAQ that had
   drifted from what the page's own calculator shows. This rewrites those
   figures from the engine (U.S. average, adult, standard care, no insurance):
   yearly rounded to $50, lifetime typical rounded to $100. Lifetime is care
   cost only; the purchase price is stated separately, as the calculator does.
   Only pages that fail scripts/validate-consistency.js rules are touched.
   Usage: node scripts/sync-breed-faq-figures-2026-12.js [--dry] */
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
const num = s => Number(String(s).replace(/[$,]/g, "")), usd = n => "$" + Math.round(n).toLocaleString("en-US");
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

(async function () {
  await window.PETCOST_DATA.ready();
  const E = window.PetCostEngine; let touched = 0;
  for (const d of fs.readdirSync(path.join(ROOT, "breeds"))) {
    const f = path.join(ROOT, "breeds", d, "index.html");
    if (/-cost-in-/.test(d) || !fs.existsSync(f)) continue;
    let html = fs.readFileSync(f, "utf8"); const before = html;
    const m = html.match(/<div data-calculator="(dog|cat)"[^>]*data-breed="([^"]+)"/); if (!m) continue;
    const r = E.computePet(m[1], { breed: m[2], stage: "adult", state: "US", lifestyle: "standard", insurance: "no", indoor: "indoor" });
    const faq = name => { const x = html.match(new RegExp('"name":"' + name + '[^"]*","acceptedAnswer":\{"@type":"Answer","text":"([^"]*)"')); return x && x[1]; };
    const log = [];

    const yr = (faq("How much does an? [^\"]*cost per year") || "").replace(/\([^)]*\)/g, "");
    const one = !/\$[\d,]+\s*[–-]\s*\$/.test(yr) && yr.match(/\$([\d,]+)/);
    if (one && Math.abs(r.annual.typical - num(one[1])) / num(one[1]) > 0.1) {
      const neu = usd(Math.round(r.annual.typical / 50) * 50);
      const re = new RegExp(esc("$" + one[1]) + "(?=( per| a) year)", "g");
      log.push("yearly $" + one[1] + " -> " + neu + " x" + (html.match(re) || []).length);
      html = html.replace(re, () => neu);
    }

    const life = faq("What is the lifetime cost");
    const rng = life && life.match(/\$([\d,]+)[–-]\$([\d,]+)/);
    if (rng && (r.lifetime.typical < num(rng[1]) * 0.95 || r.lifetime.typical > num(rng[2]) * 1.05)) {
      const neu = usd(Math.round(r.lifetime.typical / 100) * 100), old = esc(rng[0]);
      html = html.replace(new RegExp("including a (\\$[\\d,]+) purchase price, (an? [^.]*?) will cost roughly " + old + "\\.", "g"),
        (_, p, who) => who + " will cost about " + neu + " to care for at typical U.S. prices, on top of a " + p + " purchase price.");
      html = html.replace(new RegExp("(>\\s*)" + old, "g"), (_, lead) => lead + "About " + neu);
      const n = (html.match(new RegExp(old, "g")) || []).length;
      html = html.replace(new RegExp("(roughly |about )?" + old, "g"), () => "about " + neu);
      log.push("lifetime " + rng[0] + " -> " + neu + " (+" + n + " inline)");
    }
    // "Lifetime cost: about $X" summaries that state one figure
    const lc = html.match(/Lifetime cost: about (\$[\d,]+)(?![–-])/);
    if (lc && Math.abs(r.lifetime.typical - num(lc[1])) / num(lc[1]) > 0.1) {
      const neu = usd(Math.round(r.lifetime.typical / 100) * 100), re = new RegExp(esc(lc[1]) + "(?![\\d,])", "g");
      log.push("lifetime " + lc[1] + " -> " + neu + " x" + html.match(re).length);
      html = html.replace(re, () => neu);
    }
    // Quick-answer box: "<strong>$X/year</strong> to own and <strong>$Y</strong> over"
    const qa = html.match(/<strong>(\$[\d,]+)\/year<\/strong>( to own,? and <strong>)(?:about |About )?(\$[\d,]+(?:[–-]\$[\d,]+)?)(<\/strong> over)/);
    if (qa) {
      const y = usd(Math.round(r.annual.typical / 50) * 50), l = "about " + usd(Math.round(r.lifetime.typical / 100) * 100);
      const fixed = "<strong>" + y + "/year</strong>" + qa[2] + l + qa[4];
      if (fixed !== qa[0]) { log.push("quick answer -> " + y + "/year, " + l); html = html.replace(qa[0], () => fixed); }
    }
    if (html !== before) { touched++; console.log(d + ": " + log.join("; ")); if (!DRY) fs.writeFileSync(f, html); }
  }
  console.log((DRY ? "dry run: " : "written: ") + touched + " pages");
})();
