#!/usr/bin/env node
/* Writes the price sources at the top of every guide's Sources list, from the
   CSV rows the guide's figures come from (plan item TR2).

   Rows per guide:
     - the price widget: data-preset keys (vet-bill), data-scenario or the
       default scenario (emergency), the species tables the dog/cat/general
       widget reads by default, the default premium row (insurance);
     - TEXT_ROWS below: rows whose figures the page quotes in its own text or
       tables (checked by hand against the page; only rows whose figures and
       subject both appear).
   One <li> per distinct source_url, "checked <Mon YYYY>" from last_reviewed
   (the oldest when rows share a URL). Rows with no source_url, and rows whose
   source_note says the figure is our estimate, get a "PetPlanWise estimate"
   line instead of (or beside) the link. A guide with no rows says so.

   The block lives between <!-- price-sources --> markers. First run on a page
   (no markers yet) also tidies the list: links equal to a block URL are
   removed, bare home-page links are dropped, and clinical-guidance links move
   under a "Clinical background" sub-label. Pages owned by a generator
   (GENERATOR_OWNED) only get the block; their generator passes its output
   through syncPage(), so a re-run writes the same page. Guides with no Sources
   section get one.

   Usage: node scripts/sync-guide-sources.js           write
          node scripts/sync-guide-sources.js --dry     print planned changes, write nothing
          node scripts/sync-guide-sources.js --check   write nothing; exit 1 on drift */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const ROOT = path.resolve(__dirname, "..");
const GUIDES = path.join(ROOT, "guides");

function parse(text) {
  const rows = [];
  let row = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(f); rows.push(row); row = []; f = ""; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const head = rows.shift();
  return rows.filter(r => r.some(x => x !== "")).map(r => Object.fromEntries(head.map((k, i) => [k, r[i] || ""])));
}

// ---- rows, keyed "<prefix>:<id>" ----
const ROWS = {};
const LABEL = { food: "food", treats: "treats", litter: "litter", routine_vet: "routine vet care", vaccines: "vaccines",
  preventatives: "parasite preventatives", grooming: "grooming", training: "training", boarding: "boarding",
  insurance: "insurance", supplies: "supplies", license: "license", dental: "dental care", adoption: "adoption fee",
  spay_neuter: "spay or neuter", starter_kit: "starter supplies", crate_bed: "crate and bed", initial_vet: "first vet visits",
  microchip: "microchip" };
function load(file, prefix, id, label) {
  for (const r of parse(fs.readFileSync(path.join(ROOT, "assets/data/csv", file), "utf8"))) {
    const k = prefix + ":" + id(r);
    assert(!ROWS[k], "duplicate row " + k);
    ROWS[k] = { id: k, url: r.source_url.trim(), reviewed: r.last_reviewed, note: r.source_note || "", label: label(r) };
  }
}
load("procedures.csv", "p", r => r.key, r => r.name);
load("base-costs.csv", "b", r => r.species + "/" + r.category, r => r.species + " " + (LABEL[r.category] || r.category) + " (yearly)");
load("first-year-one-time.csv", "f", r => r.species + "/" + r.category, r => r.species + " " + (LABEL[r.category] || r.category) + " (first year)");
load("emergency-fund.csv", "e", r => r.species, r => r.species + " emergency fund");
load("insurance-monthly-premium.csv", "i", r => r.species + "/" + r.stage, r => r.species + " " + r.stage + " insurance premium");
load("life-expectancy.csv", "l", r => r.species + "/" + r.group, r => r.species + " life expectancy");
const EMERGENCY_KEYS = parse(fs.readFileSync(path.join(ROOT, "assets/data/csv/emergency-keys.csv"), "utf8")).map(r => r.key).filter(k => ROWS["p:" + k]);

