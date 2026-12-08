#!/usr/bin/env node
/* Builds /vet-price-report/index.html from assets/data/csv/observed-clinic-prices.csv (plan item RP5).
   Re-runnable. Every figure on the page comes from a CSV cell or is computed here from CSV cells;
   the number check at the end fails the run if the page shows any other number.
   When the private raw files are present, the page is also checked for clinic ids, URL hosts and
   cities from them (the same RP4 guard gen-observed-prices.js applies to the CSV).
   Usage: node scripts/gen-vet-price-report.js           write the page
          node scripts/gen-vet-price-report.js --check   write nothing; exit 1 if the page differs */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const { rowsOf, identityGuard } = require("./check-observed-raw");
const ROOT = path.resolve(__dirname, "..");
const CHECK = process.argv.includes("--check");
const OUT = path.join(ROOT, "vet-price-report/index.html");
const URL_ = "https://petplanwise.com/vet-price-report/";
const CSV_PATH = "/assets/data/csv/observed-clinic-prices.csv";
const PUBLISHED = "2026-12-08"; // first publication date of this page (JSON-LD only)
const CONTACT = "martin@petplanwise.com"; // the address on /contact/

const rd = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const parse = text => { const [h, ...rs] = rowsOf(text); return rs.map(r => Object.fromEntries(h.map((k, i) => [k, (r[i] || "").trim()]))); };
const rows = parse(rd("assets/data/csv/observed-clinic-prices.csv"));
const NAME = Object.fromEntries(parse(rd("assets/data/csv/state-multipliers.csv")).map(r => [r.state, r.name]));
for (const r of rows) for (const k of ["clinics", "median", "p25", "p75", "min", "max"]) r[k] = +r[k];

/* ---------- numbers the page may show: CSV cells, plus values computed below (reg) ---------- */
const ALLOWED = new Set();
for (const r of rows) for (const v of Object.values(r)) for (const m of String(v).match(/\d+(?:\.\d+)?/g) || []) ALLOWED.add(m);
const reg = x => { ALLOWED.add(String(x)); return x; };

const SERVICES = ["office_exam", "dog_spay", "dog_neuter", "cat_spay", "cat_neuter", "dental_cleaning", "rabies_vaccine"];
const LABEL = { office_exam: "Exam", dog_spay: "Dog spay", dog_neuter: "Dog neuter", cat_spay: "Cat spay", cat_neuter: "Cat neuter", dental_cleaning: "Dental cleaning", rabies_vaccine: "Rabies vaccine" };
const lower = s => s.toLowerCase();
const GROUP = { full_service: "Full-service", low_cost: "Low-cost" };
const ALLKEY = rows.map(r => r.state).find(s => /^US\d+$/.test(s));
assert(ALLKEY, "no all-states aggregate row (USnn) in the CSV");
const N = reg(+ALLKEY.slice(2)); // jurisdictions collected
const cell = (s, v, g) => rows.find(r => r.state === s && r.service === v && r.clinic_group === g);
const money = n => "$" + n.toLocaleString("en-US");
const chainOnly = r => /every value here is from a chain clinic/.test(r.source_note);
const MIN = reg(Math.min(...rows.map(r => r.clinics))); // smallest published cell = the publication threshold
const collected = [...new Set(rows.map(r => r.collected))];
assert.strictEqual(collected.length, 1, "expected one collection window in the CSV");
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const [Y, M] = collected[0].split("-");
const YEAR = reg(+Y), WINDOW = `${MONTHS[+M - 1]} ${YEAR}`;

