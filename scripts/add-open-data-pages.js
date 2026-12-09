#!/usr/bin/env node
/* One-shot, re-runnable: builds /data/, /changelog/, /corrections/, adds
   "How to cite" blocks to data-backed guides, pointers on /about/ + /sources/,
   and the three URLs in sitemap-core.xml. Idempotent.
   Usage: node scripts/add-open-data-pages.js */
"use strict";
const fs = require("fs"), path = require("path"), { execSync } = require("child_process");
const ROOT = path.resolve(__dirname, "..");
const TODAY = "2026-12-06";
const rd = p => fs.readFileSync(path.join(ROOT, p), "utf8");
// writes keep the target file's line endings (the repo mixes CRLF and LF)
const eolLike = (orig, s) => orig && orig.includes("\r\n") ? s.replace(/\r?\n/g, "\r\n") : s;
const wr = (p, s, like) => { s = eolLike(like, s); fs.mkdirSync(path.dirname(path.join(ROOT, p)), { recursive: true }); fs.writeFileSync(path.join(ROOT, p), s); };
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const CITE_STYLE = "border:1px solid var(--border, #E5E7EB); border-left:4px solid #0F766E; border-radius:8px; padding:16px 20px; margin:28px 0; background:rgba(15,118,110,0.04);";

/* ---------- shared page shell: copy contact/index.html head verbatim, swap page fields ---------- */
const contact = rd("contact/index.html");
const HEAD = contact.slice(0, contact.indexOf("<body>"));
function page({ slug, title, desc, crumb, h1, lede, body, ld }) {
  const url = `https://petplanwise.com/${slug}/`;
  const head = HEAD
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${esc(desc)}`)
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${esc(desc)}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${esc(title)}`)
    .replace(/(<meta name="twitter:title" content=")[^"]*/, `$1${esc(title)}`)
    .replace(/(<link rel="canonical" href=")[^"]*/, `$1${url}`)
    .replace(/(<meta property="og:url" content=")[^"]*/, `$1${url}`)
    .replace(/  <script type="application\/ld\+json">.*?<\/script>\r?\n/s,
      ld.map(o => `  <script type="application/ld+json">${JSON.stringify(o)}</script>\n`).join(""));
  if (head === HEAD) throw new Error("head template did not match");
  // contact/ is CRLF; a silent regex miss once left the ContactPage schema on all three pages
  if (head.includes("ContactPage") || !ld.every(o => head.includes(`"@type":"${o["@type"]}"`))) throw new Error("ld+json block was not replaced");
  return `${head}<body>
<div id="site-header"></div>
<main>
  <div class="container"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>›</span>${crumb}</nav></div>
  <section style="padding: 24px 0 12px;"><div class="container">
    <h1>${h1}</h1>
    <p class="last-updated-stamp last-updated-static">Last updated: <strong>December 2026</strong> · <a href="/about/">Methodology</a> · <a href="/sources/">Sources</a></p>
    <p class="lede prose">${lede}</p>
  </div></section>
  <section><div class="container prose">
${body}
  </div></section>
</main>
<div id="site-footer"></div>
</body>
</html>
`;
}
const crumbLd = (name, slug) => ({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
  { "@type": "ListItem", position: 1, name: "Home", item: "https://petplanwise.com/" },
  { "@type": "ListItem", position: 2, name, item: `https://petplanwise.com/${slug}/` }] });

/* ---------- 1. /data/ ---------- */
// Skipped: offers.csv (affiliate slots), reviewer.csv (byline metadata), emergency-keys.csv and
// (UI list of keys), breed-images.csv (photo credits, not cost data).
const FILES = {
  "base-costs.csv": "Annual cost range (low, typical, high) per spending category for a dog and a cat: food, routine vet care, preventives, grooming, and so on.",
  "first-year-one-time.csv": "One-time first-year costs such as adoption or purchase, spay/neuter, microchip and starter supplies.",
  "procedures.csv": "Cost ranges for individual vet procedures, tests, surgeries and treatments, grouped by type.",
  "breeds.csv": "One row per breed: size class, grooming and health-risk multipliers, purchase price range and average lifespan.",
  "breed-traits.csv": "Breed weight, height, energy, shedding, grooming and exercise needs, used by the comparison and breed-match tools.",
  "insurance-monthly-premium.csv": "Monthly pet insurance premium ranges by species and life stage.",
  "insurance-defaults.csv": "Default policy terms the insurance calculator starts from: deductible, reimbursement rate and annual limit.",
  "emergency-fund.csv": "Suggested emergency fund range per species.",
  "state-multipliers.csv": "One multiplier per state (and D.C.) applied to state-adjusted categories. 1.00 is the national average.",
  "city-multipliers.csv": "Optional metro multipliers that replace the state multiplier when a city is chosen.",
  "size-multipliers.csv": "Multiplier per dog size class (toy to giant).",
  "age-multipliers.csv": "Multiplier per life stage (puppy/kitten, adult, senior) and cost category.",
  "lifestyle-multipliers.csv": "Multiplier per care level (basic, standard, premium) and cost category.",
  "state-adjusted-categories.csv": "The cost categories the state and city multipliers apply to. Categories not listed use national prices.",
  "supplements.csv": "Monthly cost range for common dog supplements at a 50 lb label dose, from retailer prices. Used by the dog supplements guide, not the calculators.",
  "life-expectancy.csv": "Average years of life by dog size class and cat environment, used for lifetime totals.",
  "external-benchmarks.csv": "Published benchmark figures quoted on the vet costs by state guide (CareCredit state-average exam and ER exam figures), each with its source. Used by that guide, not the calculators.",
  "observed-clinic-prices.csv": "Prices veterinary clinics in all 50 states and D.C. post on their own websites (December 2026), as medians, middle-half and low-high by state, service and clinic type (full-service or low-cost/nonprofit), with the number of clinics behind each figure. Clinic names are withheld, and figures from fewer than 3 clinics are left out. Used by the <a href=\"/vet-price-report/\">vet price report</a>, not the calculators. Each row also carries a <code>source_note</code>; its <code>source_url</code> points to the method on the report, since clinic pages are not linked.",
};
const csvRows = f => rd("assets/data/csv/" + f).replace(/\0/g, "").split(/\r?\n/).filter(l => l.trim()).length - 1;
const hasSource = f => /(^|,)source_url(,|$)/.test(rd("assets/data/csv/" + f).split(/\r?\n/)[0]);
const files = Object.keys(FILES);
for (const f of files) if (!fs.existsSync(path.join(ROOT, "assets/data/csv", f))) throw new Error("missing " + f);
const unlisted = fs.readdirSync(path.join(ROOT, "assets/data/csv")).filter(f => f.endsWith(".csv") && !FILES[f] &&
  !["offers.csv", "reviewer.csv", "emergency-keys.csv", "breed-images.csv"].includes(f));
