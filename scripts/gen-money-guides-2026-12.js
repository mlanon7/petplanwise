#!/usr/bin/env node
/* Builds two guides on the same template as guides/affordable-vet-near-me/:
     /guides/is-pet-insurance-worth-it/
     /guides/cant-afford-vet-bill/
   Each FAQ is written once (HTML) and feeds both the visible <details> and the
   FAQPage JSON-LD (tags stripped), so the two can't drift. Premium figures are
   read from insurance-monthly-premium.csv, not typed in.
   Re-running overwrites both pages.  Usage: node scripts/gen-money-guides-2026-12.js */
"use strict";
// 2026-12-08: the live pages were edited after generation (estimate labels, cite block, disclosure
// wording). Re-running would revert those edits, so this refuses to run without --force.
if (!process.argv.includes("--force")) { console.error("Superseded: edit the live pages. Pass --force only after porting their later edits here."); process.exit(1); }
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
// asset version: the current one, from bump-cache-bust.js (a literal here went stale at the next bump)
const V = fs.readFileSync(path.join(__dirname, "bump-cache-bust.js"), "utf8").match(/const NEW_V = "(\w+)"/)[1];
const DATE = "2026-12-06";

// ---- premiums from the CSV (single source of truth) ----
const P = {};
fs.readFileSync(path.join(ROOT, "assets/data/csv/insurance-monthly-premium.csv"), "utf8").trim().split(/\r?\n/).slice(1)
  .forEach(l => { const [sp, st, lo, ty, hi] = l.split(","); P[sp + "-" + st] = { lo: +lo, ty: +ty, hi: +hi }; });
