#!/usr/bin/env node
/* Page-vs-engine consistency gate (run by `npm test`).
   (a) Breed pages: the per-year and lifetime figures stated in the FAQ, the meta
       description, any "Lifetime:" statement, "including a $N purchase price" wording,
       quick answer and the opening "Annual: / Lifetime:" line agree
       with what the page's own calculator shows by default (U.S. average,
       adult, standard care, no insurance).
   (b) Every guide data-preset key exists in procedures.csv.
   (c) No emoji in published HTML.
   (d) Every active offers.csv row has disclosure text, a URL and a
       last_reviewed date within 90 days.
   (e) Every base-costs, procedures and insurance-premium row has a source_url
       or source_note, and a last_reviewed date within 18 months.
   Usage: node scripts/validate-consistency.js [--csv-dir <dir>] */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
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

const num = s => Number(String(s).replace(/[$,]/g, ""));
const pages = dir => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })
  .filter(d => d.isDirectory() && fs.existsSync(path.join(ROOT, dir, d.name, "index.html")))
  .map(d => dir + "/" + d.name + "/index.html");
function walk(dir, out) {
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    if (/^(node_modules|\.git|\.claude|docs|audit|scripts|tests|_research|breed_images|\.playwright-mcp)$/.test(d.name)) continue;
    const p = path.join(dir, d.name);
    if (d.isDirectory()) walk(p, out); else if (d.name.endsWith(".html")) out.push(p);
  }
  return out;
}