if (unlisted.length) console.warn("New CSVs not on /data/ yet (add a description):", unlisted.join(", "));

const rows = files.map(f => `        <tr><td><code>${f}</code></td><td>${FILES[f]}${hasSource(f) ? " Each row carries <code>source_url</code> and <code>last_reviewed</code>." : ""}</td><td class="num">${csvRows(f)}</td><td><a href="/assets/data/csv/${f}" download>Download</a></td></tr>`).join("\n");
const unsourced = files.filter(f => !hasSource(f) && !/(^|,)source_note(,|$)/.test(rd("assets/data/csv/" + f).split(/\r?\n/)[0])).map(f => `<code>${f}</code>`);

const dataBody = `    <h2>What the dataset is</h2>
    <p>Every cost range, multiplier and premium our calculators use lives in one of the CSV files below, along with the supplement prices from our dog supplements guide and the posted clinic prices in our <a href="/vet-price-report/">vet price report</a>. Some guide tables state figures that are not in these files; those figures cite their own sources on the page. The calculators read their files at runtime, so a download matches what the calculators show today; the supplement and clinic-price files are read only when their guide pages are built. Figures are U.S. planning ranges in dollars, not vet quotes.</p>

    <h2>Files</h2>
    <div style="overflow-x:auto;">
    <table class="cost-table">
      <thead><tr><th>File</th><th>What it holds</th><th class="num">Rows</th><th>CSV</th></tr></thead>
      <tbody>
${rows}
      </tbody>
    </table>
    </div>
    <p class="muted">Row counts as of ${TODAY}. The first row of each file names its columns.</p>

    <h2>License</h2>
    <p>The data is published under <a href="https://creativecommons.org/licenses/by/4.0/" rel="noopener" target="_blank">Creative Commons Attribution 4.0 (CC BY 4.0)</a>. You may copy, reuse and adapt it, including commercially, if you credit us with this line and a link:</p>
    <p><strong>Source: PetPlanWise (petplanwise.com)</strong>, linked to <a href="https://petplanwise.com/data/">https://petplanwise.com/data/</a></p>
    <p>The license covers the data files. Page text, photos and the site design are not included.</p>

    <h2>How the numbers are built</h2>
    <ul>
      <li><strong>National base ranges.</strong> Each spending category starts from a national low, typical and high annual cost (<code>base-costs.csv</code>).</li>
      <li><strong>Multipliers.</strong> The calculators multiply that base by size, life stage, care level, breed and location multipliers. Lifetime totals add up the puppy or kitten, adult and senior years separately.</li>
      <li><strong>Sourced rows.</strong> Base cost, procedure, premium, breed and supplement rows link to the source they were checked against (for example the APPA survey figures reproduced by the Insurance Information Institute, the ASPCA cost sheet, CareCredit published cost ranges, university veterinary lab fee schedules and NAPHIA). A row with an empty <code>source_url</code> has no public page that states a comparable figure; it is our estimate and says so.</li>
      <li><strong>State multipliers.</strong> Each state's multiplier is half the Bureau of Economic Analysis regional price parity for all items (2024) and half the ratio of the state's mean wage for veterinary technologists and technicians to the U.S. mean (BLS Occupational Employment and Wage Statistics, May 2025), rounded to two decimals. The price parity covers rent and supplies; vet techs are most of a clinic's staff. The two inputs sit in their own columns in <code>state-multipliers.csv</code>.</li>
      <li><strong>City multipliers.</strong> These are our estimates, not figures from a government table. Each keeps its earlier ratio to its state's multiplier.</li>
    </ul>
    <p>${unsourced.length ? unsourced.join(", ") + " do not yet carry a per-row source. " : ""}We are re-checking every figure against its source; see the <a href="/changelog/">changelog</a>.</p>

    <h2>How to cite</h2>
    <div style="${CITE_STYLE}">
      <strong>Suggested citation</strong>
      <p style="margin:8px 0 0; font-size:14px; font-style:italic;">PetPlanWise. &ldquo;U.S. Pet Cost Dataset.&rdquo; petplanwise.com/data/. Accessed [date].</p>
      <p style="margin:8px 0 0; font-size:14px;">For one figure, cite the page it appears on and add &ldquo;Source: PetPlanWise (petplanwise.com)&rdquo;.</p>
    </div>

    <h2>Found an error?</h2>
    <p>Tell us. Our <a href="/corrections/">corrections policy</a> explains how we check a report and where the fix is logged.</p>`;