/* ---------- tile-grid layout (conventional US tile grid, 11 columns x 8 rows, incl. D.C.) ---------- */
const GRID = [
  ["AK", 0, 0], ["ME", 0, 10], ["VT", 1, 9], ["NH", 1, 10],
  ["WA", 2, 0], ["ID", 2, 1], ["MT", 2, 2], ["ND", 2, 3], ["MN", 2, 4], ["IL", 2, 5], ["WI", 2, 6], ["MI", 2, 7], ["NY", 2, 8], ["RI", 2, 9], ["MA", 2, 10],
  ["OR", 3, 0], ["NV", 3, 1], ["WY", 3, 2], ["SD", 3, 3], ["IA", 3, 4], ["IN", 3, 5], ["OH", 3, 6], ["PA", 3, 7], ["NJ", 3, 8], ["CT", 3, 9],
  ["CA", 4, 0], ["UT", 4, 1], ["CO", 4, 2], ["NE", 4, 3], ["MO", 4, 4], ["KY", 4, 5], ["WV", 4, 6], ["VA", 4, 7], ["MD", 4, 8], ["DE", 4, 9],
  ["AZ", 5, 1], ["NM", 5, 2], ["KS", 5, 3], ["AR", 5, 4], ["TN", 5, 5], ["NC", 5, 6], ["SC", 5, 7], ["DC", 5, 8],
  ["OK", 6, 3], ["LA", 6, 4], ["MS", 6, 5], ["AL", 6, 6], ["GA", 6, 7],
  ["HI", 7, 0], ["TX", 7, 3], ["FL", 7, 8],
];
assert.strictEqual(GRID.length, N, `the CSV aggregate covers ${N} jurisdictions; the tile grid has ${GRID.length}`);
assert.strictEqual(new Set(GRID.map(g => g[1] + "," + g[2])).size, GRID.length, "two tiles share a square");
const STATES = GRID.map(g => g[0]);
for (const r of rows) assert(r.state === ALLKEY || STATES.includes(r.state), `CSV state ${r.state} is not on the tile grid`);
for (const s of STATES) assert(NAME[s], `no name for ${s} in state-multipliers.csv`);
const byName = a => [...a].sort((x, y) => NAME[x].localeCompare(NAME[y]));
const MET = byName(STATES.filter(s => cell(s, "office_exam", "full_service")));
const SHORT = byName(STATES.filter(s => !MET.includes(s)));
const hasDC = MET.includes("DC");
const metPhrase = hasDC ? `${reg(MET.length - 1)} States and D.C.` : `${MET.length} States`;
const allPhrase = STATES.includes("DC") ? `all ${reg(N - 1)} states and D.C.` : `all ${N} states`;
const listJoin = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];

/* ---------- computed values ---------- */
const q = (sorted, p) => { const i = (sorted.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo); };
const fs1 = v => cell(ALLKEY, v, "full_service"), lc1 = v => cell(ALLKEY, v, "low_cost");
for (const v of SERVICES) for (const g of ["full_service", "low_cost"]) assert(cell(ALLKEY, v, g), `missing aggregate cell ${v} ${g}`);
const nPrices = reg(rows.filter(r => r.state === ALLKEY).reduce((s, r) => s + r.clinics, 0)); // one value per clinic and service, so the aggregate cells sum to the price count
const ratio = v => +(fs1(v).median / lc1(v).median).toFixed(1);
const SN = ["dog_spay", "dog_neuter", "cat_spay", "cat_neuter"];
const snSorted = [...SN].sort((a, b) => ratio(a) - ratio(b));
const snLo = snSorted[0], snHi = snSorted[snSorted.length - 1];
const closest = [...SERVICES].sort((a, b) => fs1(a).median / lc1(a).median - fs1(b).median / lc1(b).median)[0];
const ex = s => cell(s, "office_exam", "full_service");
const exSorted = [...MET].sort((a, b) => ex(a).median - ex(b).median || NAME[a].localeCompare(NAME[b]));
const meds = exSorted.map(s => ex(s).median);
const qs = [0.25, 0.5, 0.75].map(p => q(meds, p));
const [Q1, Q3] = [reg(Math.round(qs[0])), reg(Math.round(qs[2]))];
const lowS = exSorted[0], highS = exSorted[exSorted.length - 1];
const chainMet = MET.filter(s => chainOnly(ex(s)));
const exClinics = MET.map(s => ex(s).clinics);
const ESTD = [...new Set(rows.flatMap(r => (r.source_note.match(/estimates? dated ([^;.]+)/) || [, ""])[1].split(/, | or /).filter(Boolean)))]
  .sort((a, b) => a.slice(-4) - b.slice(-4) || MONTHS.indexOf(a.split(" ")[0]) - MONTHS.indexOf(b.split(" ")[0]));
