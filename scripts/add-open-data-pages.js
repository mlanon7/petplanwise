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
  "insurance-ranges.csv": "Example premium levels (low, typical, high) used in the insurance-versus-savings calculator.",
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
};
const csvRows = f => rd("assets/data/csv/" + f).replace(/\0/g, "").split(/\r?\n/).filter(l => l.trim()).length - 1;
const hasSource = f => /(^|,)source_url(,|$)/.test(rd("assets/data/csv/" + f).split(/\r?\n/)[0]);
const files = Object.keys(FILES);
for (const f of files) if (!fs.existsSync(path.join(ROOT, "assets/data/csv", f))) throw new Error("missing " + f);
const unlisted = fs.readdirSync(path.join(ROOT, "assets/data/csv")).filter(f => f.endsWith(".csv") && !FILES[f] &&
  !["offers.csv", "reviewer.csv", "emergency-keys.csv", "breed-images.csv"].includes(f));
if (unlisted.length) console.warn("New CSVs not on /data/ yet (add a description):", unlisted.join(", "));

const rows = files.map(f => `        <tr><td><code>${f}</code></td><td>${FILES[f]}${hasSource(f) ? " Each row carries <code>source_url</code> and <code>last_reviewed</code>." : ""}</td><td class="num">${csvRows(f)}</td><td><a href="/assets/data/csv/${f}" download>Download</a></td></tr>`).join("\n");
const unsourced = files.filter(f => !hasSource(f)).map(f => `<code>${f}</code>`);

const dataBody = `    <h2>What the dataset is</h2>
    <p>Every cost range, multiplier and premium our calculators use lives in one of the CSV files below, along with the supplement prices from our dog supplements guide. Some guide tables state figures that are not in these files; those figures cite their own sources on the page. The site reads these same files at runtime, so a download matches what the calculators show today. Figures are U.S. planning ranges in dollars, not vet quotes.</p>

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
      <li><strong>Sourced rows.</strong> Procedure, premium, breed and supplement rows link to the source they were checked against (for example CareCredit published cost ranges, the Merck Veterinary Manual, the American Heartworm Society and NAPHIA).</li>
      <li><strong>State and city multipliers.</strong> These approximate regional differences in prices and veterinary labor costs. They are our estimates, not figures taken from a government table, and they are being re-sourced.</li>
    </ul>
    <p>${unsourced.join(", ")} do not yet carry a per-row source. We are re-checking every figure against its source; see the <a href="/changelog/">changelog</a>.</p>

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
  lede: `Download the ${files.length} CSV files our calculators run on. The data is free to reuse with credit under CC BY 4.0.`,
  body: dataBody, ld: [crumbLd("Data", "data"), dataset] }), contact);

/* ---------- 2. /changelog/ from git history ---------- */
// Reader-language rewrites keyed by commit; null = not a change to a published number.
const NOTES = {
  fce06779: null,
  "62445f6c": "Pet insurance premiums rescaled to NAPHIA's 2026 average annual premiums ($836 for dogs, $435 for cats). A typical adult dog premium rose from $62 to $70 a month, and a typical adult cat premium from $32 to $36. The insurance calculator's example premiums were updated to match. Breed and procedure rows were re-checked against their sources and their review dates moved to December 2026; no breed or procedure cost changed.",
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
const byDate = [];
for (const e of log) { const last = byDate[byDate.length - 1]; if (last && last.date === e.date) last.items.push(e.text); else byDate.push({ date: e.date, items: [e.text] }); }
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