const dataset = { "@context": "https://schema.org", "@type": "Dataset", name: "PetPlanWise U.S. Pet Cost Dataset",
  description: "U.S. planning ranges for dog and cat ownership costs: annual category costs, first-year costs, vet procedure prices, insurance premiums, breed profiles, and state, size, age and care-level multipliers.",
  url: "https://petplanwise.com/data/", keywords: ["pet costs", "vet procedure prices", "dog cost", "cat cost", "pet insurance premiums"],
  license: "https://creativecommons.org/licenses/by/4.0/", isAccessibleForFree: true,
  creator: { "@type": "Organization", name: "PetPlanWise", url: "https://petplanwise.com/" },
  dateModified: TODAY, temporalCoverage: "2026", spatialCoverage: { "@type": "Place", name: "United States" },
  distribution: files.map(f => ({ "@type": "DataDownload", name: f, encodingFormat: "text/csv", contentUrl: `https://petplanwise.com/assets/data/csv/${f}` })) };

wr("data/index.html", page({ slug: "data", title: "Open Pet Cost Data (CSV, CC BY 4.0) — PetPlanWise",
  desc: "Download the CSV files behind every PetPlanWise calculator: vet procedure prices, annual pet costs, insurance premiums and breed data. Free to reuse under CC BY 4.0.",
  crumb: "Data", h1: "Open data: the numbers behind our calculators",
  lede: `Download the ${files.length} CSV files behind our calculators and data guides. The data is free to reuse with credit under CC BY 4.0.`,
  body: dataBody, ld: [crumbLd("Data", "data"), dataset] }), contact);

/* ---------- 2. /changelog/ from git history ---------- */
// Reader-language rewrites keyed by commit; null = not a change to a published number.
const NOTES = {
  fce06779: null,
  "4e45c191": null, // listed by hand in MANUAL (2026-12-06 audit)
  ea09dc71: null, // follow-up fixes to the same audit; covered by MANUAL
  e50be17c: null, // wip phase-1 commit (squashed away); kept harmlessly
  "b7a2e128": "New file external-benchmarks.csv: the CareCredit state-average and ER exam figures quoted on the vet costs by state guide now live in the open data with their source. No figure changed.",
  "13d77df3": "Posted clinic prices now cover all 50 states and D.C.: prices from clinic websites collected in December 2026, with 40 jurisdictions meeting the minimum of three full-service clinics posting an exam fee. One clinic whose prices came from a directory site was removed. The figures are published in the new vet price report.",
  "4588e292": null, // covered by MANUAL (2026-12-08)
  "4bd3891b": null, // covered by MANUAL (2026-12-08)
  f90c0dd9: null, // restores the cat premium source_url cells; no published number changed
  "9da295e5": null, // phase 3; its CSV changes are covered by MANUAL (2026-12-08)
  "99981fd2": null, // phase 1; its CSV changes are covered by MANUAL (2026-12-07)
  "41f7f109": "Added monthly cost ranges for five dog supplements.",
  "62445f6c": "Pet insurance premiums rescaled to NAPHIA's 2026 average annual premiums ($836 for dogs, $435 for cats). A typical adult dog premium rose from $62 to $70 a month, and a typical adult cat premium from $32 to $36. The insurance calculator's example premiums were updated to match. In an earlier pass the same day, breed and procedure rows were re-checked against their sources and their review dates moved to December 2026; that pass changed no breed or procedure cost.",
  d6414767: "Added 34 procedure cost ranges for the vet bill builder, including MRI ($1,500 to $3,500), CT scan ($1,000 to $2,500) and heartworm treatment ($600 to $3,000). Procedures are now grouped by type.",
  "71ed345d": "Replaced two dead AAHA source links on the wellness exam and spay/neuter rows. No cost changed.",
  ac5ff262: null, f1fb9a56: null, bc40028e: null,
  d1a057b8: "Added affection, child tolerance, protectiveness and vocality scores (1 to 10) for 55 breeds.",
  aa549902: "Corrected breed trait entries that were not valid ranges (Poodle, Dachshund, Beagle, Mastiff and Great Dane height or weight). Moved the Bulldog from the small to the medium size class, which raises its size multiplier from 0.85 to 1.00.",
  "8c73183e": "Added a source link and review date to every breed, procedure and insurance premium row. Added cost and trait data for five breeds: Rhodesian Ridgeback, Soft Coated Wheaten Terrier, Burmese, Oriental Shorthair and Birman.",
  "3563b18e": "Added cost and trait data for 12 breeds, including Basset Hound, Pembroke Welsh Corgi, Domestic Shorthair and mixed-breed dogs.",
  "8e8df218": "Added size, temperament and care trait data for 55 breeds.",
  ffdfab93: "Added cost data for 16 breeds: 10 dogs (including Goldendoodle, Labradoodle and Belgian Malinois) and 6 cats (including American Shorthair and Savannah).",
  "4061b493": "First version of the dataset published.",
};
const log = execSync("git log --date=short --format=%ad%x09%h%x09%s -- assets/data/csv/", { cwd: ROOT, encoding: "utf8" })
  .trim().split("\n").map(l => l.split("	")).map(([date, hash, subj]) => {
    const key = Object.keys(NOTES).find(k => hash.startsWith(k) || k.startsWith(hash));
    // shortcut: an unmapped commit shows its raw subject; add a NOTES entry when that happens.
    return { date, text: key ? NOTES[key] : esc(subj) };
  }).filter(e => e.text);