const $ = n => "$" + Math.round(n).toLocaleString("en-US");
const rng = k => $(P[k].lo) + "–" + $(P[k].hi);
const dA = P["dog-adult"], cA = P["cat-adult"];
// procedure prices quoted in the copy, from procedures.csv (key, name, low, typical, high)
const PR = {};
fs.readFileSync(path.join(ROOT, "assets/data/csv/procedures.csv"), "utf8").trim().split(/\r?\n/).slice(1)
  .forEach(l => { const m = l.match(/^([^,]+),(?:"[^"]*"|[^,]*),(\d+),(\d+),(\d+),/); if (m) PR[m[1]] = { lo: +m[2], ty: +m[3], hi: +m[4] }; });
const prng = k => $(PR[k].lo) + "–" + $(PR[k].hi);
// what the owner pays on a covered bill with a $500 deductible and 80% reimbursement
const insured = k => $(500 + (PR[k].ty - 500) * 0.2);
// Break-even: yearly covered bills at which an 80% / $500-deductible policy pays back its premiums.
const breakEven = m => Math.round((500 + (m * 12) / 0.8) / 50) * 50;
// Lifetime premium at typical rates, split into phases the way the calculator engine does
// (1 young year, senior = 20% of life clamped 2-4, rest adult), over life-expectancy.csv years
// (medium dog, indoor cat).
const LIFE = {};
fs.readFileSync(path.join(ROOT, "assets/data/csv/life-expectancy.csv"), "utf8").trim().split(/\r?\n/).slice(1)
  .forEach(l => { const [sp, g, y] = l.split(","); LIFE[sp + "-" + g] = +y; });
const life = (young, adult, senior, years) => { const sy = Math.min(4, Math.max(2, Math.round(years * 0.2))), ay = Math.max(1, years - 1 - sy);
  return Math.round((young.ty + adult.ty * ay + senior.ty * sy) * 12 / 500) * 500; };
const dogYears = LIFE["dog-medium"], catYears = LIFE["cat-indoor"];
const dogLife = life(P["dog-puppy"], dA, P["dog-senior"], dogYears);
const catLife = life(P["cat-kitten"], cA, P["cat-senior"], catYears);
console.assert(breakEven(dA.ty) > 1000 && dogLife > 8000, "sanity");

const strip = h => h.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&");

function page(g) {
  const url = "https://petplanwise.com/guides/" + g.slug + "/";
  const ld = o => '  <script type="application/ld+json">' + JSON.stringify(o) + "</script>";
  const faqLd = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: g.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: strip(a) } })) };
  return `<!doctype html>
<html lang="en">
<head>
<script data-theme-init>(function(){try{document.documentElement.setAttribute("data-theme",localStorage.getItem("ppw-theme")==="dark"?"dark":"light");}catch(e){}})();</script>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${g.title}</title>
  <meta name="description" content="${g.desc}" />
  <meta name="robots" content="index,follow" />
  <meta property="og:description" content="${g.desc}" />
  <meta property="og:title" content="${g.title}" />
  <link rel="canonical" href="${url}" />
<meta property="og:site_name" content="PetPlanWise" />
  <meta property="og:url" content="${url}" />
  <meta property="og:image" content="https://petplanwise.com/assets/og-image.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:type" content="website" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:image" content="https://petplanwise.com/assets/og-image.png" />
  <meta name="twitter:title" content="${g.title}" />
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' rx='20' fill='%230F766E'/%3E%3Ctext x='50' y='66' font-family='system-ui,sans-serif' font-weight='700' font-size='58' fill='white' text-anchor='middle'%3E%24%3C/text%3E%3C/svg%3E" />

  <link rel="preconnect" href="https://fonts.googleapis.com" data-ppw-inter>
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin data-ppw-inter>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" data-ppw-inter>
  <link rel="stylesheet" href="/assets/css/site.css?v=${V}" />
  <script src="/assets/data/csv-loader-${V}.js" defer></script>
  <script src="/assets/js/layout-${V}.js" defer></script>
  <script src="/assets/js/calculator-${V}.js" defer></script>
${ld({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
  { "@type": "ListItem", position: 1, name: "Home", item: "https://petplanwise.com/" },
  { "@type": "ListItem", position: 2, name: "Guides", item: "https://petplanwise.com/guides/" },
  { "@type": "ListItem", position: 3, name: g.crumb, item: url }] })}
${ld(faqLd)}
${ld({ "@context": "https://schema.org", "@type": "Article", headline: g.title, datePublished: DATE, dateModified: DATE,
  author: { "@type": "Organization", name: "PetPlanWise Editorial", url: "https://petplanwise.com/about/" },
  publisher: { "@type": "Organization", name: "PetPlanWise", url: "https://petplanwise.com/", logo: { "@type": "ImageObject", url: "https://petplanwise.com/assets/og-image.png" } },
  mainEntityOfPage: url, image: "https://petplanwise.com/assets/og-image.png" })}
</head>
<body>
<div id="site-header"></div>
<main>
  <div class="container"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>›</span><a href="/guides/">Guides</a><span>›</span>${g.crumb}</nav></div>
  <section style="padding: 24px 0 12px;"><div class="container">
    <h1>${g.h1}</h1>
      <p class="last-updated-stamp last-updated-static">Last updated: <strong>December 2026</strong> · <a href="/about/">Methodology</a> · <a href="/sources/">Sources</a></p>
    <p class="lede prose">${g.lede}</p>
  </div></section>
  <section style="padding-top: 0;"><div class="container"><div data-calculator="vet-bill" data-species="dog" data-preset="${g.preset}"></div></div></section>

  <section><div class="container prose">
${g.body.trim()}
  </div></section>
${g.offer || ""}
  <section><div class="container">
    <h2>FAQ</h2>
    <div class="faq" style="max-width: var(--readw)">
${g.faq.map(([q, a]) => `      <details><summary>${q}</summary><p>${a}</p></details>`).join("\n")}
    </div>
  </div></section>


  <!-- reviewer-block-moved -->
  <section><div class="container" style="padding: 12px 0 8px;">
    <div class="reviewer-block">
        <span class="avatar" aria-hidden="true">PC</span>
        <div>
          <div class="who">Fact-checked by PetPlanWise Editorial</div><div class="who-meta" style="font-size:12px;color:var(--muted, #6B7280);font-weight:400;margin-top:2px;">Prices come from the sources listed on this page and our <a href="/data/">open cost tables</a>. <a href="/editorial-standards/">How we check them</a>. No individual veterinarian endorsement.</div>
          <div class="meta">Cost data reviewed December 2026 · <a href="/changelog/">what changed</a></div>
        </div>
      </div>
  </div></section>

<!-- related-guides -->
    <section><div class="container">
      <h2 class="related-h">Related cost guides</h2>
      <ul class="related-list">
${g.pills.map(([href, t]) => `        <li><a href="${href}">${t}</a></li>`).join("\n")}
      </ul>
    </div></section>
<!-- /related-guides -->
<section><div class="container sources">
    <h2>Sources</h2>
    <ul>
${g.sources.map(([href, t]) => `      <li><a href="${href}" rel="noopener" target="_blank">${t}</a></li>`).join("\n")}
    </ul>
    <p class="muted" style="font-size:14px;">${g.foot}</p>
  </div></section>
</main>
<div id="site-footer"></div>
</body>
</html>
`;
}

