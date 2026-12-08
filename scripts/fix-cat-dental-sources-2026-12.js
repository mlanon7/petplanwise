#!/usr/bin/env node
/* One-shot for DS3 (docs/GROWTH-PLAN-2026-12.md): source the cat dental pages and the
   procedures.csv rows that cited nothing or a bare home page.
   - procedures.csv: source_url / source_note for dental_extraction_cat, radioiodine,
     histopathology, abscess_cat, acl_cat. No cost value changes.
   - Cat dental cleaning + extraction guides: drop unsourced dollar figures, use the
     CareCredit figures and the dental_extraction_cat row; rebuild their cost charts.
   - Pages that repeated the removed figures: cat-surgery-cost, guides hub, vet-costs hub,
     editorial-standards (radioiodine is no longer unsourced).
   Each replacement must match exactly once (or already be applied). --dry writes nothing.
   Usage: node scripts/fix-cat-dental-sources-2026-12.js [--dry] */
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), DRY = process.argv.includes("--dry");
const files = new Map(), errs = [];
const get = f => files.has(f) ? files.get(f) : fs.readFileSync(path.join(ROOT, f), "utf8");
function sub(f, o, n) {
  let s = get(f);
  const c = s.split(o).length - 1;
  if (c === 1) s = s.replace(o, () => n);
  else if (!(c === 0 && s.includes(n))) errs.push(`${f}: expected 1 match, got ${c}: ${o.slice(0, 80)}`);
  files.set(f, s);
}