// Hand-written entries for the December 2026 procedure citation audit. Once that change is
// committed, map its commit hash to null in NOTES so it is not listed twice.
const MANUAL = [
  ["2026-12-08","Bloat (GDV) surgery: $1,800 to $10,000 -> $3,000 to $8,000, $5,000 typical, from Wag's 282 veterinary quotes. The earlier row cited an Embrace page (2021) that gives $1,500 to $7,500, which did not support it. State pages that showed a flat $5,000 to $11,000 now show this range adjusted for the state, as their ER exam and foreign-object lines already did (foreign object now also comes from the procedure table)."],
  ["2026-12-08","Pet insurance in the annual cost table: dogs $300 to $1,080 -> $468 to $1,344 ($840 typical, unchanged); cats $240 to $720, $420 typical -> $240 to $780, $432 typical. These are now the adult monthly premiums times 12, the same figures the calculators use."],
  ["2026-12-08","Removed insurance-ranges.csv. No calculator used it, and its accident-only premium levels had no source. Premiums are in insurance-monthly-premium.csv."],
  ["2026-12-08","Is pet insurance worth it guide: a cat's lifetime premiums are now about $5,500 over 11 years (was $7,500 over 15), using the cat life expectancy in life-expectancy.csv."],
  ["2026-12-07","Annual costs re-checked against 2026 sources (mostly CareCredit's published national averages). Rows whose source states a figure were changed:"],
  ["2026-12-07","Dog flea, tick and heartworm prevention: $120 to $420, $240 typical -> $564 to $1,296, $708 typical a year. The typical is CareCredit's national monthly averages for clinic-bought flea and tick plus heartworm products; the range is our reading of the products and prices it lists."],
  ["2026-12-07","Cat flea and tick prevention: $80 to $280, $160 typical -> $240 to $960, $348 typical a year. The typical is CareCredit's national average for clinic-bought topical flea and tick drops ($29 a month); the range is our reading of the $20 to $80 CareCredit lists for cat preventatives, which gives no period, as a monthly cost."],
  ["2026-12-07","Cat litter: $120 to $480 -> $180 to $900 a year (CareCredit: $15 to $75 a month). The $210 typical is unchanged."],
  ["2026-12-07","Cat grooming: high end $300 -> $600 a year (CareCredit: $0 to $50 a month). Low $0 and typical $60 are unchanged."],
  ["2026-12-07","Cat dental care: high end $600 -> $719 a year. CareCredit lists cat dental checkups, extractions and cleanings at $59 to $719 without saying per visit or per year; reading the top figure as a yearly high is our estimate."],
  ["2026-12-07","Dog vaccines for a year: $80 to $300, $190 typical (procedure table) and $80 to $300, $150 typical (annual costs) -> $77 to $203, $150 typical in both: DHPP plus rabies at the low end, adding leptospirosis and Bordetella for the typical and canine influenza for the high end, each at CareCredit's average price."],
  ["2026-12-07","Cat vaccines for a year: $60 to $160, $110 typical (procedure table) and $60 to $220, $100 typical (annual costs) -> $65 to $160, $98 typical in both: FVRCP plus rabies at the low end, adding FeLV for the typical and Bordetella and chlamydia for the high end, at CareCredit's average prices."],
  ["2026-12-07","Wellness visit (exam plus a year of vaccines) on the vet visit guides: dogs $135 to $430, $255 typical -> $132 to $333, $215 typical; cats $115 to $290, $175 typical -> $120 to $290, $163 typical."],
  ["2026-12-07","Pet insurance premiums for puppies: $31 to $89, $56 typical -> $34 to $97, $61 typical a month. Senior dogs: $78 to $195, $117 typical -> $82 to $235, $147 typical. Both are our estimates: the NAPHIA adult average x 0.87 for puppies (the puppy/adult ratio of Insurify's 2026 quote medians) and x 2.10 for seniors (the median of published senior/adult ratios: Embrace 1.75, Spot 2.10, Insurify 2.52). Kitten and senior cat premiums are unchanged; the data now writes out how they were derived."],
  ["2026-12-07","Dog ACL (CCL) surgery: $2,000 to $7,500, $4,500 typical -> $2,793 to $6,417, $3,525 typical, CareCredit's national average and state range for TPLO. The ACL, dog surgery, pet surgery and Pit Bull pages now use these TPLO figures."],
  ["2026-12-07","Planned dog C-section: $700 to $2,000, $1,300 typical -> $974 to $2,226, $1,229 typical, CareCredit's national average and range. The emergency C-section row ($1,500 to $4,000, $2,500 typical) is unchanged; it now cites CareCredit's article and is marked as our estimate, since the article gives no emergency figure."],
  ["2026-12-07","Sources added, no cost changed: dog grooming, training, boarding, supplies and license, and cat supplies, now link to a source and say they are our estimates where no source states a national figure."],
  ["2026-12-07","Together these raise the calculator's default estimate for a medium adult dog from about $1,900 to $2,370 a year (lifetime about $25,200 -> $30,900), and for an adult indoor cat from about $1,195 to $1,380 a year (lifetime about $14,500 -> $16,600). Most of the dog increase is prevention. Breed pages (meta descriptions, FAQ, quick answer, opening line, lifetime figures, insurance and largest-cost-line wording, and cost tables) and state pages (quick answer, FAQ, insurance wording and cost tables) were updated to match."],
  ["2026-12-07","Cat tooth extraction guide: the cleaning row's typical is now $375 (was $395), CareCredit's cat article average, as on the other pages."],
  ["2026-12-07","Removed the unsourced \"$150 to $1,500 per tooth\" extraction price from the dog dental cleaning, DIY vs. vet dental and senior dog guides. They now say extractions add to the bill, priced per tooth."],
  ["2026-12-07","Senior dog guide: a young dog's dental cleaning is now $307 to $702 (was $500 to $1,000)."],
  ["2026-12-07","Cat hip surgery guide: the priced line items for a dislocated hip now add up to $440 to $1,970 (was $440 to $1,820)."],
  ["2026-12-07","Cat anesthesia on the cat sedation, surgery, tumor removal, broken leg and hip surgery guides: $90 to $550, $250 typical -> $90 to $700, $284 typical, the same estimate the dog and pet guides use."],
  ["2026-12-07","Cat kidney disease guide: the typical all-in year is now $2,050 (was $1,500), matching the cost table."],
  ["2026-12-07","Dental cleaning on the vet prices page and the vet bill calculator: dogs $300 to $1,200 -> $307 to $702, $388 typical; cats $250, $500, $900 -> $300, $375, $682 (CareCredit). The Beagle page's dental row moved from $200, $380, $1,200 to $307, $388, $702."],
  ["2026-12-07","Small vs. large dog guide: the anesthesia fee is now one estimated range, $90 to $700 ($284 typical), instead of unsourced $300 to $500 (small) and $600 to $1,200 (large) figures."],
  ["2026-12-07","Dental cleaning: $300 to $702, $380 typical -> $307 to $702, $388 typical, the dog figures in the CareCredit article the row cites (cats: $375 average, $300 to $682, shown on the cat dental guide and the vet bill calculator)."],
  ["2026-12-07","General anesthesia (anesthesia portion): the row's typical was $395 and the dog and pet anesthesia pages showed $300; both are now $284, the anesthesia line in the Lemonade surgery cost table the row cites. The $90 to $700 range is our estimate; the source gives only the one figure."],
  ["2026-12-07","Cat kidney disease care ($600 to $3,500 a year, $2,050 typical): no cost changed, but the row no longer cites the AAHA/AAFP guidelines as its price source, because they publish no prices. It is marked as our estimate: the guide's early-stable and advanced yearly totals and their midpoint."],
  ["2026-12-07","Urinary blockage (cat): no cost changed. The row now explains its range: Embrace publishes $1,500 to $5,000 or more for PU surgery cases and $1,000 to $3,000 per catheterization; $1,200 to $5,500, $2,800 typical, is our estimate spanning both. The cat blockage, cat surgery and pet surgery guides now present this range as the whole episode, from unblocking to PU surgery, and quote Embrace's published range for PU surgery cases, $1,500 to $5,000 or more, replacing $2,500 to $5,000."],
  ["2026-12-07","Guide Sources lists now open with the cost-table sources each page's figures come from, with the month each was checked."],
  ["2026-12-07","Cat dental cleaning guide: $250 to $900 -> $300 to $682, $375 average, the cat range CareCredit publishes. Removed the X-ray, bloodwork, extraction and IV fluid rows and the \"most owners pay $400 to $700\" line, which had no source."],
  ["2026-12-07","Cat tooth extraction guide: removed the $150 to $1,500 headline, the per-tooth price table and the $1,500 to $3,500 full-mouth figure, which had no source. The page now gives CareCredit's $99 extraction and $395 cleaning averages and the $400 to $780 cleaning-with-one-extraction range ($495 typical) the calculator already used. The cat surgery guide's extraction rows follow."],
  ["2026-12-07","Sources added, no cost changed: radioiodine therapy for cats ($2,300 to $3,500) now cites the University of Illinois ($2,300 to $2,900) and Iowa State ($3,000 to $3,500) veterinary hospitals; histopathology ($150 to $300) cites university diagnostic lab fee schedules. Cat abscess and cat extracapsular ACL repair are marked in the data as partly or wholly our estimate, with the basis written out."],
  ["2026-12-07","Hip surgery (FHO) is now two rows. Dogs keep $2,210 to $5,080, $2,790 typical. Cats get their own row: $1,000 to $3,000, $1,850 typical, from Great Pet Care (low), Chewy (typical, midpoint of its $1,200 to $2,500 range) and PetMD (high). The cat hip surgery guide and its calculator now show the same figures."],
  ["2026-12-07","Dental cleaning: $200 to $1,200 -> $300 to $702, the national range CareCredit publishes (dogs $307 to $702, cats $300 to $682). The $380 typical is unchanged."],
  ["2026-12-07","Cat tooth extraction guide: now separates the extraction alone ($99 average) from a cleaning with one extraction (about $495), both from CareCredit."],
  ["2026-12-07","Vet visit guides: wellness visit ranges are now the exam plus a year of vaccines from the procedure data. Dogs $135 to $430, $255 typical; cats $115 to $290, $175 typical. They replace $50 to $350 (dogs) and $45 to $300 (cats)."],
  ["2026-12-07","50-state vet cost guide: removed a comparison to an APPA figure we could not find in a public source, and stopped calling the $65 exam benchmark a median of CareCredit state averages (that median is $66)."],
  ["2026-12-06", "New: posted prices from 65 veterinary clinics in five states (California, Florida, New York, Ohio and Texas), collected from the clinics' own websites in December 2026. Medians by state, service and clinic type are in <code>observed-clinic-prices.csv</code> and on the <a href=\"/guides/vet-costs-by-state/#posted-clinic-prices\">vet costs by state</a> page. No calculator figure changed."],
  ["2026-12-06", "Procedure costs re-checked against page-level sources (mostly CareCredit's 2025 veterinary cost study). Rows whose source states a different figure for the same thing were changed:"],
  ["2026-12-06", "Routine wellness exam: $80 to $300, $150 typical -> $55 to $130, $65 typical. The exam-fee-only row moved from $45 to $80 to the same $55 to $130 range. Both match CareCredit's state averages for a routine visit."],
  ["2026-12-06", "Vaccines due at the annual visit: $200 typical -> $110 ($65 to $205), the sum of CareCredit's per-vaccine averages."],
  ["2026-12-06", "Dental cleaning: $600 typical -> $380, to match CareCredit's averages ($388 for dogs, $375 for cats). The $200 to $1,200 range is unchanged."],
  ["2026-12-06", "Urinalysis: $50 to $300, $150 typical -> $20 to $150, $55 typical, to match CareCredit's $54 average."],
  ["2026-12-06", "Pain medication is now priced per prescription, not per week: $10 to $120, $35 typical, based on CareCredit's carprofen, firocoxib and tramadol averages."],
  ["2026-12-06", "After-hours ER exam: $200 typical -> $140, to match CareCredit's averages ($135 for dogs, $143 for cats). The $100 to $400 range is unchanged."],
  ["2026-12-06", "Parvo treatment: $2,200 typical -> $3,000, and parvo hospital stay: $1,000 to $3,500, $1,800 typical -> $1,000 to $5,000, $3,000 typical, to match the $1,000 to $5,000 that NAPHIA and Embrace give for most cases."],
  ["2026-12-06", "Dog neuter at a private vet: $150 to $500, $325 typical -> $385 to $885, $485 typical, to match CareCredit's 2025 cost study."],
  ["2026-12-06", "Cat X-ray, one region: $250 typical -> $160, to match CareCredit's $158 average."],
  ["2026-12-06", "Dog allergy testing: $200 to $1,000, $600 typical -> $180 to $1,000, $300 typical, to match CareCredit's $296 average."],
  ["2026-12-06", "Total hip replacement (dog, per hip): $4,500 to $7,000 -> $4,000 to $10,000, $7,000 typical, the per-hip range CareCredit cites."],
  ["2026-12-06", "Cherry eye surgery: $850 typical -> $545, to match CareCredit's $544 average. The row no longer says per eye, because the source does not."],
  ["2026-12-06", "Heartworm treatment: $1,000 typical -> $1,500, the middle of CareCredit's $1,200 to $1,800 for a medium dog."],
  ["2026-12-06", "Radioiodine therapy for cats: $1,500 to $2,500 -> $2,300 to $3,500, $2,600 typical. This is our estimate for a full course including the pre-treatment workup, based on published university veterinary hospital prices; no general source states a comparable all-in figure, so the row has no source link."],
  ["2026-12-06", "Renamed the X-ray row to \"X-ray, one area (2-3 views)\" to match what its source measures. About 30 other rows now link to a page that states their figure; their costs did not change."],
  ["2026-12-06", "Cat tooth extraction: $150 to $1,500, $300 typical -> a dental cleaning with one extraction, $400 to $780, $495 typical: CareCredit's $395 cat cleaning average plus its $99 extraction average (cleaning range $300 to $682)."],
  ["2026-12-06", "Hip surgery, FHO (per hip): $1,000 to $3,500, $2,000 typical -> $2,210 to $5,080, $2,790 typical, CareCredit's national average and range for dogs."],
  ["2026-12-06", "Base costs re-checked against the APPA 2024-2025 survey figures (as reproduced by the Insurance Information Institute), the ASPCA cost sheet and NAPHIA. Changed where the source measures the same thing:"],
  ["2026-12-06", "Dog food: $480 typical -> $420, and cat food: $360 -> $310 a year. APPA puts average spend at $293 (dog) and $194 (cat), ASPCA at $300 and $225. Average spend includes owners who buy the cheapest food, so our typical stays above it, at no more than 1.4 times the higher source."],
  ["2026-12-06", "Treats: dog $120 typical -> $80; cat $40 to $180, $80 typical -> $35 to $180, $55 typical. APPA and ASPCA put average treat spend at $60 (dog) and $36 to $42 (cat)."],
  ["2026-12-06", "Cat litter: $240 typical -> $210 a year (ASPCA: $150 in 2021; litter prices have risen since)."],
  ["2026-12-06", "Routine vet care no longer double-counts vaccines. APPA's total veterinary spend ($331 dog, $179 cat) already includes them, so routine vet care is now that total minus our vaccine figure: dog $150 to $600, $300 typical -> $100 to $450, $180 typical; cat $120 to $480, $240 typical -> $50 to $300, $80 typical. Vaccines are unchanged, so routine care plus vaccines is now about $330 a year for a dog and $180 for a cat."],
  ["2026-12-06", "Dog insurance (base cost table): $600 typical -> $840 a year, NAPHIA's 2025 average accident-and-illness premium of $836. The calculator's insurance option uses the monthly premium file, which already matched."],
  ["2026-12-06", "Microchip: low end $25 -> $20 for dogs and cats (ASPCA: $20)."],
  ["2026-12-06", "Together these lower the calculator's default estimate for a medium adult dog from about $2,120 to $1,900 a year, and for an adult indoor cat from about $1,460 to $1,195. Breed page figures were updated to match."],
  ["2026-12-06", "Pet insurance premiums by life stage: NAPHIA publishes one all-ages average per species ($836 a year for dogs, $435 for cats in 2025). Our adult rows match it and now cite the 2026 report itself; the puppy, kitten and senior rows are our estimates scaled from it and no longer cite NAPHIA."],
  ["2026-12-06", "State multipliers are now sourced: half the BEA regional price parity (2024) plus half the state's vet technician mean wage relative to the U.S. (BLS, May 2025). Most states moved down, high-cost coastal states the most; a few, such as Michigan, Minnesota and Virginia, moved up slightly. Examples: New York 1.30 -> 1.16, California 1.28 -> 1.18, Hawaii 1.30 -> 1.06, Washington, D.C. 1.32 -> 1.22, Texas 0.98 -> 0.92, Mississippi 0.88 -> 0.82. The full list is in state-multipliers.csv."],
  ["2026-12-06", "City multipliers are still our estimates. Each keeps its old ratio to its state, so they moved with their state: Manhattan 1.45 -> 1.29, San Francisco 1.45 -> 1.34, Boston 1.28 -> 1.12."],
  ["2026-12-06", "Cat life expectancy: indoor 15 years and indoor + outdoor 10 years (no source) -> 11 years for both, the life expectancy at birth for all cats in Montoya et al. (2023). No study we found gives separate indoor and outdoor figures, and a 2022 necropsy study found indoor/outdoor cats did not live significantly shorter than indoor-only cats. This lowers the calculator's default lifetime cost for an adult indoor cat from about $19,400 to $14,500."],
];
// One heading per date, newest first, even when MANUAL and git-log entries for a date are not adjacent.
const groups = new Map();
for (const e of [...MANUAL.map(([date, text]) => ({ date, text })), ...log]) { if (!groups.has(e.date)) groups.set(e.date, []); groups.get(e.date).push(e.text); }
const byDate = [...groups].map(([date, items]) => ({ date, items })).sort((a, b) => b.date.localeCompare(a.date));
if (new Set(byDate.map(g => g.date)).size !== byDate.length) throw new Error("changelog: duplicate date heading");
const fmt = d => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
const changeBody = `    <p>We log every change to a published number here. The current files are on the <a href="/data/">data page</a>.</p>
${byDate.map(g => `    <h2><time datetime="${g.date}">${fmt(g.date)}</time></h2>
    <ul>