const premRow = (label, k) => `<tr><td>${label}</td><td class="num">${$(P[k].lo)}</td><td class="num">${$(P[k].ty)}</td><td class="num">${$(P[k].hi)}</td></tr>`;

const INS = {
  slug: "is-pet-insurance-worth-it",
  title: "Is Pet Insurance Worth It? Costs and Break-Even Math (2026)",
  desc: `Pet insurance averages about ${$(dA.ty)}/month for dogs and ${$(cA.ty)}/month for cats. When it pays back, when it doesn't, and what policies exclude.`,
  crumb: "Is pet insurance worth it?",
  h1: "Is pet insurance worth it? What it costs and when it pays back",
  preset: "emergency_exam,xray,foreign_object",
  lede: `Pet insurance costs about <strong>${$(dA.ty)} a month for an adult dog</strong> and <strong>${$(cA.ty)} a month for an adult cat</strong> (NAPHIA's 2026 report puts the average accident-and-illness premium at $836 a year for dogs and $435 for cats). For most owners it does not lower the average lifetime cost of a pet. What it buys is protection from the one large bill, such as a $3,000–$8,000 surgery, that would otherwise go on a credit card. It is worth it if a bill that size would strain your budget, and less useful if you could pay it from savings. These are planning figures, not a quote; prices vary by insurer, breed, age and ZIP code.`,
  body: `
    <h2>What pet insurance costs</h2>
    <p>Typical monthly premiums for an accident-and-illness policy, by life stage. Premiums rise with age, so the price you see for a puppy is not the price you will pay at age ten.</p>
    <table class="cost-table"><thead><tr><th>Pet and age</th><th class="num">Low</th><th class="num">Typical</th><th class="num">High</th></tr></thead><tbody>
      ${premRow("Puppy (under 1)", "dog-puppy")}
      ${premRow("Adult dog", "dog-adult")}
      ${premRow("Senior dog", "dog-senior")}
      ${premRow("Kitten (under 1)", "cat-kitten")}
      ${premRow("Adult cat", "cat-adult")}
      ${premRow("Senior cat", "cat-senior")}
    </tbody></table>
    <p class="muted" style="font-size:14px;">Monthly premiums, accident-and-illness coverage, aligned to NAPHIA's 2026 State of the Industry averages (checked December 2026). Large and giant breeds, flat-faced breeds and big-city ZIP codes price toward the high end. Accident-only plans cost less and cover much less.</p>

    <h2>The three numbers that set your price</h2>
    <ul>
      <li><strong>Annual deductible.</strong> What you pay each year before the policy pays anything, usually between $100 and $1,000. A higher deductible lowers the premium.</li>
      <li><strong>Reimbursement rate.</strong> The share of each covered bill the insurer pays after the deductible, usually 70%, 80% or 90%.</li>
      <li><strong>Annual limit.</strong> The most the policy pays in a year, from about $5,000 to unlimited. A low limit can run out in a single surgery.</li>
    </ul>
    <p>Most insurers reimburse you after you pay the clinic, so you still need to cover the bill up front and wait for the claim.</p>

    <h2>The break-even math</h2>
    <p>Take a typical adult dog policy at ${$(dA.ty)} a month (${$(dA.ty * 12)} a year) with a $500 deductible and 80% reimbursement. The policy pays back its premiums in any year with about <strong>${$(breakEven(dA.ty))} or more</strong> of covered vet bills. For an adult cat at ${$(cA.ty)} a month, the break-even is about <strong>${$(breakEven(cA.ty))}</strong>.</p>
    <p>A healthy pet with only routine care never gets there, because routine exams and vaccines are not covered by an accident-and-illness policy. One emergency usually does:</p>
    <table class="cost-table"><thead><tr><th>Bill</th><th class="num">Without insurance</th><th class="num">With insurance*</th></tr></thead><tbody>
      <tr><td>Foreign object surgery (typical)</td><td class="num">${$(PR.foreign_object.ty)}</td><td class="num">${insured("foreign_object")}</td></tr>
      <tr><td>Bloat / GDV surgery (typical)</td><td class="num">${$(PR.bloat_gdv.ty)}</td><td class="num">${insured("bloat_gdv")}</td></tr>
      <tr><td>Cat urinary blockage (typical)</td><td class="num">${$(PR.urinary_blockage.ty)}</td><td class="num">${insured("urinary_blockage")}</td></tr>
      <tr><td>Routine exam and vaccines</td><td class="num">$200</td><td class="num">$200 (not covered)</td></tr>
    </tbody></table>
    <p class="muted" style="font-size:14px;">*$500 deductible not yet met, then 80% reimbursement, condition not pre-existing. Premiums are on top. Procedure costs are the typical figures in our <a href="/vet-bill-calculator/">vet bill calculator</a>.</p>
    <p>Over a whole life the premiums add up. At typical rates, a dog's premiums total roughly <strong>${$(dogLife)}</strong> over ${dogYears} years and a cat's roughly <strong>${$(catLife)}</strong> over ${catYears}, because senior premiums are much higher. Run your own numbers, including the bill you are worried about, in the <a href="/pet-insurance-vs-savings/">pet insurance vs. savings calculator</a>.</p>

    <h2>When pet insurance is worth it</h2>
    <ul>
      <li>A $3,000–$5,000 bill would go on a credit card or force a hard choice about treatment.</li>
      <li>You do not yet have an emergency fund of about $3,000 for a dog or $2,000 for a cat.</li>
      <li>Your pet is young and healthy. Enrolling before any condition appears is the only way to keep it covered later.</li>
      <li>Your breed is prone to costly conditions, such as hip dysplasia, cruciate tears, spinal disc disease or airway problems. Each <a href="/breeds/">breed page</a> lists the usual cost drivers.</li>
      <li>You would choose specialist or surgical treatment if it came to that.</li>
    </ul>

    <h2>When it often isn't</h2>
    <ul>
      <li>You could pay a $5,000–$10,000 bill from savings without hardship. Putting the premium into a dedicated account is self-insurance.</li>
      <li>Your pet is a senior with existing conditions. Premiums are highest and the conditions you most expect to treat are excluded.</li>
      <li>You would not pursue expensive treatment in any case.</li>
      <li>You mainly want help with routine costs. A wellness add-on usually returns about what it costs.</li>
    </ul>

    <h2>What pet insurance does not cover</h2>
    <ul>
      <li><strong>Pre-existing conditions.</strong> Anything with signs or symptoms before coverage starts or during the waiting period is generally excluded. Some insurers will cover a curable condition again after a symptom-free period; read the policy's definition.</li>
      <li><strong>Waiting periods.</strong> Coverage starts after a short wait, often a few days for accidents and about two weeks for illness, and longer at some insurers for cruciate and hip conditions.</li>
      <li><strong>Routine and preventive care.</strong> Exams, vaccines, dental cleanings and flea and heartworm prevention are excluded unless you buy a wellness add-on. Under the NAIC model law, wellness programs are not insurance and must be described separately.</li>
      <li><strong>Other common exclusions.</strong> Breeding and pregnancy, cosmetic procedures, and sometimes exam fees or dental illness. Check each policy's list.</li>
    </ul>
    <p>The National Association of Insurance Commissioners' Pet Insurance Model Act, adopted by a growing number of states, requires insurers to define pre-existing conditions and waiting periods and disclose them before you buy.</p>

    <h2>How to compare policies</h2>
    <ul>
      <li>Get quotes with the same deductible, reimbursement rate and annual limit, or the prices are not comparable.</li>
      <li>Ask how premiums change as your pet ages. A cheap first-year price can double by age eight.</li>
      <li>Read the pre-existing condition and bilateral condition clauses. If one knee is treated, some policies exclude the other.</li>
      <li>Check whether exam fees and dental illness are covered.</li>
      <li>Check claim turnaround and whether the insurer can pay the clinic directly.</li>
    </ul>
    <p>For a side-by-side of two common carriers, see <a href="/guides/lemonade-vs-embrace-pet-insurance/">Lemonade vs. Embrace</a>. If you are weighing coverage against financing, see <a href="/guides/pet-insurance-vs-carecredit/">pet insurance vs. CareCredit</a>.</p>

    <h2>The alternative: a pet emergency fund</h2>
    <p>Saving the premium instead works if you can build the fund before you need it. ${$(dA.ty)} a month reaches $3,000 in about ${Math.ceil(3000 / dA.ty)} months. Until then, one surgery can exceed the balance. Some owners do both: a high-deductible policy for the large bill and savings for everything under it. The <a href="/dog-cost-calculator/">dog</a> and <a href="/cat-cost-calculator/">cat</a> cost calculators show a suggested emergency fund for your pet.</p>`,
  offer: `
  <section><div class="container">
      <p class="affiliate-disclosure-above"><strong>Note:</strong> This is an editorial recommendation linking to our own analysis, not a paid placement. PetPlanWise has no current affiliate partnerships; future paid placements will be labeled "Sponsored" here. <a href="/affiliate-disclosure/">Policy</a>.</p><div class="affiliate" data-offer-slot="insurance">
        <div>
          <span class="affiliate-tag">Editorial</span>
          <h3>Test a policy against your own numbers</h3>
          <p>Enter a premium, deductible and reimbursement rate and see how it compares with saving the same money.</p>
        </div>
        <a class="btn" href="/pet-insurance-vs-savings/">Open the calculator</a>
      </div>
  </div></section>
`,
  faq: [
    ["Is pet insurance worth it?", `For most owners it is worth it as protection, not as savings. On average, premiums roughly match what insurers pay out, but a policy turns a $3,000–$8,000 emergency into a bill of about $1,000–$2,000. If a bill that size would strain your budget, insurance is worth having. If you could pay it from savings, an emergency fund does the same job without the premium.`],
    ["Is pet insurance worth it for dogs?", `Dogs, especially large breeds and breeds prone to joint, spinal or airway problems, are where insurance pays back most often. A typical adult dog policy costs about ${$(dA.ty)} a month and pays back its premiums in any year with about ${$(breakEven(dA.ty))} or more of covered bills, which a single cruciate repair (${prng("acl_surgery")}) or bloat surgery (${prng("bloat_gdv")}) clears easily.`],
    ["Is pet insurance worth it for cats?", `Often, yes, because cat premiums are lower: about ${$(cA.ty)} a month for an adult. Urinary blockage (${prng("urinary_blockage")}), dental extractions and chronic illness such as kidney disease and diabetes are the common large cat bills. Indoor cats have fewer accidents but still develop illnesses that insurance covers if they are not pre-existing.`],
    ["Is pet insurance worth it for a puppy?", `A puppy is the best time to buy if you plan to insure at all. Premiums are lower (about ${rng("dog-puppy")} a month), nothing is pre-existing yet, and puppies swallow objects and catch parvovirus, both expensive emergencies. Waiting until a problem appears means that problem is excluded for life.`],
    ["Is pet insurance worth it for older dogs?", `Less often. Senior dog premiums run about ${rng("dog-senior")} a month, many insurers set a maximum enrollment age, and any condition the dog already has is excluded. It can still make sense for a healthy senior with no history, but compare the yearly premium with what you could set aside instead.`],
    ["How much is pet insurance per month?", `About ${rng("dog-adult")} a month for an adult dog (${$(dA.ty)} typical) and ${rng("cat-adult")} for an adult cat (${$(cA.ty)} typical), for accident-and-illness coverage. NAPHIA's 2026 report puts the national averages at $836 a year for dogs and $435 for cats. Breed, age, ZIP code, deductible and reimbursement rate all move the price.`],
    ["Does pet insurance cover pre-existing conditions?", `Generally no. A condition that showed signs before coverage started, or during the waiting period, is excluded. Some insurers will cover a curable condition again after a set symptom-free period, but chronic conditions such as allergies, diabetes or hip dysplasia usually stay excluded. Enrolling while your pet is young and healthy avoids this.`],
    ["What does pet insurance not cover?", `Pre-existing conditions, routine and preventive care (exams, vaccines, cleanings, parasite prevention) unless you add a wellness plan, anything during the waiting period, and usually breeding, pregnancy and cosmetic procedures. Some policies also exclude exam fees or dental illness, so read the exclusions list before you buy.`],
  ],
  pills: [
    ["/pet-insurance-vs-savings/", "Pet insurance vs. savings calculator"],
    ["/guides/pet-insurance-vs-carecredit/", "Pet insurance vs. CareCredit"],
    ["/guides/lemonade-vs-embrace-pet-insurance/", "Lemonade vs. Embrace pet insurance"],
    ["/guides/cant-afford-vet-bill/", "Can't afford a vet bill? Ways to pay"],
    ["/guides/emergency-vet-visit-cost/", "How much does an emergency vet visit cost?"],
  ],
  sources: [
    ["https://naphia.org/industry-data/", "NAPHIA — State of the Industry 2026 (average premiums)"],
    ["https://content.naic.org/insurance-topics/pet-insurance", "NAIC — Pet insurance consumer guide and model law"],
    ["https://www.avma.org/resources-tools/pet-owners/petcare", "AVMA — Pet care &amp; veterinary services"],
    ["https://www.carecredit.com/vetmed/costs/", "CareCredit — published veterinary procedure cost ranges"],
  ],
  foot: "Premiums are planning ranges aligned to NAPHIA averages, not a quote. PetPlanWise has no insurance partnerships and does not recommend a specific insurer. Read the policy and get your own quote before you buy.",
};

