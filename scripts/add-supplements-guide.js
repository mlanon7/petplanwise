#!/usr/bin/env node
/* One-shot generator: /guides/dog-supplements/ — evidence-first guide to dog
   supplements. Every dollar figure on the page is read from the CSVs
   (supplements.csv for monthly costs, procedures.csv for the vet-bill
   comparison, base-costs.csv is already folded into the joint-diet row), so
   the page cannot drift from the data layer. Re-run after a CSV change.
   Also (idempotent): adds the page to sitemap-guides.xml and a one-line
   "Supplements: what the evidence says" link to the related dog guides.
   Usage: node scripts/add-supplements-guide.js */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const TODAY = "2026-12-06";
const V = "20261206i"; // current asset version on every guide; bump-cache-bust.js rewrites it later

// quote-aware CSV parser (procedures.csv has quoted names)
function parse(text) {
  const rows = [];
  let row = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n") { row.push(f); rows.push(row); row = []; f = ""; }
    else if (c !== "\r") f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const [h, ...rest] = rows;
  return rest.filter(r => r.some(Boolean)).map(r => Object.fromEntries(h.map((k, i) => [k, r[i]])));
}
const csv = f => parse(fs.readFileSync(path.join(ROOT, "assets/data/csv", f), "utf8"));

const S = {};
for (const r of csv("supplements.csv")) {
  for (const k of ["low_monthly", "typical_monthly", "high_monthly"]) r[k] = Number(r[k]);
  if (!(r.low_monthly <= r.typical_monthly && r.typical_monthly <= r.high_monthly)) throw new Error("supplements.csv " + r.key + ": low/typical/high out of order");
  if (!/^https:\/\//.test(r.source_url) || !r.last_reviewed) throw new Error("supplements.csv " + r.key + ": missing source_url or last_reviewed");
  S[r.key] = r;
}
const P = {};
for (const r of csv("procedures.csv")) P[r.key] = { low: +r.low, typical: +r.typical, high: +r.high };
for (const k of ["omega3", "glucosamine", "probiotic", "dental_chew", "joint_diet"]) if (!S[k]) throw new Error("supplements.csv missing " + k);
for (const k of ["dental_cleaning", "acl_surgery", "fho_surgery", "pain_relief"]) if (!P[k]) throw new Error("procedures.csv missing " + k);

const $ = n => "$" + Math.round(n).toLocaleString("en-US");
const range = (lo, hi) => $(lo) + "–" + $(hi);
const mo = k => range(S[k].low_monthly, S[k].high_monthly) + " a month";
const yr = k => S[k].typical_monthly * 12;
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const SUPP = ["omega3", "glucosamine", "probiotic", "dental_chew"]; // bought as supplements (the joint diet is food)
const minLow = Math.min(...SUPP.map(k => S[k].low_monthly)), maxHigh = Math.max(...SUPP.map(k => S[k].high_monthly));

const URL = "https://petplanwise.com/guides/dog-supplements/";
const TITLE = "Do Dog Supplements Work? Evidence and Monthly Cost (2026)";
const DESC = `Omega-3 has the best evidence for dog joint pain (about ${$(S.omega3.typical_monthly)} a month for a 50 lb dog). Glucosamine is not supported for pain. What dental chews and probiotics do.`;

// evidence table rows (order = page order)
const TABLE = [
  ["omega3", "Joint pain from arthritis"],
  ["joint_diet", "Joint pain from arthritis"],
  ["glucosamine", "Joint pain from arthritis"],
  ["dental_chew", "Plaque and tartar"],
  ["probiotic", "Diarrhea"],
];

const FAQ = [
  ["Does glucosamine work for dogs?",
    "Not for pain. A 2022 review of 72 trials in dogs and cats found no pain-relief effect from glucosamine and chondroitin and said they should no longer be recommended for arthritis pain. Many owners still buy them; ask your vet before paying " + mo("glucosamine") + "."],
  ["What is the best supplement for a dog's joints?",
    "Omega-3 fatty acids (EPA and DHA from fish oil) have the best evidence for arthritis pain in dogs, either as a supplement or in an omega-3-enriched joint diet. For a 50 lb dog a fish oil supplement runs about " + mo("omega3") + " at the label dose. It eases pain; it does not cure arthritis."],
  ["Do dog dental chews work?",
    "Chews with the VOHC Seal of Acceptance have passed a review of plaque or tartar data. A daily VOHC-accepted chew costs about " + mo("dental_chew") + " for a 50 lb dog. Chews slow buildup; they do not replace a dental cleaning under anesthesia."],
  ["Do probiotics help dogs with diarrhea?",
    "The evidence is modest in dogs. In a shelter trial of the SF68 probiotic (sold as FortiFlora), fewer cats had diarrhea lasting 2 or more days (7.4% vs 20.7%), but there was no difference in dogs, where diarrhea was rare in both groups. Ask your vet whether it fits your dog's case."],
  ["Are dog supplements regulated by the FDA?",
    "There is no \"dietary supplement\" category for animals. The FDA regulates these products as animal food or new animal drugs, depending on intended use. A NASC Quality Seal means the maker passed a quality audit, not that the product works."],
];

const SOURCES = [
  ["https://pmc.ncbi.nlm.nih.gov/articles/PMC9499673/", "Barbeau-Gregoire M, et al. A 2022 systematic review and meta-analysis of enriched therapeutic diets and nutraceuticals in canine and feline osteoarthritis. Int J Mol Sci 23(18):10384"],
  ["https://vetsrev.nottingham.ac.uk/bibliography/vandeweerd_systematic_2012.html", "Vandeweerd JM, et al. Systematic review of efficacy of nutraceuticals to alleviate clinical signs of osteoarthritis. J Vet Intern Med 2012;26(3):448-456"],
  ["https://academic.oup.com/jvim/article/25/4/856/8451166", "Bybee SN, Scorza AV, Lappin MR. Effect of the probiotic Enterococcus faecium SF68 on presence of diarrhea in cats and dogs housed in an animal shelter. J Vet Intern Med 2011;25(4):856"],
  ["https://vohc.org/accepted-products", "Veterinary Oral Health Council — VOHC Accepted Products"],
  ["https://www.fda.gov/animal-veterinary/products/animal-foods-feeds", "FDA Center for Veterinary Medicine — Animal Foods &amp; Feeds (DSHEA does not apply to animal products)"],
  ["https://nasc.cc/nasc-seal/", "National Animal Supplement Council — NASC Quality Seal"],
  ["https://vcahospitals.com/know-your-pet/fish-oil", "VCA Animal Hospitals — Fish Oil (side effects, interactions)"],
  ["https://www.fda.gov/consumers/consumer-updates/paws-xylitol-its-dangerous-dogs", "FDA — Paws Off Xylitol; It's Dangerous for Dogs"],
];
// monthly-cost sources: every retailer page in supplements.csv (source_url, second_source_url, and URLs inside dose_basis)
for (const r of Object.values(S)) {
  const urls = [r.source_url, r.second_source_url, ...(r.dose_basis.match(/https:\/\/[^\s);,]+/g) || [])].filter(Boolean);
  for (const u of new Set(urls)) SOURCES.push([esc(u), "Price source, " + esc(r.name) + " (checked " + r.last_reviewed + "): " + u.replace(/^https:\/\/(www\.)?([^/]+).*/, "$2")]);
}

