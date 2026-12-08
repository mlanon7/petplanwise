#!/usr/bin/env node
/* Breed pages stated a yearly and a lifetime figure in prose/FAQ that had
   drifted from what the page's own calculator shows. This rewrites those
   figures from the engine (U.S. average, adult, standard care, no insurance):
   yearly rounded to $50, lifetime typical rounded to $100. Lifetime is care
   cost only; the purchase price is stated separately, as the calculator does.
   Only pages that fail scripts/validate-consistency.js rules are touched.
   --exact (added for growth plan phase 3): also rewrite single figures that
   pass the tolerance but differ from the rounded engine value.
   Usage: node scripts/sync-breed-faq-figures-2026-12.js [--dry] [--exact] */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, ".."), DRY = process.argv.includes("--dry"), EXACT = process.argv.includes("--exact");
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
    if (one && (EXACT ? num(one[1]) !== Math.round(r.annual.typical / 50) * 50 : Math.abs(r.annual.typical - num(one[1])) / num(one[1]) > 0.1)) {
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
    // --exact: a lifetime FAQ that states one "about $X" figure
    const lone = EXACT && life && !rng && life.match(/about (\$[\d,]+)(?![\d,]|[–-])/);
    if (lone && num(lone[1]) !== Math.round(r.lifetime.typical / 100) * 100) {
      const neu = usd(Math.round(r.lifetime.typical / 100) * 100), re = new RegExp("about " + esc(lone[1]) + "(?![\\d,])", "g");
      log.push("lifetime about " + lone[1] + " -> " + neu + " x" + html.match(re).length);
      html = html.replace(re, () => "about " + neu);
    }
    // "Lifetime cost: about $X" summaries that state one figure
    const lc = html.match(/Lifetime cost: about (\$[\d,]+)(?![–-])/);
    if (lc && (EXACT ? num(lc[1]) !== Math.round(r.lifetime.typical / 100) * 100 : Math.abs(r.lifetime.typical - num(lc[1])) / num(lc[1]) > 0.1)) {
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
    // Opening line: "Annual: <strong>$X</strong>. Lifetime: <strong>$A–$B</strong> over ..."
    const op = html.match(/Annual: <strong>([^<]*)<\/strong>(\.? Lifetime: <strong>)([^<]*)(<\/strong>)/);
    if (op) {
      const y = Math.round(r.annual.typical / 50) * 50, l = Math.round(r.lifetime.typical / 100) * 100;
      const off = (txt, val, round) => {
        const rg = txt.match(/\$([\d,]+)\s*[–-]\s*\$([\d,]+)/), o = txt.match(/\$([\d,]+)/);
        if (rg) return val < num(rg[1]) * 0.95 || val > num(rg[2]) * 1.05;
        return !o || (EXACT ? num(o[1]) !== round : Math.abs(val - num(o[1])) / num(o[1]) > 0.1);
      };
      const a = off(op[1], r.annual.typical, y) ? usd(y) : op[1];
      const lt = off(op[3], r.lifetime.typical, l) ? "About " + usd(l) : op[3];
      const fixed = "Annual: <strong>" + a + "</strong>" + op[2] + lt + op[4];
      if (fixed !== op[0]) { log.push("opening line " + op[1] + " / " + op[3] + " -> " + a + " / " + lt); html = html.replace(op[0], () => fixed); }
    }
    // Strict lifetime pass (2026-12-08): every lifetime range stated anywhere on the page
    // (meta, FAQ, quick answer, body) must contain the engine figure; a "including a $N
    // purchase price ... roughly $A–$B" range must contain engine + N. Out-of-range figures
    // become "about $X" (engine typical to $100), with the purchase price stated separately.
    {
      const L = r.lifetime.typical, LN = usd(Math.round(L / 100) * 100), bad = new Set();
      const inR = (txt, v) => { const g = txt.match(/\$([\d,]+)\s*[–-]\s*\$([\d,]+)/); return g ? v >= num(g[1]) && v <= num(g[2]) : Math.abs(v - num(txt)) / num(txt) <= 0.1; };
      html = html.replace(/including a (\$[\d,]+) purchase price, (an? [^.]*?) will cost roughly (\$[\d,]+[–-]\$[\d,]+)\./g, (s, p, who, rg) => {
        if (inR(rg, L + num(p))) return s;
        log.push("purchase sentence " + rg + " -> " + LN); return who + " will cost about " + LN + " to care for at typical U.S. prices, on top of a " + p + " purchase price.";
      });
      html = html.replace(/(Lifetime(?: cost)?(?::| is typically| runs| typically runs) (?:<strong>)?)(about |About )?(\$[\d,]+(?:\s*[–-]\s*\$[\d,]+)?\+?)(?![\d,])/g, (s, lead, ab, fig) => {
        if (inR(fig.replace(/\+$/, ""), L)) return s;
        if (/[–-]/.test(fig)) bad.add(fig);
        log.push("lifetime " + fig + " -> " + LN); return lead + (/:\s*<strong>$/.test(lead) ? "About " : "about ") + LN;
      });
      html = html.replace(/(\$[\d,]+\s*[–-]\s*\$[\d,]+\+?)( over (?:a |the )?lifetime)/g, (s, fig, tail) => {
        if (inR(fig, L)) return s;
        bad.add(fig); log.push("lifetime " + fig + " -> " + LN); return "about " + LN + tail;
      });
      // Causal claims that only made sense next to the old, higher ranges (Bulldog and French
      // Bulldog: the engine's lifetime is below most breeds because the lifespan is short).
      for (const [a, b] of [
        ["Lifetime cost is typically about $25,600 because of brachycephalic health issues.", "Lifetime cost is typically about $25,600; brachycephalic health issues are the main cost risk."],
        ["Brachycephalic syndrome and hip dysplasia drive lifetime cost higher than nearly any other popular breed.", "Brachycephalic syndrome and hip dysplasia are the main health-cost risks."],
        ["<strong>About $25,600</strong> — driven by brachycephalic health issues.", "<strong>About $25,600</strong>; brachycephalic health issues are the main cost risk."],
        ["typically <strong>About ", "typically <strong>about "]])
        if (html.includes(a)) { log.push("wording: " + a.slice(0, 40)); html = html.split(a).join(b); }
      for (const fig of bad) {
        const re = new RegExp("(roughly |about )?" + esc(fig) + (/\+$/.test(fig) ? "" : "\\+?") + "(?![\\d,])", "g"), k = (html.match(re) || []).length;
        if (k) { log.push("lifetime " + fig + " -> " + LN + " (+" + k + " more)"); html = html.replace(re, () => "about " + LN); }
      }
    }
    // The per-year figure is the calculator's annual total, which has no emergency-fund line.
    const efc = "food, preventive care, grooming, and emergency fund contributions";
    if (html.includes(efc)) { log.push("dropped 'emergency fund contributions' x" + (html.split(efc).length - 1)); html = html.split(efc).join("food, preventive care, and grooming"); }
    if (html !== before) { touched++; console.log(d + ": " + log.join("; ")); if (!DRY) fs.writeFileSync(f, html); }
  }
  console.log((DRY ? "dry run: " : "written: ") + touched + " pages");
})();