// Rows quoted in a guide's own text or tables, beyond what its widget reads.
const TEXT_ROWS = {
  "affordable-vet-near-me": ["p:emergency_exam"],
  "average-cost-of-owning-a-cat": ["b:cat/insurance", "p:urinary_blockage", "p:foreign_object", "p:toxin_ingestion", "p:broken_bone", "p:radioiodine"],
  "average-cost-of-owning-a-dog": ["b:dog/insurance", "p:emergency_exam", "p:toxin_ingestion", "p:foreign_object", "p:bloat_gdv", "p:acl_surgery", "p:hbc", "p:parvo"],
  "cat-broken-leg-cost": ["p:exam_only", "p:emergency_exam", "p:xray_region_cat", "p:pain_relief", "p:anesthesia"],
  "cat-cancer-treatment-cost": ["p:tumor_removal_cat"],
  "cat-dental-cleaning-cost": ["p:dental_extraction_cat"],
  "cat-hip-surgery-cost": ["p:broken_bone", "p:emergency_exam", "p:fho_surgery", "p:hip_replacement_dog", "p:anesthesia"],
  "cat-hyperthyroidism-cost": ["p:radioiodine"],
  "cat-sedation-cost": ["p:anesthesia"],
  "cat-surgery-cost": ["p:spay_private_cat", "p:dental_extraction_cat", "p:tumor_removal_cat", "p:acl_cat", "p:broken_bone", "p:foreign_object", "p:urinary_blockage", "p:emergency_exam", "p:chemo_cat", "p:anesthesia"],
  "cat-tumor-removal-cost": ["p:emergency_exam", "p:ultrasound_abdominal", "p:cancer_diagnosis", "p:anesthesia"],
  "small-vs-large-dog-lifetime-cost": ["p:anesthesia"],
  "cat-urinary-blockage-cost": ["p:emergency_exam", "p:urinary_blockage"],
  "cat-vaccine-cost": ["b:cat/vaccines"],
  "cat-vet-visit-cost": ["p:emergency_exam", "p:xray_region_cat", "p:urinalysis", "p:wound_repair", "p:toxin_ingestion", "p:urinary_blockage", "b:cat/routine_vet", "b:cat/vaccines", "b:cat/preventatives", "f:cat/initial_vet", "i:cat/adult"],
  "dog-broken-leg-cost": ["p:exam_only", "p:emergency_exam", "p:xray_region_dog", "p:hbc", "p:acl_surgery", "p:fho_surgery", "p:hip_replacement_dog"],
  "dog-c-section-cost": ["p:c_section_emergency"],
  "dog-dental-cleaning-cost": ["p:dental_cleaning"],
  "dog-hip-dysplasia-surgery-cost": ["p:hip_replacement_dog"],
  "dog-sedation-anesthesia-cost": ["p:anesthesia"],
  "dog-supplements": ["p:dental_cleaning", "p:fho_surgery", "p:acl_surgery"],
  "dog-surgery-cost": ["p:neuter_private_dog", "p:tumor_removal_dog", "p:c_section_planned", "p:c_section_emergency", "p:fho_surgery", "p:hip_replacement_dog", "p:acl_surgery", "p:ivdd_surgery", "p:anesthesia"],
  "dog-uti-cost": ["p:ultrasound"],
  "dog-vaccine-cost": ["b:dog/vaccines"],
  "dog-vet-visit-cost": ["p:emergency_exam", "p:urinalysis", "p:wound_repair", "p:parvo", "p:bloat_gdv", "b:dog/routine_vet", "b:dog/vaccines", "b:dog/preventatives", "f:dog/initial_vet"],
  "dog-vs-cat-lifetime-cost": ["p:kidney_cat_year", "i:dog/adult", "i:cat/adult"],
  "emergency-vet-visit-cost": ["p:wound_repair", "p:toxin_ingestion", "p:foreign_object", "p:urinary_blockage", "p:broken_bone", "p:bloat_gdv", "p:parvo", "p:hbc"],
  "is-pet-insurance-worth-it": ["i:dog/puppy", "i:dog/adult", "i:dog/senior", "i:cat/kitten", "i:cat/adult", "i:cat/senior", "p:urinary_blockage", "p:bloat_gdv", "p:acl_surgery"],
  "parvo-treatment-cost": ["b:dog/vaccines", "p:parvo"],
  "pet-er-vs-wait-decision-guide": ["p:emergency_exam", "p:urinary_blockage"],
  "pet-mri-ct-cost": ["p:ct_scan"],
  "pet-surgery-cost": ["p:neuter_private_dog", "p:spay_private_cat", "p:foreign_object", "p:acl_surgery", "p:tumor_removal_cat", "p:tumor_removal_dog", "p:hip_replacement_dog", "p:urinary_blockage"],
  "puppy-first-year-cost": ["b:dog/vaccines"],
  // gen-vet-costs-by-state.js reads these; the state multipliers' BEA/BLS sources are in its own list
  "vet-costs-by-state": ["p:physical_exam", "p:emergency_exam", "p:dental_cleaning", "b:dog/routine_vet", "b:dog/vaccines", "b:cat/routine_vet", "b:cat/vaccines"],
  "vet-visit-cost-without-insurance": ["p:foreign_object", "p:acl_surgery", "p:urinary_blockage"],
  "why-are-vet-bills-so-expensive-in-2026": ["e:dog", "e:cat"]
};
// Rows whose source_note says part of the range is our own estimate: the basis, shortened.
const ESTIMATE_BASIS = {
  "p:acl_cat": "cat extracapsular ACL repair. No published price found; set below CareCredit's cat TPLO average because it is the less involved technique",
  "p:abscess_cat": "typical and high cost of a cat abscess that needs sedation or surgical drainage. The low end is CareCredit's emergency wound-treatment average",
  "p:kidney_cat_year": `yearly cost of cat kidney disease care. $600 and $3,500 are the <a href="/guides/cat-kidney-disease-cost/">cat kidney disease guide</a>'s early-stable and advanced yearly totals and $2,050 is their midpoint; the AAHA/AAFP guidelines set the monitoring schedule but publish no prices`,
  "p:urinary_blockage": "low, typical and high of cat urinary blockage treatment, from catheter-only unblocking to PU surgery. Embrace's published range for PU surgery cases is $1,500 to $5,000 or more, and $1,000 to $3,000 per catheterization episode",
  "p:anesthesia": "low and high ends of general anesthesia (anesthesia portion). Lemonade publishes only the $284 typical line",
  // growth plan phase 3 (DS1, DS2)
  "p:c_section_emergency": "emergency dog C-section. No source we checked prices it; the range sits above CareCredit's planned C-section average of $1,229",
  "b:dog/preventatives": "low and high of dog flea, tick and heartworm prevention: CareCredit's per-product ranges ($29 to $66 and $18 to $42) read as monthly. The typical is CareCredit's monthly averages ($36 plus $23) times 12",
  "b:cat/preventatives": "low and high of cat flea and tick prevention: CareCredit's $20 to $80 range read as monthly. The typical is CareCredit's $29 monthly average times 12",
  "b:dog/grooming": "yearly dog grooming. No published annual figure; six bath-and-nail-trim visits at the PetSmart prices CareCredit lists come to about $252",
  "b:dog/training": "yearly dog training. The typical is one group program and the high six private sessions, at PetPlace's published prices",
  "b:dog/boarding": "yearly dog boarding. The typical is five nights at CareCredit's $47 mid-range nightly rate; the high is about five nights at the top of its range",
  "b:dog/supplies": "yearly dog supplies after the first year. No published total; built from APPA toy spending and CareCredit's monthly waste-bag and toy prices",
  "b:dog/license": "dog license fees, which are set locally. The range spans county fees for altered and unaltered dogs (for example $16 and $28 in Thurston County, WA)",
  "b:cat/litter": "the typical yearly cost of cat litter, inside CareCredit's $15 to $75 a month",
  "b:cat/dental": "the typical yearly cost of cat dental care, since a cleaning is not needed every year. The range is CareCredit's $59 to $719",
  "b:cat/supplies": "yearly cat supplies after the first year. No published total; built from APPA toy spending",
  "b:cat/grooming": "the typical yearly cost of cat grooming (most cats are groomed at home), inside CareCredit's $0 to $50 a month",
  "i:dog/puppy": "puppy insurance premiums: the adult premium (NAPHIA's 2026 average) times 0.87, the puppy-to-adult ratio in Insurify's 2026 quote medians",
  "i:dog/senior": "senior dog insurance premiums: the adult premium times 2.10, the middle of published senior-to-adult quote ratios (Embrace, Spot, Insurify)",
  "i:cat/kitten": "kitten insurance premiums: the adult premium (NAPHIA's 2026 average) times 0.75. Published kitten-to-adult quote ratios run 0.70 to 1.00",
  "i:cat/senior": "senior cat insurance premiums: the adult premium times 1.89. Published senior-to-adult quote ratios run 1.50 to 2.82"
};
// The page itself is written by a generator that emits priceSourcesBlock(); only the block is synced.
const GENERATOR_OWNED = new Set(["vet-costs-by-state", "is-pet-insurance-worth-it", "cant-afford-vet-bill", "dog-supplements"]);