const CANT = {
  slug: "cant-afford-vet-bill",
  title: "Can't Afford a Vet Bill? 8 Ways to Pay or Get Help (2026)",
  desc: "What to do when you can't afford a vet bill: ask for a lower-cost plan, payment plans, financing terms, charities that help, and what to avoid.",
  crumb: "Can't afford a vet bill",
  h1: "Can't afford a vet bill? What to do, how to pay, and where to get help",
  preset: "emergency_exam,blood_work,xray",
  lede: `If you can't afford a vet bill, start by telling the vet. Ask for an itemized estimate with a low and a high figure, and ask whether a lower-cost treatment plan exists. Then work through the options below in order: a payment plan at the clinic, medical financing, help from a charity, and a lower-cost clinic for follow-up care. In an emergency, ask what it costs to stabilize your pet first; you can make the larger decision after that. This page does not refer you to individual clinics or lenders.`,
  body: `
    <h2>First: talk to the vet about cost</h2>
    <p>Vets see owners who cannot pay the full estimate every day. Saying so early gives them room to help. Ask:</p>
    <ul>
      <li><strong>Can I have an itemized estimate with a low and a high figure?</strong> You need to see what each line costs before you can decide.</li>
      <li><strong>Is there a lower-cost way to treat this?</strong> Many conditions have more than one reasonable plan, for example outpatient care instead of a hospital stay, or treating the likely cause before running every test. Vets call this a spectrum of care.</li>
      <li><strong>What has to happen today, and what can wait?</strong> Some tests and procedures can be staged over weeks.</li>
      <li><strong>Can prescriptions be filled elsewhere?</strong> An outside or online pharmacy is often 30–60% cheaper for the same drug.</li>
      <li><strong>Do you offer a payment plan?</strong> Ask before treatment, not at checkout.</li>
    </ul>
    <p>Use the calculator above to see whether the estimate you were given is in the normal range for your state.</p>

    <h2>Ways to pay a vet bill you can't cover today</h2>
    <table class="cost-table"><thead><tr><th>Option</th><th>How it works</th><th>Watch for</th></tr></thead><tbody>
      <tr><td>Clinic payment plan</td><td>The clinic splits the bill into weekly or monthly payments, usually for established clients.</td><td>Often needs a deposit; not every clinic offers one.</td></tr>
      <tr><td>CareCredit</td><td>A medical credit card accepted at many clinics. Promotional plans charge no interest for 6–24 months if paid in full on time.</td><td>Deferred interest: miss the payoff date and interest is charged from the purchase date. Standard APR 32.99% (checked December 2026).</td></tr>
      <tr><td>Scratchpay</td><td>A simple-interest payment plan offered through participating clinics, 12 or 24 months, for $200–$10,000.</td><td>APR from 0% to 36% depending on credit (checked December 2026).</td></tr>
      <tr><td>Credit card or personal loan</td><td>Works anywhere and is fast.</td><td>High interest if you carry the balance.</td></tr>
      <tr><td>Charity grant</td><td>A nonprofit pays part of the bill, usually directly to the clinic.</td><td>Applications take time and funds are limited.</td></tr>
      <tr><td>Crowdfunding</td><td>Friends and strangers donate toward a specific bill.</td><td>Not guaranteed; use a platform that pays the clinic directly.</td></tr>
    </tbody></table>
    <p>Before you sign for financing, compare it with what insurance would have paid in <a href="/guides/pet-insurance-vs-carecredit/">pet insurance vs. CareCredit</a>. Rates and terms change; check the lender's current terms on the day you apply.</p>

    <h2>Charities that help with vet bills</h2>
    <p>Each has its own eligibility rules and limited funds, so apply to more than one and have your vet's written estimate ready.</p>
    <ul>
      <li><strong><a href="https://redrover.org/relief/" rel="noopener" target="_blank">RedRover Relief</a>.</strong> Financial assistance for emergency veterinary care, for owners in financial hardship.</li>
      <li><strong><a href="https://frankiesfriends.org/" rel="noopener" target="_blank">Frankie's Friends</a>.</strong> Grants that partially cover life-saving or life-enhancing emergency or specialty care for families who cannot afford the full cost.</li>
      <li><strong><a href="https://thepetfund.com/" rel="noopener" target="_blank">The Pet Fund</a>.</strong> A national nonprofit that gives financial assistance for veterinary care. Funding can take time, so it suits planned or ongoing treatment better than an emergency tonight.</li>
      <li><strong><a href="https://waggle.org/" rel="noopener" target="_blank">Waggle</a>.</strong> A crowdfunding site built for veterinary bills.</li>
      <li><strong>Breed rescues and condition-specific funds.</strong> Many breed clubs and rescues keep a medical fund, as do some groups focused on one disease. Search your breed or diagnosis plus "financial assistance".</li>
    </ul>
    <p><a href="https://www.humaneworld.org/en/resources/are-you-having-trouble-affording-your-pet" rel="noopener" target="_blank">Humane World for Animals</a> keeps a longer list of national and state programs. Local shelters and humane societies often know which programs are funding right now.</p>

    <h2>Lower-cost care for what comes next</h2>
    <ul>
      <li><strong>Nonprofit and shelter clinics</strong> charge less for routine care, vaccines and spay or neuter.</li>
      <li><strong>Veterinary school teaching hospitals</strong> sometimes run reduced-cost clinics for limited-income clients.</li>
      <li><strong>Low-cost vaccine clinics</strong> charge $10–$30 per shot.</li>
    </ul>
    <p>The <a href="/guides/affordable-vet-near-me/">affordable vet near me</a> guide explains what each type offers and what to ask on the phone.</p>

    <h2>If it's an emergency</h2>
    <p>Do not delay emergency care to compare prices. Trouble breathing, collapse, bleeding that will not stop, a suspected toxin, or a male cat straining with no urine need the nearest open ER now. An ER exam costs $100–$400 before treatment; ask for the cost to stabilize first and decide on the rest after. Most emergency hospitals ask for a deposit, so ask which payment options they accept when you call ahead. If you suspect poisoning, call your vet or ASPCA Poison Control (888-426-4435). See <a href="/guides/emergency-vet-visit-cost/">emergency vet visit cost</a> for typical ranges, and the <a href="/guides/pet-er-vs-wait-decision-guide/">ER vs. wait guide</a> if you are not sure it is urgent.</p>

    <h2>If the cost is still out of reach</h2>
    <p>Tell the vet plainly what you can spend. They can explain what that amount can do, including pain control, a simpler treatment, or care at home. Some shelters and rescues accept surrendered pets that need treatment the owner cannot afford. These are hard decisions, and a vet who knows your budget can help you make one you can live with.</p>

    <h2>Avoiding the next bill you can't pay</h2>
    <ul>
      <li>Keep a pet emergency fund: about $3,000 for a dog and $2,000 for a cat.</li>
      <li>Consider insurance while your pet is young and healthy. See <a href="/guides/is-pet-insurance-worth-it/">is pet insurance worth it?</a></li>
      <li>Keep up yearly exams and preventives; treating an illness late costs more.</li>
      <li>Price the bills you might face in the <a href="/vet-bill-calculator/">vet bill calculator</a> and the <a href="/emergency-vet-cost-calculator/">emergency vet cost calculator</a>.</li>
    </ul>`,
  faq: [
    ["What happens if I can't afford my vet bill?", `Tell the vet before treatment starts. Most will give an itemized estimate, suggest a lower-cost plan, or stage care over time. If you still can't cover it, the usual options are a clinic payment plan, medical financing such as CareCredit or Scratchpay, a charity grant, or crowdfunding. A bill already owed that goes unpaid can be sent to collections, so call the clinic and set up a plan rather than ignoring it.`],
    ["How can I pay for vet bills with no money?", `Ask the clinic for a payment plan and a lower-cost treatment option first. Then apply to charities such as RedRover Relief, Frankie's Friends or The Pet Fund with your vet's written estimate, and consider a crowdfunding page that pays the clinic directly. Local shelters and humane societies often know which programs are funding right now.`],
    ["How do I pay a vet bill with bad credit?", `Ask the clinic about an in-house payment plan, which may not involve a credit check. Scratchpay considers a wide range of credit profiles, with APRs from 0% to 36% (checked December 2026). Charity grants and crowdfunding do not depend on credit at all.`],
    ["Is there help with vet bills for low income?", `Yes. National charities such as RedRover Relief and Frankie's Friends, breed rescues and disease-specific funds give grants toward vet bills. Nonprofit and shelter clinics and some veterinary school clinics offer reduced-cost care for limited-income owners, usually with proof of income. Humane World for Animals keeps a list of programs by state.`],
    ["Do vets offer payment plans?", `Many do, especially for established clients, though it is up to each clinic. Expect to pay a deposit and sign an agreement. Ask before treatment starts. If the clinic does not offer its own plan, it may accept third-party financing such as CareCredit or Scratchpay.`],
    ["Can a vet refuse treatment if you can't pay?", `Private clinics can ask for payment or a deposit before treatment, and policies vary by clinic. In an emergency, ask what it costs to stabilize your pet and what payment options they accept. Being upfront about your budget usually gets you more options than waiting until checkout.`],
  ],
  pills: [
    ["/guides/affordable-vet-near-me/", "Affordable vet near me: what a visit should cost"],
    ["/guides/pet-insurance-vs-carecredit/", "Pet insurance vs. CareCredit"],
    ["/guides/is-pet-insurance-worth-it/", "Is pet insurance worth it?"],
    ["/guides/emergency-vet-visit-cost/", "How much does an emergency vet visit cost?"],
    ["/guides/vet-visit-cost-without-insurance/", "How much is a vet visit without insurance?"],
  ],
  sources: [
    ["https://www.carecredit.com/faqs/", "CareCredit — FAQs (promotional financing and standard APR)"],
    ["https://scratchpay.com/", "Scratchpay — payment plan terms"],
    ["https://redrover.org/relief/", "RedRover Relief — emergency veterinary assistance"],
    ["https://frankiesfriends.org/", "Frankie's Friends — emergency and specialty care grants"],
    ["https://thepetfund.com/", "The Pet Fund — financial assistance for veterinary care"],
    ["https://www.humaneworld.org/en/resources/are-you-having-trouble-affording-your-pet", "Humane World for Animals — Are you having trouble affording your pet?"],
    ["https://www.aspca.org/pet-care/general-pet-care/cutting-pet-care-costs", "ASPCA — Cutting Pet Care Costs"],
  ],
  foot: "PetPlanWise has no relationship with any lender, charity or clinic named here and earns nothing from them. Financing terms change without notice; confirm current terms with the provider before you apply.",
};

for (const g of [INS, CANT]) {
  const dir = path.join(ROOT, "guides", g.slug);
  fs.mkdirSync(dir, { recursive: true });
  const html = require("./sync-guide-sources").syncPage(g.slug, page(g));
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(m[1]);
  if ((html.match(/<details>/g) || []).length !== g.faq.length) throw new Error(g.slug + ": FAQ count mismatch");
  fs.writeFileSync(path.join(dir, "index.html"), html);
  console.log("wrote guides/" + g.slug + "/ (" + g.faq.length + " FAQs)");
}