const star = r => chainOnly(r) ? "*" : "";
const stateLabel = s => NAME[s];
const examPhrase = s => `${money(ex(s).median)} in ${stateLabel(s)} (${ex(s).clinics} clinics${chainOnly(ex(s)) ? ", chain clinics only" : ""})`;

const findings = [
  `<strong>The median posted exam fee at full-service clinics was ${money(fs1("office_exam").median)}.</strong> The middle half of ${fs1("office_exam").clinics} clinics posted between ${money(fs1("office_exam").p25)} and ${money(fs1("office_exam").p75)}. At low-cost and nonprofit clinics the median was ${money(lc1("office_exam").median)} (${lc1("office_exam").clinics} clinics).`,
  `<strong>Spay and neuter cost ${reg(ratio(snLo).toFixed(1))} to ${reg(ratio(snHi).toFixed(1))} times as much at full-service clinics as at low-cost clinics.</strong> The ${lower(LABEL[snLo])} median was ${money(fs1(snLo).median)} against ${money(lc1(snLo).median)}; the ${lower(LABEL[snHi])} median was ${money(fs1(snHi).median)} against ${money(lc1(snHi).median)}. Some low-cost clinics limit who can use them, for example by income.`,
  `<strong>The two groups were closest on ${lower(LABEL[closest])}:</strong> ${money(fs1(closest).median)} at full-service clinics against ${money(lc1(closest).median)} at low-cost clinics (${fs1(closest).clinics} and ${lc1(closest).clinics} clinics).`,
  `<strong>State medians for a full-service exam ran from ${examPhrase(lowS)} to ${examPhrase(highS)}.</strong> Half of the ${MET.length} with a state figure fall between ${money(Q1)} and ${money(Q3)}. Each state median rests on ${Math.min(...exClinics)} to ${Math.max(...exClinics)} clinics, so one or two clinics can move it.`,
];

/* ---------- tile map ---------- */
const PITCH = 60, TILE = 56;
const binEdges = [qs[0], qs[1], qs[2]]; // quartiles of the state medians
const binOf = m => binEdges.filter(e => m > e).length;
const bins = [0, 1, 2, 3].map(b => MET.filter(s => binOf(ex(s).median) === b).map(s => ex(s).median));
const tiles = GRID.map(([s, r, c]) => {
  const x = c * PITCH, y = r * PITCH, e = ex(s);
  const cls = e ? `t${binOf(e.median)}` : "tn";
  const tip = e ? `${NAME[s]}: median ${money(e.median)}, ${e.clinics} clinics${chainOnly(e) ? ", chain clinics only" : ""}` : `${NAME[s]}: fewer than ${MIN} full-service clinics posted an exam fee`;
  return `      <g class="${cls}"><title>${tip}</title><rect x="${x}" y="${y}" width="${TILE}" height="${TILE}" rx="6"/>` +
    `<text x="${x + TILE / 2}" y="${y + 21}" class="ab">${s}</text>` +
    `<text x="${x + TILE / 2}" y="${y + 43}" class="${e ? "v" : "nv"}">${e ? money(e.median) + (chainOnly(e) ? '<tspan class="st">*</tspan>' : "") : "too few"}</text></g>`;
}).join("\n");
const legend = bins.map((b, i) => b.length ? `<li><span class="sw t${i}"></span>${money(reg(Math.min(...b)))} to ${money(reg(Math.max(...b)))}</li>` : "").join("") +
  `<li><span class="sw tn"></span>too few: fewer than ${MIN} full-service clinics posted an exam fee</li>` +
  (chainMet.length ? `<li><span class="sw-star">*</span>every exam price in the state came from chain clinics</li>` : "");