// ---- source names ----
const ORG = {
  "carecredit.com": "CareCredit", "naphia.org": "NAPHIA", "iii.org": "Insurance Information Institute",
  "aspca.org": "ASPCA", "adoptapet.com": "Adopt-a-Pet", "frontiersin.org": "Frontiers in Veterinary Science",
  "embracepetinsurance.com": "Embrace", "wagwalking.com": "Wag", "petmd.com": "PetMD", "petsbest.com": "Pets Best",
  "veterinarypracticenews.com": "Veterinary Practice News", "investors.trupanion.com": "Trupanion",
  "lemonade.com": "Lemonade", "chewy.com": "Chewy", "acvs.org": "American College of Veterinary Surgeons",
  "aaha.org": "AAHA", "insurify.com": "Insurify", "petplace.com": "PetPlace", "thurstoncountywa.gov": "Thurston County, WA", "vet.cornell.edu": "Cornell University College of Veterinary Medicine",
  "vdl.umn.edu": "University of Minnesota Veterinary Diagnostic Laboratory",
  "vetmed.illinois.edu": "University of Illinois Veterinary Teaching Hospital"
};
const TITLE = {
  "https://www.carecredit.com/vetmed/costs/": "published veterinary procedure costs",
  "https://www.iii.org/fact-statistic/facts-statistics-pet-ownership-and-insurance": "pet ownership and insurance statistics (APPA survey data)",
  "https://www.aspca.org/sites/default/files/pet_care_costs.pdf": "pet care costs sheet, 2021 (PDF)",
  "https://naphia.org/wp-content/uploads/2026/06/NAPHIA_SOI2026_Report_HIGHLIGHTS_26-06-24.pdf": "State of the Industry 2026 highlights (PDF)",
  "https://www.frontiersin.org/articles/10.3389/fvets.2023.1082102/full": "2023 study of dog and cat life expectancy",
  "https://investors.trupanion.com/news/Press-Releases/news-details/2025/Cool-Hydrated-and-In-Their-Lane-Dont-Let-Your-Pet-Become-a-Statistic-This-Summer-2025-Dqr4ioykui/default.aspx": "summer 2025 heat claims release",
  "https://www.acvs.org/small-animal/": "small animal conditions",
  "https://www.thurstoncountywa.gov/departments/auditor/licensing-services/license-your-pet": "pet license fees",
  "https://vdl.umn.edu/tests-fees/histopathologysurgicalssurgical-biopsy": "histopathology fees",
  "https://vetmed.illinois.edu/hospital/referral-services/guidelines-i-131-therapy": "I-131 therapy guidelines",
  "https://www.vet.cornell.edu/departments-centers-and-institutes/sprecher-institute-comparative-cancer-research": "Sprecher Institute for Comparative Cancer Research",
  "https://www.aaha.org/aaha-guidelines/2021-aaha-aafp-feline-life-stage-guidelines/": "2021 AAHA/AAFP feline life stage guidelines",
  "https://www.aaha.org/aaha-guidelines/diabetes-management/": "diabetes management guidelines",
  "https://www.carecredit.com/well-u/pet-care/emergency-vet-visit-cost-and-veterinary-financing/": "emergency vet visit cost",
  "https://www.carecredit.com/well-u/pet-care/cat-and-dog-teeth-cleaning-cost-and-financing/": "cat and dog teeth cleaning cost",
  "https://www.carecredit.com/well-u/pet-care/pet-microchipping-cost/": "pet microchipping cost",
  "https://www.carecredit.com/well-u/pet-care/dog-spay-neuter-cost/": "dog spay and neuter cost",
  "https://www.carecredit.com/well-u/pet-care/x-ray-cost-for-dogs/": "X-ray cost for dogs",
  "https://www.carecredit.com/well-u/pet-care/dog-ultrasound-cost/": "dog ultrasound cost",
  "https://www.petsbest.com/blog/urinary-tract-infections-in-dogs": "urinary tract infections in dogs",
  "https://www.veterinarypracticenews.com/pet-toxicity-claims-rise-data-shows/": "pet toxicity claims rise, data shows",
  "https://www.carecredit.com/well-u/pet-care/cat-and-dog-intestinal-blockage-surgery-cost-and-financing/": "cat and dog intestinal blockage surgery cost",
  "https://www.embracepetinsurance.com/waterbowl/article/perineal-urethrostomy-description-and-costs": "perineal urethrostomy, description and costs",
  "https://www.carecredit.com/well-u/pet-care/dog-broken-leg-cost/": "dog broken leg cost",
  "https://www.embracepetinsurance.com/health/gastric-dilatation-volvulus-bloat": "gastric dilatation volvulus (bloat)",
  "https://wagwalking.com/condition/gastric-dilatation-gdv": "bloat (GDV) cost from 282 vet quotes",
  "https://naphia.org/blog/parvovirus-treatment-costs-and-why-early-protection-matters/": "parvovirus treatment costs and why early protection matters",
  "https://www.carecredit.com/well-u/pet-care/dog-acl-surgery-cost/": "dog ACL surgery cost",
  "https://www.petmd.com/dog/conditions/neurological/c_dg_intervertebral_disc_disease": "intervertebral disc disease in dogs",
  "https://www.carecredit.com/well-u/pet-care/dog-mri-cost/": "dog MRI cost",
  "https://www.lemonade.com/pet/explained/intestinal-blockage-dog-surgery-cost/": "intestinal blockage surgery cost for dogs",
  "https://www.carecredit.com/well-u/pet-care/uti-in-dogs": "UTI in dogs",
  "https://www.petmd.com/cat/procedure/cat-tumor-removal-surgery": "cat tumor removal surgery",
  "https://www.petmd.com/dog/procedure/dog-tumor-removal": "dog tumor removal",
  "https://www.carecredit.com/well-u/pet-care/dog-hip-dysplasia-surgery-cost-financing/": "dog hip dysplasia surgery cost",
  "https://www.chewy.com/education/cat/health-and-wellness/hip-dysplasia-in-cats": "hip dysplasia in cats",
  "https://www.carecredit.com/vetmed/article/cherry-eye-surgery-cost-and-cherry-eye-surgery-financing/": "cherry eye surgery cost",
  "https://www.carecredit.com/well-u/pet-care/dog-c-section-cost/": "dog C-section cost",
  "https://www.embracepetinsurance.com/research/does-pet-insurance-cover-parvo": "does pet insurance cover parvo?",
  "https://www.carecredit.com/well-u/pet-care/how-does-heartworm-treatment-work/": "how heartworm treatment works",
  "https://www.carecredit.com/well-u/pet-care/cat-and-dog-chemotherapy-cost-and-financing/": "cat and dog chemotherapy cost",
  "https://www.embracepetinsurance.com/health/feline-hyperthyroidism": "feline hyperthyroidism",
  "https://www.adoptapet.com/blog/adoption/pet-adoption-fees": "pet adoption fees"
};
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
function sourceName(url) {
  const u = new URL(url), host = u.hostname.replace(/^www\./, "");
  const org = ORG[host] || host;
  const slug = u.pathname.split("/").filter(Boolean).pop() || "";
  const title = TITLE[url] || slug.replace(/\.[a-z]+$/, "").replace(/^[a-z]_[a-z]{2}_/, "").replace(/[-_]+/g, " ")
    .replace(/ and (veterinary |cherry eye surgery )?financing$/, "").replace(/ financing$/, "").replace(/\bacl\b/, "ACL").replace(/\buti\b/, "UTI")
    .replace(/\bmri\b/, "MRI").replace(/\bfho\b/, "FHO").replace(/^c section/, "C-section").replace(/ c section/, " C-section").trim();
  return title ? org + ": " + title : org;
}
function checked(d) {
  const m = /^(\d{4})-(\d{2})/.exec(d);
  assert(m, "bad last_reviewed " + d);
  return MONTHS[+m[2] - 1] + " " + m[1];
}