const tableRows = TABLE.map(([k, use]) => {
  const r = S[k];
  return `<tr><td>${esc(r.name)}</td><td>${use}</td><td>${esc(r.evidence_level)}</td><td class="num">${$(r.typical_monthly)}</td><td class="num">${range(r.low_monthly, r.high_monthly)}</td></tr>`;
}).join("");

const faqHtml = FAQ.map(([q, a]) => `      <details><summary>${q}</summary><p>${a}</p></details>`).join("\n");
const ld = (o) => `  <script type="application/ld+json">${JSON.stringify(o)}</script>`;
const breadcrumbLd = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
  { "@type": "ListItem", position: 1, name: "Home", item: "https://petplanwise.com/" },
  { "@type": "ListItem", position: 2, name: "Guides", item: "https://petplanwise.com/guides/" },
  { "@type": "ListItem", position: 3, name: "Do dog supplements work?", item: URL }] };
const faqLd = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) };
const articleLd = { "@context": "https://schema.org", "@type": "Article", headline: TITLE, datePublished: TODAY, dateModified: TODAY,
  author: { "@type": "Organization", name: "PetPlanWise Editorial", url: "https://petplanwise.com/about/" },
  publisher: { "@type": "Organization", name: "PetPlanWise", url: "https://petplanwise.com/", logo: { "@type": "ImageObject", url: "https://petplanwise.com/assets/og-image.png" } },
  mainEntityOfPage: URL, image: "https://petplanwise.com/assets/og-image.png" };