/* ---------- tables ---------- */
const svcIdx = Object.fromEntries(SERVICES.map((v, i) => [v, i]));
const stateRows = rows.filter(r => r.state !== ALLKEY).sort((a, b) => NAME[a.state].localeCompare(NAME[b.state]) || svcIdx[a.service] - svcIdx[b.service] || a.clinic_group.localeCompare(b.clinic_group));
const bigTable = stateRows.map(r => `        <tr><td data-v="${NAME[r.state]}">${NAME[r.state]}</td><td data-v="${svcIdx[r.service]}">${LABEL[r.service]}</td><td data-v="${GROUP[r.clinic_group]}">${GROUP[r.clinic_group]}</td><td class="num" data-v="${r.median}">${money(r.median)}${star(r)}</td><td class="num" data-v="${r.clinics}">${r.clinics}</td></tr>`).join("\n");
const cmpTable = SERVICES.map(v => { const f = fs1(v), l = lc1(v); return `        <tr><td>${LABEL[v]}</td><td class="num">${money(f.median)} <span class="muted">(${f.clinics})</span></td><td class="num">${money(f.p25)} to ${money(f.p75)}</td><td class="num">${money(l.median)} <span class="muted">(${l.clinics})</span></td><td class="num">${money(l.p25)} to ${money(l.p75)}</td><td class="num">${reg((f.median / l.median).toFixed(1))}</td></tr>`; }).join("\n");
const weightPhrase = (rows.find(r => /\d+-\d+ lb dog/.test(r.source_note)) || { source_note: "" }).source_note.match(/\d+-\d+ lb/)[0]; // the band stated in the CSV notes