// ---- which rows a guide uses ----
function widgetRows(html) {
  const out = [];
  for (const m of html.matchAll(/<[a-z]+\b[^>]*\bdata-calculator="([a-z-]+)"[^>]*>/g)) {
    const tag = m[0], t = m[1];
    const attr = n => { const a = new RegExp("\\bdata-" + n + "=[\"']([^\"']*)[\"']").exec(tag); return a ? a[1] : null; };
    if (t === "vet-bill") (attr("preset") || "").split(",").filter(Boolean).forEach(k => out.push("p:" + k));
    else if (t === "emergency") { const s = attr("scenario"); out.push("p:" + (s && EMERGENCY_KEYS.includes(s) ? s : EMERGENCY_KEYS[1])); }
    else if (t === "insurance") out.push("i:dog/adult");
    else if (t === "dog" || t === "cat" || t === "general") {
      const sp = t === "general" ? (attr("species") || "dog") : t;
      // computePet in calculator.js: these base categories (no insurance unless switched on), all one-time rows, lifespan, emergency fund
      const cats = sp === "dog" ? ["food", "treats", "routine_vet", "vaccines", "preventatives", "grooming", "training", "boarding", "supplies", "license"]
        : ["food", "treats", "litter", "routine_vet", "vaccines", "preventatives", "dental", "supplies", "grooming"];
      cats.forEach(c => out.push("b:" + sp + "/" + c));
      Object.keys(ROWS).filter(k => k.startsWith("f:" + sp + "/") || k.startsWith("l:" + sp + "/")).forEach(k => out.push(k));
      out.push("e:" + sp);
    } else throw new Error("unknown data-calculator " + t);
  }
  return out;
}
function rowsFor(slug, html) {
  const ids = [...new Set([...widgetRows(html), ...(TEXT_ROWS[slug] || [])])];
  ids.forEach(k => assert(ROWS[k], slug + ": no CSV row " + k));
  return ids.map(k => ROWS[k]);
}