/* ---------- 1. procedures.csv: sources only (notes avoid commas and quotes) ---------- */
const CSV = "assets/data/csv/procedures.csv";
const CC_COSTS = "https://www.carecredit.com/vetmed/costs/";
const ROWS = {
  dental_extraction_cat: [CC_COSTS,
    "our sum of CareCredit figures rounded to $5: typical 495 = cat cleaning average $395 + cat tooth extraction average $99 (source_url); low 400 and high 780 = $99 added to the cat cleaning range $300-$682 in CareCredit's teeth-cleaning article (https://www.carecredit.com/well-u/pet-care/cat-and-dog-teeth-cleaning-cost-and-financing/). CareCredit gives no extraction range."],
  radioiodine: ["https://vetmed.illinois.edu/hospital/referral-services/guidelines-i-131-therapy",
    "low 2300 and typical 2600 = University of Illinois vet teaching hospital I-131 therapy approximately $2300 to $2900 (owner handout dated 2026-06; typical is the midpoint); high 3500 = Iowa State Lloyd Veterinary Medical Center complete I-131 workup and therapy $3000 to $3500 (https://vetmed.iastate.edu/vmc/?p=4624)"],
  histopathology: ["https://vdl.umn.edu/tests-fees/histopathologysurgicalssurgical-biopsy",
    "lab fees for 1 to 3 tissue sources: University of Minnesota VDL $155 for one source plus $80 each added source ($155/$235/$315); Iowa State VDL $100 to $165 per biopsy plus $30 each added (https://vetmed.iastate.edu/vpath/services/diagnostic-services/clinical-pathology-diagnostic-and-research-services/testing-and-fees/fee-schedule/ effective 2024-07-01). 150/225/300 sits inside these published lab fees; clinic handling fees are not included"],
  abscess_cat: [CC_COSTS,
    "low 300 = CareCredit cat wound treatment (abscess) at an emergency vet average $296 (source_url). typical 600 and high 2000 are our estimate for abscesses that need sedation or surgical drainage; no primary source we checked publishes a range. The Cornell Feline Health Center skin disease page (https://www.vet.cornell.edu/departments-centers-and-institutes/cornell-feline-health-center/health-information/feline-health-topics/feline-skin-diseases) describes drainage and antibiotics but gives no cost"],
  acl_cat: [CC_COSTS,
    "our estimate: no primary source we checked publishes a price for extracapsular CCL repair in cats (Merck Veterinary Manual gives none). The range sits below CareCredit's cat CCL TPLO average of $3453 (source_url) because extracapsular repair is the less involved technique"],
};
{
  const lines = get(CSV).split("\n"), head = lines[0].split(",");
  const iUrl = head.indexOf("source_url"), iNote = head.indexOf("source_note");
  if (iUrl < 0 || iNote !== head.length - 1) errs.push("procedures.csv: unexpected header");
  for (const [key, [url, note]] of Object.entries(ROWS)) {
    const i = lines.findIndex(l => l.startsWith(key + ","));
    if (i < 0) { errs.push(`procedures.csv: no row ${key}`); continue; }
    if (/[,"]/.test(note)) errs.push(`note for ${key} has a comma or quote`);
    // parse: only the name column may be quoted
    const m = lines[i].match(/^([^,]*),("(?:[^"]|"")*"|[^,]*),(.*)$/);
    const rest = m[3].split(",");               // low..source_note (8 fields, note has no comma after this fix)
    const cells = [m[1], m[2], ...rest.slice(0, 8), rest.slice(8).join(",")];
    if (cells.length !== head.length) { errs.push(`${key}: ${cells.length} cells`); continue; }
    cells[iUrl] = url; cells[iNote] = note; cells[head.indexOf("last_reviewed")] = "2026-12";
    lines[i] = cells.join(",");
  }
  files.set(CSV, lines.join("\n"));
}

/* ---------- 2. cat dental extraction guide ---------- */
const EX = "guides/cat-dental-extraction-cost/index.html";
const EX_META_OLD = "Cat tooth extraction costs $150–$1,500 depending on tooth type and complexity. CareCredit lists a single extraction at $99 on average, on top of a $395 cleaning; full-mouth extractions cost more.";
const EX_META_NEW = "A cat dental cleaning with one tooth extraction costs about $400–$780, $495 typical. CareCredit lists a single cat extraction at $99 on average, on top of a $395 cleaning; more teeth cost more.";
sub(EX, `name="description" content="${EX_META_OLD}"`, `name="description" content="${EX_META_NEW}"`);
sub(EX, `property="og:description" content="${EX_META_OLD}"`, `property="og:description" content="${EX_META_NEW}"`);
sub(EX, "<strong>Quick answer:</strong> Cat tooth extraction costs $150–$1,500 depending on tooth type and complexity. On its own,",
  "<strong>Quick answer:</strong> A cat dental cleaning with one tooth extraction costs about $400–$780. On its own,");
sub(EX, "the figure the calculator below uses. Full-mouth extractions for stomatitis can reach $1,500–$3,500.</p>",
  "the figure the calculator below uses. Each extra tooth adds surgery and anesthesia time. We have not found a published national price for several or full-mouth extractions, so ask your vet for a written estimate.</p>");
sub(EX, "<tr><td>Simple tooth extraction (incisor)</td><td class='num'>$150</td><td class='num'>$250</td><td class='num'>$400</td></tr><tr><td>Moderate extraction (premolar)</td><td class='num'>$200</td><td class='num'>$350</td><td class='num'>$600</td></tr><tr><td>Complex extraction (molar or retained root)</td><td class='num'>$300</td><td class='num'>$500</td><td class='num'>$800</td></tr><tr><td>Root resorption treatment (per tooth)</td><td class='num'>$100</td><td class='num'>$200</td><td class='num'>$400</td></tr><tr><td>Anesthesia & monitoring</td><td class='num'>$150</td><td class='num'>$300</td><td class='num'>$500</td></tr><tr><td>Pre-operative bloodwork</td><td class='num'>$80</td><td class='num'>$150</td><td class='num'>$250</td></tr>",
  "<tr><td>Dental cleaning under anesthesia (cat)</td><td class='num'>$300</td><td class='num'>$395</td><td class='num'>$682</td></tr><tr><td>Cleaning with one tooth extraction (cat)</td><td class='num'>$400</td><td class='num'>$495</td><td class='num'>$780</td></tr>");
const EX_NOTE = `<p class="muted" style="font-size:14px;margin-top:12px;">The cleaning range ($300–$682) is from CareCredit's cat teeth-cleaning cost article; the $395 cleaning and $99 extraction averages are from CareCredit's veterinary cost list. The one-extraction row adds $99 to each cleaning figure, rounded to the nearest $5. CareCredit's article gives a slightly lower cat cleaning average, $375.</p>`;
sub(EX, "<!-- /cost-chart -->\r\n\r\n    <h2>What drives the price</h2>", `<!-- /cost-chart -->\r\n    ${EX_NOTE}\r\n\r\n    <h2>What drives the price</h2>`);
sub(EX, "<li>Underlying disease: feline stomatitis or resorptive disease may require full-mouth extraction ($1,500–$3,500).</li>",
  "<li>Underlying disease: feline stomatitis or resorptive disease may require full-mouth extraction.</li>");
sub(EX, "Early lesions can be treated with extraction of the affected tooth ($150–$400). Severe cases affecting multiple teeth may warrant full-mouth extraction ($1,500–$3,500), which often provides",
  "Early lesions can be treated by extracting the affected tooth. Severe cases affecting multiple teeth may warrant full-mouth extraction, which often provides");
sub(EX, "<ul><li><strong>Single tooth extraction:</strong> $150–$600 depending on complexity.</li><li><strong>Multiple extractions (3–8 teeth):</strong> $600–$1,500; one anesthesia session reduces total cost vs. multiple sessions.</li><li><strong>Full-mouth extraction (full-mouth clearance for stomatitis/resorption):</strong> $1,500–$3,500; often provides long-term relief and eliminates chronic inflammation.</li></ul>",
  "<ul><li><strong>Single tooth extraction:</strong> $99 on average for the extraction itself (CareCredit), billed with the cleaning and anesthesia it is done under; about $400–$780 together.</li><li><strong>Multiple extractions:</strong> each tooth adds surgery and anesthesia time; one anesthesia session costs less than several. We have not found a published national range.</li><li><strong>Full-mouth extraction (for stomatitis or widespread resorption):</strong> often provides long-term relief. We have not found a published national range; ask for a written estimate.</li></ul>");
sub(EX, "<li>Annual dental checkups ($50–$150) can catch", "<li>Annual dental checkups can catch");
sub(EX, "full-mouth X-rays ($150–$300) show", "full-mouth X-rays show");
sub(EX, "<li><a href='https://www.carecredit.com/vetmed/costs/'>CareCredit — veterinary procedure costs</a> (cat tooth extraction and cat dental cleaning national averages; checked 2026-12)</li><li><a href='https://www.merckvetmanual.com/'>https://www.merckvetmanual.com/</a></li><li><a href='https://www.aaha.org/'>https://www.aaha.org/</a></li><li><a href='https://www.vcahospitals.com/'>https://www.vcahospitals.com/</a></li><li><a href='https://www.vin.com/'>https://www.vin.com/</a></li>",
  "<li><a href='https://www.carecredit.com/vetmed/costs/'>CareCredit — veterinary procedure costs</a> (cat dental cleaning $395 and cat tooth extraction $99 national averages; checked 2026-12)</li><li><a href='https://www.carecredit.com/well-u/pet-care/cat-and-dog-teeth-cleaning-cost-and-financing/'>CareCredit — cat and dog teeth cleaning cost</a> (cat cleaning range $300–$682, $375 average; checked 2026-12)</li>");

/* ---------- 3. cat dental cleaning guide ---------- */
const CL = "guides/cat-dental-cleaning-cost/index.html";
sub(CL, `name="description" content="Cat dental cleaning costs $250–$900 in the U.S.`, `name="description" content="Cat dental cleaning costs $300–$682 in the U.S.`);
sub(CL, `property="og:description" content="Cat dental cleaning costs $250–$900 in the U.S.`, `property="og:description" content="Cat dental cleaning costs $300–$682 in the U.S.`);
const FAQ_OLD = "$250–$900 for a standard cleaning. Extractions for tooth resorption (common in cats) add $150–$1,500 depending on number and complexity.";
const FAQ_NEW = "$300–$682 for a standard cleaning, $375 on average (CareCredit). Extractions for tooth resorption (common in cats) add to the bill; CareCredit's average for one cat tooth extraction is $99.";
sub(CL, `"text":"${FAQ_OLD}"`, `"text":"${FAQ_NEW}"`);
sub(CL, `<p>${FAQ_OLD}</p>`, `<p>${FAQ_NEW}</p>`);
sub(CL, "A standard cat dental cleaning runs <strong>$250–$900</strong>. Most owners pay $400–$700. Extractions for tooth resorption (very common in cats) add $150–$1,500 depending on complexity.</p>",
  "A standard cat dental cleaning runs <strong>$300–$682</strong>, with a national average of $375 (CareCredit). Extractions for tooth resorption (very common in cats) add to the bill: CareCredit's average for one cat tooth extraction is $99, and a cleaning with one extraction comes to about $400–$780.</p>");
sub(CL, `        <tr><td>Standard cleaning (anesthesia + scaling)</td><td class="num">$250</td><td class="num">$500</td><td class="num">$900</td></tr>\r
        <tr><td>Dental X-rays (highly recommended in cats)</td><td class="num">$100</td><td class="num">$200</td><td class="num">$400</td></tr>\r
        <tr><td>Pre-anesthetic bloodwork</td><td class="num">$80</td><td class="num">$150</td><td class="num">$250</td></tr>\r
        <tr><td>Extractions (resorption is common)</td><td class="num">$150</td><td class="num">$400</td><td class="num">$1,500</td></tr>\r
        <tr><td>IV fluids + monitoring</td><td class="num">$50</td><td class="num">$120</td><td class="num">$300</td></tr>\r
`, `        <tr><td>Standard cleaning (anesthesia + scaling)</td><td class="num">$300</td><td class="num">$375</td><td class="num">$682</td></tr>\r
        <tr><td>Cleaning with one tooth extraction</td><td class="num">$400</td><td class="num">$495</td><td class="num">$780</td></tr>\r
`);
const CL_NOTE = `<p class="muted" style="font-size:14px;max-width:var(--readw);margin-top:12px;">Cleaning: CareCredit's cat teeth-cleaning cost article (range and $375 average). Cleaning with one extraction: CareCredit's cost-list averages for a cat cleaning ($395) and one extraction ($99), with $99 added to the cleaning range and rounded to the nearest $5. Dental X-rays and pre-anesthetic bloodwork may be billed separately; ask whether your estimate includes them.</p>`;
sub(CL, "<!-- /cost-chart -->\r\n<!-- calc-cta -->", `<!-- /cost-chart -->\r\n    ${CL_NOTE}\r\n<!-- calc-cta -->`);
sub(CL, "require full-mouth extractions ($1,500–$3,500).</li>", "require full-mouth extractions.</li>");
sub(CL, "annual exams + dental check-ups can prevent $1,500+ procedures.</li>", "annual exams + dental check-ups can find resorption before several teeth need extraction.</li>");
sub(CL, "<ul><li>AVDC, AAFP, AAHA dental guidelines</li>",
  `<ul><li><a href="https://www.carecredit.com/well-u/pet-care/cat-and-dog-teeth-cleaning-cost-and-financing/">CareCredit — cat and dog teeth cleaning cost</a> (cat range $300–$682, $375 average; checked 2026-12)</li><li><a href="https://www.carecredit.com/vetmed/costs/">CareCredit — veterinary procedure costs</a> (cat cleaning $395 and tooth extraction $99 averages; checked 2026-12)</li><li>AVDC, AAFP, AAHA dental guidelines</li>`);

/* ---------- 4. pages that repeated the removed figures ---------- */
const CS = "guides/cat-surgery-cost/index.html";
sub(CS, `<tr><td><a href="/guides/cat-dental-extraction-cost/">Tooth extraction</a> (per tooth, simple to complex)</td><td class="num">$150</td><td class="num">$250–$500</td><td class="num">$800</td></tr>\r\n        <tr><td><a href="/guides/cat-dental-extraction-cost/">Full-mouth extraction</a> (stomatitis)</td><td class="num">$1,500</td><td class="num">—</td><td class="num">$3,500</td></tr>`,
  `<tr><td><a href="/guides/cat-dental-extraction-cost/">Dental cleaning with one tooth extraction</a></td><td class="num">$400</td><td class="num">$495</td><td class="num">$780</td></tr>`);
sub(CS, "A single extraction is $150–$800; full-mouth extraction is $1,500–$3,500.</li>",
  "One extraction averages $99 on top of the cleaning it is done under, about $495 together; each extra tooth adds to that.</li>");
sub(CS, "Cat dental extraction cost</a> — per tooth and full mouth.</li>", "Cat dental extraction cost</a> — cleaning plus one extraction, and what more teeth add.</li>");
sub("guides/index.html", `<h3>Cat dental extraction</h3><p class="muted">$150–$1,500 by tooth type and complexity.</p>`,
  `<h3>Cat dental extraction</h3><p class="muted">About $400–$780 for a cleaning with one extraction.</p>`);
sub("scripts/complete-guides-hub-2026-12.js", `p: "$150–$1,500 by tooth type and complexity." }`, `p: "About $400–$780 for a cleaning with one extraction." }`);
sub("vet-costs/index.html", `<h3>Cat dental cleaning</h3><p class="muted">$250–$900; tooth resorption common.</p>`,
  `<h3>Cat dental cleaning</h3><p class="muted">$300–$682; tooth resorption common.</p>`);
sub("vet-costs/index.html", `<h3>Cat dental extraction</h3><p class="muted">$150–$1,500. Per-tooth or full-mouth extractions.</p>`,
  `<h3>Cat dental extraction</h3><p class="muted">About $400–$780 for a cleaning with one extraction.</p>`);
sub("editorial-standards/index.html", "; the one row with no source, radioiodine therapy for cats, is our own estimate.",
  "; where no single source states a row's whole range, its <code>source_note</code> says which figures are our estimate and what they are based on.");

/* dateModified on the two dental guides and cat-surgery */
for (const f of [EX, CL, CS]) {
  const s = get(f), t = s.replace(/("dateModified":")[\d-]+"/, '$12026-12-07"');
  if (t === s && !s.includes('"dateModified":"2026-12-07"')) errs.push(`${f}: no dateModified`);
  files.set(f, t);
}

/* ---------- 5. write, rebuild the two charts ---------- */
if (errs.length) { console.error("ABORT, nothing written\n" + errs.join("\n")); process.exit(1); }
const changed = [...files].filter(([f, s]) => s !== fs.readFileSync(path.join(ROOT, f), "utf8")).map(([f]) => f);
console.log(`${DRY ? "would write" : "writing"} ${changed.length} file(s):\n  ` + changed.join("\n  "));
if (DRY) process.exit(0);
for (const f of changed) fs.writeFileSync(path.join(ROOT, f), files.get(f));
const SLUGS = ["cat-dental-extraction-cost", "cat-dental-cleaning-cost"];
// keep each chart block in the line ending it had (the extraction page mixes LF and CRLF)
const EOL = Object.fromEntries(SLUGS.map(g => [g, /<!-- cost-chart -->\r\n/.test(fs.readFileSync(path.join(ROOT, "guides", g, "index.html"), "utf8")) ? "\r\n" : "\n"]));
execFileSync(process.execPath, [path.join(__dirname, "add-cost-charts.js"), ...SLUGS], { cwd: ROOT, stdio: "inherit" });
// same polish as fix-audit-review-2026-12.js, applied to the regenerated chart block; keep CRLF
const SPACE = { 3: 4, 5: 4, 6: 8, 7: 8, 9: 8, 10: 12, 11: 12, 13: 12, 14: 16, 15: 16, 17: 16, 18: 20, 19: 20, 21: 20, 22: 24, 26: 24, 30: 32, 38: 40, 42: 40, 46: 48, 50: 48, 54: 56, 58: 56 };
const RADIUS = { 3: 4, 5: 4, 6: 8, 7: 8, 9: 8, 10: 8, 14: 12, 18: 16, 20: 16 };
const mapPx = (v, t) => v.replace(/(-?)(\d+(?:\.\d+)?)px/g, (m, sg, n) => t[n] ? sg + t[n] + "px" : m);
const polish = c => c.replace(/font-weight:\s*(700|800|900)/g, "font-weight: 600")
  .replace(/((?:padding|margin|gap)(?:-(?:top|right|bottom|left))?\s*:\s*)([^;}"]+)/g, (m, p, v) => p + mapPx(v, SPACE))
  .replace(/(border-radius\s*:\s*)([^;}"]+)/g, (m, p, v) => p + mapPx(v, RADIUS));
for (const g of SLUGS) {
  const f = path.join(ROOT, "guides", g, "index.html");
  fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace(/\r?\n<!-- cost-chart -->[\s\S]*?<!-- \/cost-chart -->/, c => polish(c).replace(/\r?\n/g, EOL[g])));
}
console.log("charts rebuilt: " + SLUGS.join(", "));