${g.items.map(t => `      <li>${t}</li>`).join("\n")}
    </ul>`).join("\n\n")}

    <h2>Not listed here</h2>
    <p>Spelling fixes, formatting and photo credits do not change a published number, so they are not logged. Corrections to figures stated in guide text are listed on the <a href="/corrections/">corrections page</a>.</p>`;
wr("changelog/index.html", page({ slug: "changelog", title: "Data Changelog — PetPlanWise",
  desc: "A dated log of every change to the cost ranges, premiums and multipliers behind PetPlanWise calculators.",
  crumb: "Changelog", h1: "Data changelog",
  lede: "Every change to the numbers behind our calculators, newest first.",
  body: changeBody, ld: [crumbLd("Changelog", "changelog")] }), contact);

/* ---------- 3. /corrections/ ---------- */
const mailto = (contact.match(/<a href="(mailto:[^"]+)">([^<]+)<\/a>/) || []);
if (!mailto[1]) throw new Error("contact email not found on /contact/");
const corrBody = `    <h2>How to report an error</h2>
    <p>Email <a href="${mailto[1]}">${mailto[2]}</a>, the same address listed on our <a href="/contact/">contact page</a>. Please include the page URL, the figure you think is wrong, and the source you are comparing it with, if you have one.</p>

    <h2>What we do with a report</h2>
    <ol>
      <li>We check the figure against the source cited for it.</li>
      <li>If it is wrong, we fix the number in the CSV file it comes from and update that row's <code>last_reviewed</code> date.</li>
      <li>We log the change in the <a href="/changelog/">changelog</a>, and list corrections to figures on this page.</li>
    </ol>
    <p>We aim to review reports within 7 days. If a report does not lead to a change, we will tell you why.</p>

    <h2>Corrections made</h2>
    <ul>
      <li><strong><time datetime="2026-08-02">August 2, 2026</time>:</strong> Two AAHA source links on the wellness exam and spay/neuter rows no longer worked. We replaced them. No cost changed.</li>
      <li><strong><time datetime="2026-05-21">May 21, 2026</time>:</strong> Our pet insurance versus CareCredit guide gave CareCredit's post-promotional APR as 26.99%. CareCredit's FAQ lists 32.99% for new accounts. We corrected the figure and added the date we checked it.</li>
      <li><strong><time datetime="2026-05-17">May 17, 2026</time>:</strong> Several breed height and weight entries were not valid ranges, and the Bulldog was in the small size class. We fixed the entries and moved the Bulldog to medium, which raised its estimate.</li>
    </ul>
    <p>Every other change to a published number is in the <a href="/changelog/">changelog</a>.</p>`;