// ---- the block ----
// An estimate note may link to another page on the site, never off-site (a "//host" link is off-site too).
const BASIS_GUARD = /<(?!a href="\/(?!\/)[^"]*">|\/a>)/;
function assertBasis(b) { assert(!BASIS_GUARD.test(b) && !/&(?!amp;)/.test(b), "ESTIMATE_BASIS: only internal links allowed: " + b); }
// self-check: an off-site link must be rejected, an internal one accepted
assert.throws(() => assertBasis('see <a href="//other.example/x">x</a>'));
assertBasis('see <a href="/guides/x/">x</a>');
function blockLines(rows, slug) {
  const byUrl = new Map(), noSource = [], estimates = [];
  for (const r of rows) {
    if (!r.url) { if (ESTIMATE_BASIS[r.id]) estimates.push(ESTIMATE_BASIS[r.id]); else noSource.push(r.label); continue; }
    const prev = byUrl.get(r.url);
    if (!prev || r.reviewed < prev) byUrl.set(r.url, r.reviewed);
    if (ESTIMATE_BASIS[r.id]) estimates.push(ESTIMATE_BASIS[r.id]);
    else assert(!/our estimate/i.test(r.note), r.id + ": source_note marks an estimate; add it to ESTIMATE_BASIS");
  }
  const lines = [...byUrl].map(([u, d]) => `<li><a href="${esc(u)}" rel="noopener" target="_blank">${esc(sourceName(u))}</a> (checked ${checked(d)})</li>`);
  // ESTIMATE_BASIS is authored here, so it may carry a site-internal link; everything else is escaped.
  // A link to the page it renders on becomes plain text.
  const self = new RegExp(`<a href="/guides/${slug}/">([^<]*)</a>`, "g");
  estimates.forEach(b => { assertBasis(b); lines.push(`<li>PetPlanWise estimate: ${b.replace(self, "$1")}.</li>`); });
  if (noSource.length) lines.push(`<li>PetPlanWise estimate: ${esc(noSource.join(", "))}. No published source on file.</li>`);
  if (!rows.length) lines.push("<li>Prices on this page are not yet tied to a row in our cost tables.</li>");
  return lines;
}
function renderBlock(lines, eol) {
  return ["      <!-- price-sources -->", ...lines.map(l => "      " + l), "      <!-- /price-sources -->"].join(eol);
}