const omegaYear = yr("omega3"), dentalYear = yr("dental_chew");
const html = require("./sync-guide-sources").syncPage("dog-supplements", `<!doctype html>
<html lang="en">
<head>
<script data-theme-init>(function(){try{document.documentElement.setAttribute("data-theme",localStorage.getItem("ppw-theme")==="dark"?"dark":"light");}catch(e){}})();</script>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${TITLE}</title>
  <meta name="description" content="${DESC}" />
  <meta property="og:description" content="${DESC}" />
  <meta property="og:title" content="${TITLE}" />
  <link rel="canonical" href="${URL}" />
<meta property="og:site_name" content="PetPlanWise" />
  <meta property="og:url" content="${URL}" />
  <meta property="og:image" content="https://petplanwise.com/assets/og-image.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:type" content="website" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:image" content="https://petplanwise.com/assets/og-image.png" />
  <meta name="twitter:title" content="${TITLE}" />
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' rx='20' fill='%230F766E'/%3E%3Ctext x='50' y='66' font-family='system-ui,sans-serif' font-weight='700' font-size='58' fill='white' text-anchor='middle'%3E%24%3C/text%3E%3C/svg%3E" />

  <link rel="preconnect" href="https://fonts.googleapis.com" data-ppw-inter>
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin data-ppw-inter>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" data-ppw-inter>
  <link rel="stylesheet" href="/assets/css/site.css?v=${V}" />
  <script src="/assets/data/csv-loader-${V}.js" defer></script>
  <script src="/assets/js/layout-${V}.js" defer></script>
  <script src="/assets/js/calculator-${V}.js" defer></script>
${ld(breadcrumbLd)}
${ld(faqLd)}
${ld(articleLd)}
</head>
<body>
<div id="site-header"></div>
<main>
  <div class="container"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>›</span><a href="/guides/">Guides</a><span>›</span>Do dog supplements work?</nav></div>
  <section style="padding: 24px 0 12px;"><div class="container">
    <h1>Do dog supplements work?</h1>
      <p class="last-updated-stamp last-updated-static">Last updated: <strong>December 2026</strong> · <a href="/about/">Methodology</a> · <a href="/sources/">Sources</a></p>
    <p class="lede prose">Some do. <strong>Omega-3 fish oil</strong> has the best evidence for arthritis pain in dogs. <strong>Glucosamine</strong> is widely sold as a joint supplement, but trials do not support it for pain relief. <strong>VOHC-accepted dental chews</strong> slow plaque and tartar. <strong>Probiotics</strong> help most in cats; in dogs the evidence is modest. For a 50 lb dog, a supplement costs about ${range(minLow, maxHigh)} a month.</p>
  </div></section>

  <section><div class="container prose">
    <h2>The evidence at a glance</h2>
    <table class="cost-table"><thead><tr><th>Supplement</th><th>Used for</th><th>Evidence</th><th class="num">Typical / month</th><th class="num">Range / month</th></tr></thead><tbody>${tableRows}</tbody></table>
    <p class="muted" style="font-size:14px;">Monthly cost for a 50 lb dog at the label dose, from retailer prices checked ${S.omega3.last_reviewed}. Low and high are different products or pack prices, not quotes. The joint diet row is the extra cost over regular food.</p>

    <h2>Omega-3 fish oil (EPA and DHA)</h2>
    <p>This is the supplement with the strongest evidence. A 2012 systematic review rated the evidence low for every joint nutraceutical it looked at, except omega-3 in dogs. A 2022 review of 72 trials found clear pain relief from both omega-3-enriched diets and omega-3 supplements, with the supplements showing the largest effect.</p>
    <p>It eases arthritis pain. It does not rebuild cartilage or cure the disease. Dose by your dog's weight and by the EPA and DHA content on the label, not by the bottle size. Typical cost for a 50 lb dog: <strong>${$(S.omega3.typical_monthly)} a month</strong> (${mo("omega3")}). That range is the label dose, which is set for skin and coat. The dose your vet sets for arthritis can be higher and cost more.</p>

    <h2>Glucosamine and chondroitin</h2>
    <p>These are widely sold as joint supplements, and the evidence for pain relief is poor. The 2022 review found a marked lack of effect on pain and concluded they should no longer be recommended for arthritis pain in dogs and cats.</p>
    <p>Many joint chews combine glucosamine with other ingredients, including omega-3. If you want the omega-3, buy omega-3. A glucosamine chew for a 50 lb dog runs ${mo("glucosamine")}; the high end is the double dose most labels give for the first 4 to 6 weeks.</p>

    <h2>Green-lipped mussel, collagen, turmeric and CBD</h2>
    <ul>
      <li><strong>Green-lipped mussel</strong> contains omega-3. The 2022 review counted it with the omega-3 products and gave it no separate verdict.</li>
      <li><strong>Collagen</strong>: weak effect in a small number of low-quality trials.</li>
      <li><strong>Turmeric</strong>: results conflicted.</li>
      <li><strong>CBD</strong>: some pain relief in dogs, with less and lower-quality evidence than omega-3. State rules on selling and prescribing CBD for pets vary. Ask your vet first.</li>
    </ul>

    <h2>Joint diets</h2>
    <p>Prescription joint diets add omega-3 and other ingredients to the food itself. In the 2022 review, omega-3-enriched diets gave clear pain relief, though less on average than omega-3 supplements. For a 50 lb dog, a prescription joint diet adds about <strong>${$(S.joint_diet.typical_monthly)} a month</strong> over typical regular food (${mo("joint_diet")}, depending on what you feed now). It needs your vet's approval.</p>

    <h2>Dental chews</h2>
    <p>The Veterinary Oral Health Council (VOHC) reviews a maker's plaque and tartar data. Products that meet its standard carry the VOHC Seal of Acceptance. The list includes chews, diets, water additives and toothbrushes, and says whether each product is accepted for plaque, tartar or both.</p>
    <p>A daily VOHC-accepted chew for a 50 lb dog costs about <strong>${$(S.dental_chew.typical_monthly)} a month</strong> (${mo("dental_chew")}). Daily brushing still works best. Neither replaces a dental cleaning under anesthesia once tartar and gum disease are present. See <a href="/guides/dog-dental-cleaning-cost/">dog dental cleaning cost</a>.</p>

    <h2>Probiotics</h2>
    <p>The best-known trial used <em>Enterococcus faecium</em> SF68, sold as FortiFlora. In an animal shelter, fewer cats on SF68 had diarrhea lasting 2 days or more: 7.4%, against 20.7% on placebo. In dogs there was no difference, because diarrhea was rare in both groups.</p>
    <p>So the evidence is stronger in cats. For dogs, the benefit is modest and depends on the cause of the diarrhea; ask your vet. One sachet a day costs about <strong>${$(S.probiotic.typical_monthly)} a month</strong> (${mo("probiotic")}) at any body weight.</p>

    <h2>Cheaper than a vet bill?</h2>
    <p>Supplements are cheaper than most procedures, but they are not a substitute for them, and none of these products has been shown to prevent the bills below.</p>
    <table class="cost-table"><thead><tr><th>Item</th><th class="num">Typical cost</th></tr></thead><tbody>
      <tr><td>A year of omega-3 fish oil (50 lb dog)</td><td class="num">${$(omegaYear)}</td></tr>
      <tr><td>A year of daily dental chews (50 lb dog)</td><td class="num">${$(dentalYear)}</td></tr>
      <tr><td>One prescription pain medication (carprofen)</td><td class="num">${$(P.pain_relief.typical)}</td></tr>
      <tr><td>Dental cleaning under anesthesia</td><td class="num">${$(P.dental_cleaning.typical)} (${range(P.dental_cleaning.low, P.dental_cleaning.high)})</td></tr>
      <tr><td>Hip surgery, FHO (per hip)</td><td class="num">${$(P.fho_surgery.typical)} (${range(P.fho_surgery.low, P.fho_surgery.high)})</td></tr>
      <tr><td>ACL/CCL surgery</td><td class="num">${$(P.acl_surgery.typical)} (${range(P.acl_surgery.low, P.acl_surgery.high)})</td></tr>
    </tbody></table>
    <ul>
      <li><strong>Joints.</strong> Omega-3 can reduce arthritis pain and may let some dogs manage on less pain medication; that is a decision for your vet. It will not prevent a torn cruciate ligament or hip dysplasia. See <a href="/guides/dog-acl-surgery-cost/">ACL surgery cost</a> and <a href="/guides/dog-hip-dysplasia-surgery-cost/">hip dysplasia surgery cost</a>.</li>
      <li><strong>Teeth.</strong> A year of daily chews costs about as much as one cleaning. Chews may stretch the time between cleanings; they do not remove tartar that is already there.</li>
    </ul>

    <h2>Safety</h2>
    <ul>
      <li><strong>Omega-3</strong> can cause stomach upset and diarrhea. It can affect blood clotting, so use care with dogs that have clotting disorders, take blood thinners or NSAID pain medication, or have a history of pancreatitis.</li>
      <li><strong>Never give human joint products or chewable vitamins</strong> without checking the label for xylitol. It can cause a dangerous drop in blood sugar in dogs.</li>
      <li><strong>Tell your vet about every supplement</strong>, especially if your dog takes NSAIDs or other daily medication, or is due for surgery.</li>
    </ul>

    <h2>How to choose a product</h2>
    <ul>
      <li><strong>Dental products:</strong> look for the VOHC Seal, and check it is accepted for plaque, tartar or both.</li>
      <li><strong>NASC Quality Seal:</strong> the maker passed an independent audit of its manufacturing, labeling and adverse-event reporting. It is a quality check. It does not show that the product works.</li>
      <li><strong>No FDA review:</strong> there is no "dietary supplement" category for animals. The FDA regulates these products as animal food or new animal drugs, depending on intended use. Claims on the label are the maker's.</li>
      <li><strong>Dose by weight:</strong> follow the label band for your dog's weight. For fish oil, compare EPA and DHA per dose, not bottle size.</li>
      <li><strong>Ask your vet</strong> which supplement, if any, fits your dog's diagnosis, and for a dose. Your vet can also tell you whether a prescription diet makes more sense than a supplement.</li>
    </ul>

<!-- calc-cta -->
    <div class="card" data-calc-cta="dog" style="max-width:var(--readw);margin:20px 0;">
      <h2 style="font-size:18px;margin:0 0 8px;">Estimate your own cost</h2>
      <p style="margin:0 0 12px;">See your dog's yearly cost, including health care, as a low, typical, and high range adjusted for your state. Free, no sign-up. Results are planning ranges, not a vet quote.</p>
      <p style="margin:0;"><a class="btn btn-primary" href="/dog-cost-calculator/">Open the dog cost calculator</a></p>
      <p class="note" style="margin:12px 0 0;">Have a vet estimate in hand? Try the <a href="/vet-bill-calculator/">vet bill calculator</a>.</p>
    </div>
<!-- /calc-cta -->
  </div></section>

<section><div class="container"><p class="affiliate-disclosure-above"><strong>Note:</strong> This button opens our own analysis. If a paid partner link ever appears here, it will be labeled "Paid link" and this note will say how we are paid. <a href="/affiliate-disclosure/">Policy</a>.</p><div class="affiliate" data-offer-slot="retail">
<div><span class="affiliate-tag">Editorial</span><h3>Dog supplement supplies</h3><p>For a 50 lb dog, each supplement on this page costs ${range(minLow, maxHigh)} a month. Budget it with the rest of your dog's costs.</p></div>
<a class="btn" href="/dog-cost-calculator/">Budget the monthly cost</a>
</div></div></section>

  <section><div class="container prose">
    <h2>Related dog cost guides</h2>
    <ul>
      <li><a href="/guides/dog-acl-surgery-cost/">Dog ACL/CCL surgery cost</a> — the most common orthopedic surgery in dogs.</li>
      <li><a href="/guides/dog-hip-dysplasia-surgery-cost/">Dog hip dysplasia surgery cost</a> — FHO and total hip replacement compared.</li>
      <li><a href="/guides/dog-dental-cleaning-cost/">Dog dental cleaning cost</a> — what a cleaning under anesthesia costs.</li>
      <li><a href="/guides/senior-dog-cost/">Senior dog cost</a> — where joint and dental costs usually start.</li>
      <li><a href="/guides/average-cost-of-owning-a-dog/">Average cost of owning a dog</a> — the full yearly budget.</li>
    </ul>
  </div></section>

  <section><div class="container">
    <h2>FAQ</h2>
    <div class="faq" style="max-width: var(--readw)">
${faqHtml}
    </div>
  </div></section>


  <!-- reviewer-block-moved -->
  <section><div class="container" style="padding: 12px 0 8px;">
    <div class="reviewer-block">
        <span class="avatar" aria-hidden="true">PC</span>
        <div>
          <div class="who">Fact-checked by PetPlanWise Editorial</div><div class="who-meta" style="font-size:12px;color:var(--muted, #6B7280);font-weight:400;margin-top:2px;">Evidence summarized from published systematic reviews and trials. Prices come from the sources listed on this page and our <a href="/data/">open cost tables</a>. <a href="/editorial-standards/">How we check them</a>. No individual veterinarian endorsement. Not veterinary advice: ask your vet before starting any supplement.</div>
          <div class="meta">Cost data reviewed December 2026 · <a href="/changelog/">what changed</a></div>
        </div>
      </div>
  </div></section>

<section><div class="container sources">
    <h2>Sources</h2>
    <ul>
${SOURCES.map(([u, t]) => `      <li><a href="${u}"${u.startsWith("http") ? ' rel="noopener" target="_blank"' : ""}>${t}</a></li>`).join("\n")}
    </ul>
  </div></section>
</main>
<div id="site-footer"></div>
</body>
</html>
`);