wr("corrections/index.html", page({ slug: "corrections", title: "Corrections Policy — PetPlanWise",
  desc: "How to report an error in a PetPlanWise cost figure, what we do with a report, and a list of corrections we have made.",
  crumb: "Corrections", h1: "Corrections policy",
  lede: "If a number on this site is wrong, we want to fix it. Here is how to tell us and what happens next.",
  body: corrBody, ld: [crumbLd("Corrections", "corrections")] }), contact);

/* ---------- 5. "How to cite" on guides that show cost tables ---------- */
const SKIP = new Set(["vet-costs-by-state", "dog-supplements", "lemonade-vs-embrace-pet-insurance", "pet-er-vs-wait-decision-guide", "cant-afford-vet-bill"]);
let cited = 0, skipped = 0, reworded = 0;
for (const d of fs.readdirSync(path.join(ROOT, "guides"))) {
  const rel = `guides/${d}/index.html`;
  if (SKIP.has(d) || !fs.existsSync(path.join(ROOT, rel))) continue;
  let html = rd(rel);
  if (!html.includes('class="cost-table"')) continue;
  if (html.includes("The cost data behind this page is free to reuse under CC BY 4.0.")) { wr(rel, html.replace("The cost data behind this page is free to reuse under CC BY 4.0.", "The calculator data this site uses is free to reuse under CC BY 4.0.")); reworded++; continue; }
  if (/data-cite-block|Cite or share this data|How to cite/.test(html)) { skipped++; continue; }
  const h1 = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1];
  if (!h1 || !/<div class="reviewer-block">/.test(html)) { console.warn("no h1/reviewer block, skipped:", rel); continue; }
  const name = h1.replace(/<[^>]+>/g, "").trim();
  // inserted lines copy the line ending of the reviewer-block line (some pages mix CRLF and LF)
  html = html.replace(/^([ \t]*)<div class="reviewer-block">(?=[^\n]*?(\r?)\n)/m, (m, ind, cr) => `${ind}<div data-cite-block style="${CITE_STYLE.replace("margin:28px 0", "margin:0 0 20px")}">
${ind}  <strong>How to cite</strong>
${ind}  <p style="margin:8px 0 0; font-size:14px; font-style:italic;">PetPlanWise, &ldquo;${name}&rdquo; — petplanwise.com/guides/${d}/</p>
${ind}  <p style="margin:8px 0 0; font-size:14px;">The calculator data this site uses is free to reuse under CC BY 4.0. <a href="/data/">Get the dataset</a>.</p>
${ind}</div>
${m}`.replace(/\n/g, cr + "\n"));
  wr(rel, html); cited++;
}