// ---- first-run tidy of the existing list ----
const DROP_HOME = /^https?:\/\/(www\.)?[^/]+\/?$|^https:\/\/www\.lemonade\.com\/pet\/(explained\/)?$|^https:\/\/www\.carecredit\.com\/well-u\/pet-care\/$/;
const KEEP_HOME = /^https:\/\/(scratchpay\.com|thepetfund\.com|frankiesfriends\.org|www\.ccpdt\.org|www\.heartwormsociety\.org)\/$/; // organisations the page tells readers to use or quotes
// A home-page link is dropped only when the page text never names the organisation.
// Hosts not listed here are always kept.
const ORG_MENTION = {
  "merckvetmanual.com": /Merck/, "aaha.org": /\bAAHA\b|American Animal Hospital/, "vin.com": /\bVIN\b|Veterinary Information Network/,
  "vcahospitals.com": /\bVCA\b/, "cornell.edu": /Cornell/, "avdc.org": /\bAVDC\b|Veterinary Dental College/,
  "acvd.org": /\bACVD\b|Veterinary Dermatology/, "acvim.org": /\bACVIM\b|Veterinary Internal Medicine/, "acvr.org": /\bACVR\b|Veterinary Radiology/,
  "dacvb.org": /\bD?ACVB\b|Veterinary Behaviorists/, "ofa.org": /\bOFA\b|Orthopedic Foundation/, "capcvet.org": /\bCAPC\b|Companion Animal Parasite/,
  "embracepetinsurance.com": /Embrace/, "lemonade.com": /Lemonade/, "carecredit.com": /CareCredit/
};
const CLINICAL_HOST = /^(www\.)?(merckvetmanual\.com|aaha\.org|avma\.org|acvs\.org|acvo\.org|acvr\.org|acvd\.org|acvim\.org|avdc\.org|dacvb\.org|vet\.cornell\.edu|vcahospitals\.com|heartwormsociety\.org|capcvet\.org|ofa\.org|petmd\.com|petplace\.com|hospital\.cvm\.ncsu\.edu|pmc\.ncbi\.nlm\.nih\.gov|academic\.oup\.com|vetsrev\.nottingham\.ac\.uk|vohc\.org|fda\.gov|aafco\.org|nasc\.cc|vin\.com)$/;
function classify(href, blockUrls, body) {
  if (!href) return "other";
  if (blockUrls.has(href)) return "dup";
  if (DROP_HOME.test(href) && !KEEP_HOME.test(href)) {
    const named = ORG_MENTION[new URL(href).hostname.replace(/^www\./, "")];
    if (named && !named.test(body)) return "drop";
  }
  if (!/^https?:/.test(href)) return "other";
  const u = new URL(href);
  if (/avma\.org$/.test(u.hostname) && /reports-statistics|insurance/.test(u.pathname)) return "other";
  if (CLINICAL_HOST.test(u.hostname) || href === "https://www.aspca.org/pet-care/general-pet-care/spayneuter-your-pet") return "clinical";
  return "other";
}