/* ---------- page ---------- */
const vcs = rd("guides/vet-costs-by-state/index.html");
const CSSV = vcs.match(/site\.css\?v=([\w]+)/)[1], LAYOUT = vcs.match(/layout-([\w]+)\.js/)[1]; // follow the current cache-bust version
const TITLE = `Vet Price Report ${YEAR}: What Clinics Post in ${metPhrase}`;
const DESC = `Median vet prices posted on clinic websites in ${WINDOW}: exam, spay, neuter, dental cleaning and rabies vaccine, full-service against low-cost clinics. State map, table and CSV.`;
const H1 = `Vet price report ${YEAR}: what clinics post on their websites`;
const ld = [
  { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://petplanwise.com/" },
    { "@type": "ListItem", position: 2, name: "Vet price report", item: URL_ }] },
  { "@context": "https://schema.org", "@type": "Dataset", name: `Posted veterinary clinic prices by state (${WINDOW})`,
    description: `Median, middle-half and low-high prices that veterinary clinics in ${allPhrase} post on their own websites, by state, service and clinic group (full-service or low-cost). Collected ${WINDOW}. Clinic names withheld; cells with fewer than ${MIN} clinics are left out. Posted prices, not quotes.`,
    url: URL_, keywords: ["vet prices by state", "vet exam fee", "spay neuter cost", "veterinary price survey"],
    license: "https://creativecommons.org/licenses/by/4.0/", isAccessibleForFree: true,
    creator: { "@type": "Organization", name: "PetPlanWise", url: "https://petplanwise.com/" },
    temporalCoverage: collected[0], spatialCoverage: { "@type": "Place", name: "United States" },
    variableMeasured: ["median posted price", "25th percentile", "75th percentile", "minimum", "maximum", "number of clinics"],
    distribution: [{ "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: "https://petplanwise.com" + CSV_PATH }] },
  { "@context": "https://schema.org", "@type": "Article", headline: TITLE, datePublished: PUBLISHED, dateModified: PUBLISHED,
    author: { "@type": "Organization", name: "PetPlanWise Editorial", url: "https://petplanwise.com/about/" },
    publisher: { "@type": "Organization", name: "PetPlanWise", url: "https://petplanwise.com/", logo: { "@type": "ImageObject", url: "https://petplanwise.com/assets/og-image.png" } },
    mainEntityOfPage: URL_, image: "https://petplanwise.com/assets/og-image.png" },
];
const esc = s => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

const html = `<!doctype html>
<html lang="en">
<head>
<script data-theme-init>(function(){try{document.documentElement.setAttribute("data-theme",localStorage.getItem("ppw-theme")==="dark"?"dark":"light");}catch(e){}})();</script>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(TITLE)}</title>
  <meta name="description" content="${esc(DESC)}" />
  <meta property="og:title" content="${esc(TITLE)}" />
  <meta property="og:description" content="${esc(DESC)}" />
  <link rel="canonical" href="${URL_}" />
<meta property="og:site_name" content="PetPlanWise" />
  <meta property="og:url" content="${URL_}" />
  <meta property="og:image" content="https://petplanwise.com/assets/og-image.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:type" content="article" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:image" content="https://petplanwise.com/assets/og-image.png" />
  <meta name="twitter:title" content="${esc(TITLE)}" />
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' rx='20' fill='%230F766E'/%3E%3Ctext x='50' y='66' font-family='system-ui,sans-serif' font-weight='700' font-size='58' fill='white' text-anchor='middle'%3E%24%3C/text%3E%3C/svg%3E" />

  <link rel="preconnect" href="https://fonts.googleapis.com" data-ppw-inter>
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin data-ppw-inter>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" data-ppw-inter>
  <link rel="stylesheet" href="/assets/css/site.css?v=${CSSV}" />
  <script src="/assets/js/layout-${LAYOUT}.js" defer></script>
  <style>
    .tile-map { max-width: 720px; margin: 16px 0 8px; }
    .tile-map svg { display: block; width: 100%; height: auto; }
    .tile-map rect { stroke: var(--border-2); stroke-width: 1; }
    .tile-map text { text-anchor: middle; font-family: inherit; fill: var(--ink); }
    .tile-map .ab { font-size: 14px; font-weight: 600; }
    .tile-map .v { font-size: 17px; font-weight: 700; font-variant-numeric: tabular-nums; }
    .tile-map .st { font-size: 13px; }
    .tile-map .nv { font-size: 13px; fill: var(--muted); }
    .tile-map, .map-legend { --b0: 20%; --b1: 40%; --b2: 64%; --b3: 100%; }
    :root[data-theme="dark"] .tile-map, :root[data-theme="dark"] .map-legend { --b0: 18%; --b1: 38%; --b2: 72%; }
    .t0 rect, .sw.t0 { fill: color-mix(in srgb, var(--primary) var(--b0), var(--surface)); background: color-mix(in srgb, var(--primary) var(--b0), var(--surface)); }
    .t1 rect, .sw.t1 { fill: color-mix(in srgb, var(--primary) var(--b1), var(--surface)); background: color-mix(in srgb, var(--primary) var(--b1), var(--surface)); }
    .t2 rect, .sw.t2 { fill: color-mix(in srgb, var(--primary) var(--b2), var(--surface)); background: color-mix(in srgb, var(--primary) var(--b2), var(--surface)); }
    .t3 rect, .sw.t3 { fill: var(--primary); background: var(--primary); }
    .t3 text { fill: var(--on-primary); }
    :root[data-theme="dark"] .t2 text { fill: var(--on-primary); }
    .tn rect { fill: var(--surface-2); stroke-dasharray: 4 3; }
    .sw.tn { background: var(--surface-2); border-style: dashed; }
    .map-legend { list-style: none; padding: 0; margin: 8px 0 0; display: flex; flex-wrap: wrap; gap: 6px 18px; font-size: 14px; color: var(--ink-2); }
    .map-legend li { display: flex; align-items: center; gap: 8px; }
    .map-legend .sw { display: inline-block; width: 18px; height: 18px; border-radius: 4px; border: 1px solid var(--border-2); }
    .map-legend .sw-star { display: inline-block; width: 18px; text-align: center; font-weight: 700; }
    #price-table th button { background: none; border: 0; padding: 0; margin: 0; font: inherit; color: inherit; text-align: inherit; cursor: pointer; }
    .findings li { margin-bottom: 10px; }
  </style>
${ld.map(o => `  <script type="application/ld+json">${JSON.stringify(o)}</script>`).join("\n")}
</head>
<body>
<div id="site-header"></div>
<main>
  <div class="container"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>›</span>Vet price report</nav></div>
  <section style="padding: 24px 0 12px;"><div class="container">
    <h1>${H1}</h1>
    <p class="last-updated-stamp last-updated-static">Prices collected: <strong>${WINDOW}</strong> · <a href="#method">Method</a> · <a href="${CSV_PATH}" download>Download the CSV</a></p>
    <p class="lede prose">We read the prices that veterinary clinics in ${allPhrase} post on their own websites and recorded ${nPrices.toLocaleString("en-US")} of them, one per clinic and service. ${MET.length} of the ${N} had enough clinics for a state exam figure. These are posted prices, not quotes: ask your clinic what a visit will cost.</p>
  </div></section>

  <section><div class="container prose">
    <h2>What the prices show</h2>
    <ul class="findings">
${findings.map(f => `      <li>${f}</li>`).join("\n")}
    </ul>

    <h2>Median exam fee at full-service clinics, by state</h2>
    <p>Each square is one state, placed roughly where it sits on a map. The figure in the square is the median exam fee that full-service clinics in that state post on their websites. The stronger the shading, the higher the fee.</p>
    <div class="tile-map">
    <svg viewBox="0 0 ${11 * PITCH - (PITCH - TILE)} ${8 * PITCH - (PITCH - TILE)}" role="img" aria-labelledby="map-title map-desc">
      <title id="map-title">Median posted exam fee at full-service clinics by state, ${WINDOW}</title>
      <desc id="map-desc">A grid of squares, one per state and D.C., each showing the state's median exam fee or "too few" where fewer than ${MIN} clinics posted one. The same figures are in the table below.</desc>
${tiles}
    </svg>
    </div>
    <ul class="map-legend">${legend}</ul>
    <p class="muted" style="font-size:14px;">Too few clinics for a state figure: ${listJoin(SHORT.map(stateLabel))}.</p>

    <h2>Full-service against low-cost clinics</h2>
    <p>Full-service clinics are private practices and chain hospitals. Low-cost clinics are nonprofit, shelter and mobile clinics, which often focus on spay, neuter and vaccines. The figures below combine ${allPhrase}; the number of clinics is in brackets.</p>
    <div style="overflow-x:auto;">
    <table class="cost-table" id="group-table">
      <thead><tr><th>Service</th><th class="num">Full-service median</th><th class="num">Middle half</th><th class="num">Low-cost median</th><th class="num">Middle half</th><th class="num">Ratio</th></tr></thead>
      <tbody>
${cmpTable}
      </tbody>
    </table>
    </div>
    <p class="muted" style="font-size:14px;">Middle half: the range that holds the middle half of clinic prices. Ratio: the full-service median divided by the low-cost median. What a price includes varies between clinics of both kinds, for example bloodwork, pain medication or X-rays.</p>

    <h2>Every state, service and clinic group</h2>
    <p>Click a column header to sort. Medians come from at least ${MIN} clinics; an asterisk marks a figure where every price came from chain clinics.</p>
    <div style="overflow-x:auto;">
    <table class="cost-table" id="price-table">
      <thead><tr>
        <th aria-sort="ascending"><button type="button" data-sort>State<span aria-hidden="true"> ↕</span></button></th>
        <th><button type="button" data-sort>Service<span aria-hidden="true"> ↕</span></button></th>
        <th><button type="button" data-sort>Clinic group<span aria-hidden="true"> ↕</span></button></th>
        <th class="num"><button type="button" data-sort>Median<span aria-hidden="true"> ↕</span></button></th>
        <th class="num"><button type="button" data-sort>Clinics<span aria-hidden="true"> ↕</span></button></th>
      </tr></thead>
      <tbody>
${bigTable}
      </tbody>
    </table>
    </div>

    <h2 id="method">Method</h2>
    <p>In ${WINDOW} we read the websites of veterinary clinics in ${allPhrase} and recorded the prices they post for seven services: an exam, dog spay, dog neuter, cat spay, cat neuter, dental cleaning and a rabies vaccine. Only prices stated on a clinic's own site or a price list it links to count; review sites, directories, news articles and search snippets do not, and we did not call or fill in forms. Where a clinic posts a range we use its midpoint, and where it posts a starting price we use that. Dog spay and neuter prices are for a ${weightPhrase} dog where the clinic prices by weight; the one-year rabies shot is used where both are posted. We leave out services a clinic says are paused or discontinued and any price we could not read plainly. Each clinic gives one value per service. Private practices and chains are grouped as full-service; nonprofit, shelter and mobile clinics as low-cost. A figure is published only when at least ${MIN} clinics posted that service in that state and group. A state has a map figure when at least ${MIN} full-service clinics posted an exam fee.</p>

    <h2>Limits</h2>
    <ul>
      <li>Clinics that post prices may not charge what other clinics charge.</li>
      <li>Samples are small: a state figure can rest on as few as ${MIN} clinics.</li>
      <li>${ESTD.length ? `Some chain prices are the chain's own estimates, dated ${listJoin(ESTD)}.` : "Some chain prices may be the chain's own estimates."}${chainMet.length ? ` For ${chainMet.length} of the map figures, every exam price came from chain clinics (${listJoin(byName(chainMet).map(stateLabel))}); those figures, and every other figure from chain clinics only, carry an asterisk and a note in the CSV.` : ""}</li>
      <li>These are posted prices, not quotes. What a price includes differs between clinics, and your clinic may charge more or less.</li>
    </ul>

    <h2>Download the data</h2>
    <p><a href="${CSV_PATH}" download>observed-clinic-prices.csv</a> has one row per state, service and clinic group, with the median, the middle half, the lowest and highest price, the number of clinics and a note on each figure. Clinic names are withheld. It is part of our <a href="/data/">open data</a>, free to reuse under CC BY 4.0.</p>

    <div style="border:1px solid var(--border, #E5E7EB); border-left:4px solid #0F766E; border-radius:8px; padding:16px 20px; margin:28px 0; background:rgba(15,118,110,0.04);">
      <strong>How to cite</strong>
      <p style="margin:8px 0 0; font-size:14px; font-style:italic;">PetPlanWise, &ldquo;Vet Price Report ${YEAR}&rdquo; (prices collected ${WINDOW}) — petplanwise.com/vet-price-report/</p>
    </div>

    <h2>For journalists</h2>
    <p>You may quote and chart these figures with a credit to PetPlanWise and a link to this page. For a state not shown, a breakdown, or a question about the method, write to <a href="mailto:${CONTACT}">${CONTACT}</a>. Our modeled state estimates are on <a href="/guides/vet-costs-by-state/">vet costs by state</a>.</p>
  </div></section>

  <section><div class="container" style="padding: 12px 0 8px;">
    <div class="reviewer-block">
        <span class="avatar" aria-hidden="true">PC</span>
        <div>
          <div class="who">Fact-checked by PetPlanWise Editorial</div><div class="who-meta" style="font-size:12px;color:var(--muted, #6B7280);font-weight:400;margin-top:2px;">Prices come from clinic websites, collected by the method above, and are published in our <a href="/data/">open cost tables</a>. <a href="/editorial-standards/">How we check them</a>. No individual veterinarian endorsement.</div>
          <div class="meta">Prices collected ${WINDOW} · <a href="/changelog/">what changed</a></div>
        </div>
      </div>
  </div></section>
</main>
<div id="site-footer"></div>
<script>
(function () {
  var table = document.getElementById('price-table');
  if (!table) return;
  var tbody = table.tBodies[0];
  var ths = table.tHead.rows[0].cells;
  var dirs = { 0: 1 }; // rows ship sorted by state name, ascending
  Array.prototype.forEach.call(ths, function (th, idx) {
    th.querySelector('button').addEventListener('click', function () {
      var dir = dirs[idx] = -(dirs[idx] || -1);
      var rows = Array.prototype.slice.call(tbody.rows);
      rows.sort(function (a, b) {
        var av = a.cells[idx].getAttribute('data-v'), bv = b.cells[idx].getAttribute('data-v');
        var an = parseFloat(av), bn = parseFloat(bv);
        if (!isNaN(an) && !isNaN(bn)) return (an - bn) * dir;
        return av.localeCompare(bv) * dir;
      });
      rows.forEach(function (r) { tbody.appendChild(r); });
      Array.prototype.forEach.call(ths, function (h) { h.removeAttribute('aria-sort'); });
      th.setAttribute('aria-sort', dir > 0 ? 'ascending' : 'descending');
    });
  });
})();
</script>
</body>
</html>
`;

/* ---------- checks ---------- */
// every number in the visible page text equals a CSV cell or a value computed above
const text = html.slice(html.indexOf("<main>"), html.indexOf("</main>"))
  .replace(/<(script|style)[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ")
  .replace(/&[a-z]+;/g, " ").replace(/CC BY 4\.0/g, " ");
const nums = text.match(/\d[\d,]*(?:\.\d+)?/g) || [];
const bad = [...new Set(nums.map(n => n.replace(/,/g, "")).filter(n => !ALLOWED.has(n)))];
assert(!bad.length, `numbers on the page that are not CSV cells or computed values: ${bad.join(", ")}`);
assert(nums.length > 400, "number check found too few numbers; is the text extraction broken?");
{ // self-test: a typed figure must fail the check
  const t = "costs $987654 here".match(/\d[\d,]*(?:\.\d+)?/g).filter(n => !ALLOWED.has(n.replace(/,/g, "")));
  assert.deepStrictEqual(t, ["987654"]);
}
// RP4: no clinic id, URL host or city from the private raw files (skipped where they are absent)
const RAW = path.join(ROOT, "_research/observed-prices");
let privacy = "skipped (no raw files)";
if (fs.existsSync(RAW)) {
  const raw = fs.readdirSync(RAW).filter(f => /^[A-Z]{2}\.csv$/.test(f)).flatMap(f => parse(fs.readFileSync(path.join(RAW, f), "utf8")));
  if (raw.length) {
    const guard = identityGuard(raw);
    guard(html, "vet-price-report/index.html");
    const names = Object.values(NAME).map(lower);
    // case-sensitive, as the raw files write the city: "Mobile" (AL) is a city, "mobile clinics" a clinic type
    const cities = [...new Set(raw.map(r => r.city.replace(/\(.*\)/, "").trim()))].filter(c => c.length > 3 && !names.some(n => n.includes(lower(c))));
    for (const c of cities) assert(!new RegExp("\\b" + c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b").test(text), `RP4: city "${c}" found on the page`);
    privacy = `ok (${guard.count} id/host patterns, ${cities.length} cities)`;
  }
}

const onDisk = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8").replace(/\r\n/g, "\n") : "";
if (CHECK) {
  if (onDisk === html) { console.log(`check: vet-price-report/index.html matches the generator | numbers ok (${nums.length}) | privacy ${privacy}`); process.exit(0); }
  const a = onDisk.split("\n"), b = html.split("\n"); let i = 0; while (i < a.length && a[i] === b[i]) i++;
  console.error(`check: differs from the generator at line ${i + 1}\n  disk: ${(a[i] || "").slice(0, 200)}\n  gen:  ${(b[i] || "").slice(0, 200)}`);
  process.exit(1);
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, html);
console.log(`wrote vet-price-report/index.html | ${MET.length} of ${N} met the minimum | ${stateRows.length} table rows | numbers ok (${nums.length}) | privacy ${privacy}`);
console.log("findings:\n" + findings.map(f => "  - " + f.replace(/<[^>]+>/g, "")).join("\n"));