/* ---------- pointers on /about/ and /sources/ ---------- */
const POINTER = `<p>The full dataset is open: <a href="/data/">download the CSV files</a> (CC BY 4.0). Every change to a published number is logged in the <a href="/changelog/">changelog</a>. To report an error, see our <a href="/corrections/">corrections policy</a>.</p>`;
for (const [rel, anchor] of [["about/index.html", /(    <h2>Update cadence<\/h2>\r?\n    <p>[^\r\n]*<\/p>\r?\n)/], ["sources/index.html", /(    <p class="muted">Where individual numbers[^\r\n]*<\/p>\r?\n)/]]) {
  let html = rd(rel);
  if (html.includes('href="/data/"')) continue;
  const out = html.replace(anchor, m => m + "    " + POINTER + (m.endsWith("\r\n") ? "\r\n" : "\n"));
  if (out === html) throw new Error("pointer anchor not found in " + rel);
  wr(rel, out);
}

/* ---------- 6. sitemap-core.xml ---------- */
let sm = rd("sitemap-core.xml");
for (const [slug, pr] of [["data", "0.7"], ["changelog", "0.5"], ["corrections", "0.4"]]) {
  const loc = `https://petplanwise.com/${slug}/`;
  if (sm.includes(`<loc>${loc}</loc>`)) continue;
  sm = sm.replace("</urlset>", `<url>\n    <loc>${loc}</loc>\n    <lastmod>${TODAY}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>${pr}</priority>\n  </url>\n</urlset>`);
}
wr("sitemap-core.xml", sm, sm); // sitemap uses one line ending throughout, so converting the whole file is safe

console.log(`data: ${files.length} files | changelog: ${log.length} entries on ${byDate.length} dates | cite blocks added: ${cited}, reworded: ${reworded}, already present: ${skipped}`);