const SOURCES_UL = /<h2>Sources<\/h2>\s*<ul>/;
function transform(slug, html, log) {
  const eol = html.includes("\r\n") ? "\r\n" : "\n";
  const rows = rowsFor(slug, html);
  const lines = blockLines(rows, slug);
  const block = renderBlock(lines, eol);
  const markers = /[ \t]*<!-- price-sources -->[\s\S]*?<!-- \/price-sources -->/;
  if (markers.test(html)) return html.replace(markers, () => block);

  const m = SOURCES_UL.exec(html);
  if (!m) {
    assert(!/<h2[^>]*>\s*Sources\s*<\/h2>/i.test(html), slug + ": Sources heading in an unexpected layout");
    const at = html.lastIndexOf("</main>");
    assert(at > 0, slug + ": no </main>");
    log.push("new Sources section");
    const sec = ['<section><div class="container sources">', "    <h2>Sources</h2>", "    <ul>", block, "    </ul>", "  </div></section>", ""].join(eol);
    return html.slice(0, at) + sec + html.slice(at);
  }
  const ulOpen = m.index + m[0].length;
  if (GENERATOR_OWNED.has(slug)) {
    assert(html.startsWith(eol, ulOpen), slug + ": expected a line break after <ul>");
    return html.slice(0, ulOpen + eol.length) + block + eol + html.slice(ulOpen + eol.length);
  }
  const ulClose = html.indexOf("</ul>", ulOpen);
  const inner = html.slice(ulOpen, ulClose);
  const items = [...inner.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(x => x[1]);
  assert.strictEqual(inner.replace(/<li>[\s\S]*?<\/li>/g, "").trim(), "", slug + ": Sources list holds something other than <li> items");
  const blockUrls = new Set(rows.map(r => r.url).filter(Boolean));
  // page text outside the Sources list, for the home-page rule
  const body = (html.slice(0, m.index) + html.slice(ulClose)).replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ");
  const other = [], clinical = [];
  for (const it of items) {
    const href = ((/href=(["'])(.*?)\1/.exec(it)) || [])[2] || null;
    const c = classify(href, blockUrls, body);
    if (c === "dup") log.push("removed duplicate of a price source: " + href);
    else if (c === "drop") log.push("dropped home-page link: " + href);
    else (c === "clinical" ? clinical : other).push(it.trim());
  }
  let out = ["<ul>", block, ...other.map(it => "      <li>" + it + "</li>"), "    </ul>"].join(eol);
  if (clinical.length) {
    out += [""
      , '    <h3 style="font-size:14px;margin:14px 0 4px;">Clinical background</h3>'
      , "    <ul>", ...clinical.map(it => "      <li>" + it + "</li>"), "    </ul>"].join(eol);
    log.push("clinical background: " + clinical.length);
  }
  return html.slice(0, m.index + m[0].length - 4) + out + html.slice(ulClose + 5);
}

function guides() {
  return fs.readdirSync(GUIDES, { withFileTypes: true })
    .filter(d => d.isDirectory() && fs.existsSync(path.join(GUIDES, d.name, "index.html"))).map(d => d.name).sort();
}

// Generators that write a guide call this on their output, so a re-run matches the synced page.
module.exports = { sourceName, ROWS, syncPage: (slug, html) => transform(slug, html, []) };

if (require.main === module) {
  const CHECK = process.argv.includes("--check"), DRY = process.argv.includes("--dry");
  let drift = 0, changed = 0;
  for (const slug of guides()) {
    const file = path.join(GUIDES, slug, "index.html");
    const before = fs.readFileSync(file, "utf8");
    const log = [];
    const after = transform(slug, before, log);
    // acceptance: the page lists every source_url of the rows it uses, and the result is stable
    const rows = rowsFor(slug, after);
    for (const r of rows) if (r.url) assert(after.includes('href="' + esc(r.url) + '"'), slug + ": missing " + r.url);
    assert.strictEqual(transform(slug, after, []), after, slug + ": not idempotent");
    assert(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(after), slug + ": emoji");
    if ((before.includes("\r\n") ? 1 : 0) !== (after.includes("\r\n") ? 1 : 0)) throw new Error(slug + ": line endings changed");
    if (after === before) continue;
    changed++;
    if (CHECK) { drift++; console.error("drift: guides/" + slug + "/index.html (run node scripts/sync-guide-sources.js)"); continue; }
    if (DRY) { console.log("would update guides/" + slug + "/ (" + rows.length + " rows)" + (log.length ? "\n    " + log.join("\n    ") : "")); continue; }
    fs.writeFileSync(file, after);
    console.log("updated guides/" + slug + "/" + (log.length ? "\n    " + log.join("\n    ") : ""));
  }
  if (CHECK) {
    if (drift) process.exit(1);
    console.log("sync-guide-sources: " + guides().length + " guides match the CSV sources");
  } else console.log((DRY ? "would change " : "changed ") + changed + " guides");
}