// self-checks
if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(html)) throw new Error("emoji in output");
if ((html.match(/data-offer-slot="retail"/g) || []).length !== 1 || !/<h3>[^<]*supplies[^<]*<\/h3>/i.test(html)) throw new Error("retail slot malformed");
if (/<a class="btn" href="https?:/.test(html)) throw new Error("offer slot default must be an internal link");
const title = html.match(/<title>([^<]*)<\/title>/)[1];
if (title.length < 50 || title.length > 62) throw new Error("title length " + title.length);
for (const m of html.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g)) JSON.parse(m[1]);

const out = path.join(ROOT, "guides/dog-supplements/index.html");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log("wrote", path.relative(ROOT, out), html.length, "bytes");

// sitemap-guides.xml
const smPath = path.join(ROOT, "sitemap-guides.xml");
let sm = fs.readFileSync(smPath, "utf8");
if (!sm.includes("<loc>" + URL + "</loc>")) {
  sm = sm.replace("</urlset>", `<url>\n    <loc>${URL}</loc>\n    <lastmod>${TODAY}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.7</priority>\n  </url>\n</urlset>`);
  fs.writeFileSync(smPath, sm);
  console.log("sitemap-guides.xml: added");
} else console.log("sitemap-guides.xml: already listed");

// one-line link from the related dog guides that exist
const LINE = '<p><a href="/guides/dog-supplements/">Supplements: what the evidence says</a> — omega-3, glucosamine, dental chews and probiotics, with monthly costs.</p>';
const LINKS = [
  ["guides/dog-acl-surgery-cost/index.html", /(\n)([ \t]*)(<h2>Insurance fit<\/h2>)/],
  ["guides/dog-hip-dysplasia-surgery-cost/index.html", /(\n)([ \t]*)(<h2>Related dog cost guides<\/h2>)/],
  ["guides/dog-dental-cleaning-cost/index.html", /(\n)([ \t]*)(<h2>Ways to save<\/h2>[\s\S]*?<\/ul>)/],
];
for (const [rel, re] of LINKS) {
  const f = path.join(ROOT, rel);
  if (!fs.existsSync(f)) { console.log("skip (missing)", rel); continue; }
  let s = fs.readFileSync(f, "utf8");
  if (s.includes('href="/guides/dog-supplements/"')) { console.log("link already in", rel); continue; }
  if (!re.test(s)) throw new Error("anchor not found in " + rel);
  const NL = s.includes("\r\n") ? "\r\n" : "\n"; // keep the file's own line endings
  s = rel.includes("dental")
    ? s.replace(re, (m, nl, ind, a) => nl + ind + a + NL + ind + LINE)
    : s.replace(re, (m, nl, ind, a) => nl + ind + LINE + NL + NL + ind + a);
  fs.writeFileSync(f, s);
  console.log("link added to", rel);
}