(async function () {
  await window.PETCOST_DATA.ready();
  const D = window.PETCOST_DATA, E = window.PetCostEngine, errs = [];
  const TOL = 0.05; // stated ranges may be rounded

  // (a) breed FAQ figures vs engine default
  for (const rel of pages("breeds")) {
    const html = fs.readFileSync(path.join(ROOT, rel), "utf8");
    const m = html.match(/<div data-calculator="(dog|cat)"[^>]*data-breed="([^"]+)"/);
    if (!m || /-cost-in-/.test(rel)) continue;
    const r = E.computePet(m[1], { breed: m[2], stage: "adult", state: "US", lifestyle: "standard", insurance: "no", indoor: "indoor" });
    // Ranges: rounded per-year ranges get TOL slack; lifetime ranges (strict) must contain the
    // engine figure. A single "about $X" figure must be within 10%.
    const check = (label, text, val, strict) => {
      if (!text) return;
      const rng = text.match(/\$([\d,]+)\s*[–-]\s*\$([\d,]+)/), one = text.match(/\$([\d,]+)/g), t = strict ? 0 : TOL;
      if (rng) { if (val < num(rng[1]) * (1 - t) || val > num(rng[2]) * (1 + t)) errs.push(`${rel}: ${label} says ${rng[0]}, calculator shows $${Math.round(val)}`); }
      else if (one) { const v = num(one[one.length - 1]); if (Math.abs(val - v) / v > 0.1) errs.push(`${rel}: ${label} says $${v}, calculator shows $${Math.round(val)}`); }
    };
    // Every lifetime statement on the page (meta description, FAQ, quick answer, body).
    const L = r.lifetime.typical;
    for (const x of html.matchAll(/Lifetime(?: cost)?(?::| is typically| runs| typically runs) (?:<strong>)?((?:about |About )?\$[\d,]+(?:\s*[–-]\s*\$[\d,]+)?)(?![\d,])/g)) check("lifetime statement", x[1], L, true);
    for (const x of html.matchAll(/(\$[\d,]+\s*[–-]\s*\$[\d,]+)\+? over (?:a |the )?lifetime/g)) check("lifetime statement", x[1], L, true);
    // "including a $N purchase price, ... will cost roughly $A–$B": the range must hold engine + N.
    for (const x of html.matchAll(/including a (\$[\d,]+) purchase price, [^.]*? will cost (?:roughly |about )?(\$[\d,]+(?:[–-]\$[\d,]+)?)/g)) check("lifetime incl. purchase", x[2], L + num(x[1]), true);
    const faq = name => { const x = html.match(new RegExp('"name":"' + name + '[^"]*","acceptedAnswer":\{"@type":"Answer","text":"([^"]*)"')); return x && x[1]; };
    check("per-year FAQ", (faq("How much does an? [^\"]*cost per year") || "").replace(/\([^)]*\)/g, ""), r.annual.typical);
    const life = faq("What is the lifetime cost");
    if (life && !/including a \$[\d,]+ purchase price/.test(life)) check("lifetime FAQ", life.replace(/\$[\d,]+ purchase price/, ""), r.lifetime.typical, true);
    const lc = html.match(/Lifetime cost: ((?:about )?\$[\d,]+(?:[–-]\$[\d,]+)?)/);
    if (lc) check("lifetime summary", lc[1], r.lifetime.typical, true);
    // Quick-answer box: "about <strong>$X/year</strong> to own and <strong>$Y</strong> over a N-year ..."
    const qa = html.match(/<strong>(\$[\d,]+)\/year<\/strong> to own,? and <strong>(?:about )?(\$[\d,]+(?:[–-]\$[\d,]+)?)<\/strong> over/i);
    if (qa) { check("quick-answer yearly", qa[1], r.annual.typical); check("quick-answer lifetime", qa[2], r.lifetime.typical, true); }
    // Opening line: "Annual: <strong>$X</strong>. Lifetime: <strong>$Y</strong> over ..."
    const op = html.match(/Annual: <strong>([^<]*)<\/strong>\.? Lifetime: <strong>([^<]*)<\/strong>/);
    if (op) { check("opening-line annual", op[1], r.annual.typical); check("opening-line lifetime", op[2], r.lifetime.typical, true); }
    if (/[a-z,] <strong>About \$/.test(html)) errs.push(`${rel}: "About" capitalized mid-sentence`);
  }

  // (b) guide presets resolve
  for (const rel of pages("guides").concat(["vet-bill-calculator/index.html"])) {
    const html = fs.readFileSync(path.join(ROOT, rel), "utf8");
    const m = html.match(/data-preset="([^"]*)"/);
    if (m) m[1].split(",").filter(Boolean).forEach(k => { if (!D.procedures[k]) errs.push(`${rel}: preset "${k}" is not in procedures.csv`); });
  }

  // (c) emoji in published HTML
  const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{FE0F}]/u;
  for (const f of walk(ROOT, [])) {
    const hit = fs.readFileSync(f, "utf8").match(EMOJI);
    if (hit && !/[\u2713\u2714\u2715\u2717]/.test(hit[0])) errs.push(`${path.relative(ROOT, f)}: emoji U+${hit[0].codePointAt(0).toString(16).toUpperCase()}`);
  }

  // (d) active offers carry disclosure + fresh review date
  const rows = D._parseCSV(fs.readFileSync(path.join(ROOT, "assets/data/csv/offers.csv"), "utf8"));
  rows.forEach(o => {
    if (String(o.active).toLowerCase() !== "true") return;
    if (!o.disclosure || !/^https:\/\//.test(o.url || "")) errs.push(`offers.csv ${o.offer_id}: active without disclosure text or https URL`);
    if (!(Date.now() - new Date(o.last_reviewed).getTime() < 90 * 864e5)) errs.push(`offers.csv ${o.offer_id}: last_reviewed missing or older than 90 days`);
    if (!o.partner) errs.push(`offers.csv ${o.offer_id}: active without a partner name`);
    // Insurance: an unlicensed publisher takes only fees that do not depend on a sale, unless counsel cleared it.
    if (/^insurance/.test(o.slot) && !/^(click|lead)$/.test(o.payout_event) && o.counsel_cleared !== "true") errs.push(`offers.csv ${o.offer_id}: insurance offer paid on "${o.payout_event}" needs counsel_cleared=true`);
    if (/amazon/i.test(o.partner + o.url) && !/As an Amazon Associate I earn from qualifying purchases/.test(o.disclosure)) errs.push(`offers.csv ${o.offer_id}: Amazon offer missing the required Associates statement`);
  });
  // Pages say "no current affiliate partnerships" only while nothing is live.
  if (rows.some(o => String(o.active).toLowerCase() === "true")) {
    const stale = [];
    (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (/^(node_modules|\.git|\.claude|docs|audit|scripts|tests|_research)$/.test(e.name)) continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith(".html") && /no current affiliate partnerships|no active affiliate partnerships|are live today|carries a paid link today/i.test(fs.readFileSync(p, "utf8"))) stale.push(path.relative(ROOT, p)); } })(ROOT);
    if (stale.length) errs.push(`active offer, but ${stale.length} page(s) still say there are no partnerships: ${stale.slice(0, 3).join(", ")}`);
  }

  // (e) cost rows carry a source (url or note) and a last_reviewed within 18 months.
  const csvDir = process.argv.includes("--csv-dir") ? path.resolve(process.argv[process.argv.indexOf("--csv-dir") + 1]) : path.join(ROOT, "assets/data/csv");
  for (const [file, keyOf] of [["base-costs", r => r.species + ":" + r.category], ["procedures", r => r.key],
                               ["insurance-monthly-premium", r => r.species + ":" + r.stage], ["external-benchmarks", r => r.key]]) {
    D._parseCSV(fs.readFileSync(path.join(csvDir, file + ".csv"), "utf8")).forEach(r => {
      if (!(r.source_url || "").trim() && !(r.source_note || "").trim()) errs.push(`${file}.csv ${keyOf(r)}: no source_url and no source_note`);
      const age = Date.now() - new Date(r.last_reviewed).getTime();
      if (!(age < 548 * 864e5)) errs.push(`${file}.csv ${keyOf(r)}: last_reviewed "${r.last_reviewed}" missing or older than 18 months`);
    });
  }

  // (f) base-costs insurance rows = the adult premium the calculator uses, x 12.
  { const rd = f => D._parseCSV(fs.readFileSync(path.join(csvDir, f + ".csv"), "utf8"));
    const prem = rd("insurance-monthly-premium");
    rd("base-costs").filter(r => r.category === "insurance").forEach(r => {
      const p = prem.find(q => q.species === r.species && q.stage === "adult");
      for (const k of ["low", "typical", "high"]) if (!p || +r[k] !== +p[k] * 12) errs.push(`base-costs.csv ${r.species}:insurance ${k} ${r[k]} != adult premium x 12 (${p ? p[k] * 12 : "no adult row"})`);
    }); }

  if (errs.length) { console.log(errs.join("\n")); console.log("\nCONSISTENCY: " + errs.length + " problem(s)"); process.exit(1); }
  console.log("CONSISTENCY: ok");
})();