// /guides/ hub: a card in "Diagnostics & chronic care" plus an ItemList entry (idempotent)
{
  const hubPath = path.join(ROOT, "guides/index.html");
  let hub = fs.readFileSync(hubPath, "utf8");
  if (hub.includes('href="/guides/dog-supplements/"')) console.log("hub: already linked");
  else {
    const cardRe = /(<a class="card card-link" href="\/guides\/dog-allergy-testing-cost\/">[^\n]*?<\/a>)(\r?\n)/;
    const lastRe = /("position": (\d+),\s*"name": "[^"]*",\s*"url": "[^"]*"\s*\})(\s*\]\s*\}\s*<\/script>)/;
    if (!cardRe.test(hub) || !lastRe.test(hub)) throw new Error("hub anchors not found");
    hub = hub.replace(cardRe, (m, a, nl) => a + nl + '<a class="card card-link" href="/guides/dog-supplements/"><h3>Dog supplements</h3><p class="muted">What works, and the monthly cost.</p></a>' + nl);
    hub = hub.replace(lastRe, (m, a, n, tail) => {
      const nl = hub.includes("\r\n") ? "\r\n" : "\n";
      return a + "," + nl + '    {' + nl + '      "@type": "ListItem",' + nl + '      "position": ' + (+n + 1) + ',' + nl + '      "name": "Dog supplements",' + nl + '      "url": "' + URL + '"' + nl + '    }' + tail;
    });
    for (const m of hub.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(m[1]); // fail loudly if the edit broke the hub's JSON-LD
    fs.writeFileSync(hubPath, hub);
    console.log("hub: card + ItemList entry added");
  }
}
