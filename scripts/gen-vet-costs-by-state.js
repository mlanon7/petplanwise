// One-shot generator: /guides/vet-costs-by-state/ — the linkable 50-state
// vet-cost comparison table. Every dollar figure is computed from the CSVs
// (state-multipliers.csv x procedures.csv / base-costs.csv) so the page can
// never drift from the data layer. Re-run after a CSV change to refresh.
//
// Usage: node scripts/gen-vet-costs-by-state.js           (writes the page)
//        node scripts/gen-vet-costs-by-state.js --check   (writes nothing; exits 1
//                                                          if the page on disk differs)
//
// Folded back in 2026-12 so a re-run reproduces the published page byte for
// byte. Two pieces are owned by gen-observed-prices-2026-12.js and are carried
// over from the page on disk unchanged: the posted clinic-price section
// (between the <!-- observed-prices --> markers) and its Sources line.
// The price-sources block at the top of the Sources list comes from
// sync-guide-sources.js (syncPage), built from the CSV rows this page reads.
// The asset version is read from scripts/bump-cache-bust.js (NEW_V).

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CSV = f => fs.readFileSync(path.join(ROOT, 'assets/data/csv', f), 'utf8');
const OUT = path.join(ROOT, 'guides', 'vet-costs-by-state', 'index.html');
const CHECK = process.argv.includes('--check');

const V = (fs.readFileSync(path.join(ROOT, 'scripts/bump-cache-bust.js'), 'utf8').match(/const NEW_V = "(\w+)"/) || [])[1];
if (!V) throw new Error('NEW_V not found in scripts/bump-cache-bust.js');

// Sections owned by gen-observed-prices-2026-12.js: keep whatever is on disk.
// CRLF normalised: core.autocrlf=true can check the page out with CRLF endings.
const onDisk = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') : '';
const OBSERVED = (onDisk.match(/<!-- observed-prices -->[\s\S]*?<!-- \/observed-prices -->\n\n/) || [''])[0];
const OBSERVED_SRC = (onDisk.match(/      <li><a href="\/assets\/data\/csv\/observed-clinic-prices\.csv">[^\n]*\n/) || [''])[0];
// Never silently drop the clinic-price section: if the page exists, both pieces must be found.
if (onDisk && (!OBSERVED || !OBSERVED_SRC)) throw new Error(`observed-prices section or its Sources line not found in ${OUT}; refusing to overwrite`);

// --- parse the simple CSVs (no quoted commas in these files) ---
function rows(text) {
  return text.trim().split(/\r?\n/).map(l => l.split(','));
}

const multipliers = rows(CSV('state-multipliers.csv')).slice(1)
  .filter(r => r.length >= 2)
  .map(([abbr, m]) => ({ abbr, m: parseFloat(m) }));

const procs = rows(CSV('procedures.csv')).slice(1);
const proc = key => {
  const r = procs.find(p => p[0] === key);
  return { low: +r[2], typical: +r[3], high: +r[4] };
};
const exam = proc('physical_exam');
const er = proc('emergency_exam');
const dental = proc('dental_cleaning');

const base = rows(CSV('base-costs.csv')).slice(1);
// Annual routine care = routine_vet + vaccines
const row = (sp, k) => { const r = base.find(x => x[0] === sp && x[1] === k); return { low: +r[2], typical: +r[3], high: +r[4] }; };
const addR = (a, b) => ({ low: a.low + b.low, typical: a.typical + b.typical, high: a.high + b.high });
const dogAnnual = addR(row('dog', 'routine_vet'), row('dog', 'vaccines'));
const catAnnual = addR(row('cat', 'routine_vet'), row('cat', 'vaccines'));

const STATE_NAMES = {
  AL:'Alabama', AK:'Alaska', AZ:'Arizona', AR:'Arkansas', CA:'California',
  CO:'Colorado', CT:'Connecticut', DE:'Delaware', FL:'Florida', GA:'Georgia',
  HI:'Hawaii', ID:'Idaho', IL:'Illinois', IN:'Indiana', IA:'Iowa',
  KS:'Kansas', KY:'Kentucky', LA:'Louisiana', ME:'Maine', MD:'Maryland',
  MA:'Massachusetts', MI:'Michigan', MN:'Minnesota', MS:'Mississippi', MO:'Missouri',
  MT:'Montana', NE:'Nebraska', NV:'Nevada', NH:'New Hampshire', NJ:'New Jersey',
  NM:'New Mexico', NY:'New York', NC:'North Carolina', ND:'North Dakota', OH:'Ohio',
  OK:'Oklahoma', OR:'Oregon', PA:'Pennsylvania', RI:'Rhode Island', SC:'South Carolina',
  SD:'South Dakota', TN:'Tennessee', TX:'Texas', UT:'Utah', VT:'Vermont',
  VA:'Virginia', WA:'Washington', WV:'West Virginia', WI:'Wisconsin', WY:'Wyoming',
  DC:'Washington, D.C.'
};

// State hub pages that exist today (states/<slug>-pet-cost/)
const STATE_HUBS = new Set([
  'arizona','california','colorado','florida','georgia','illinois','indiana',
  'maryland','massachusetts','michigan','minnesota','missouri','nevada',
  'new-jersey','new-york','north-carolina','ohio','oklahoma','oregon',
  'pennsylvania','tennessee','texas','virginia','washington','wisconsin'
]);

const slug = name => name.toLowerCase().replace(/[.,]/g, '').replace(/\s+/g, '-');
const r5 = n => Math.round(n / 5) * 5;                 // round to nearest $5
const fmt = n => '$' + r5(n).toLocaleString('en-US');

const states = multipliers.map(({ abbr, m }) => {
  const name = STATE_NAMES[abbr];
  return {
    abbr, name, m,
    examLow: r5(exam.low * m), examTyp: r5(exam.typical * m), examHigh: r5(exam.high * m),
    erTyp: r5(er.typical * m), erLow: r5(er.low * m), erHigh: r5(er.high * m),
    annualTyp: r5(dogAnnual.typical * m),
    dentalTyp: r5(dental.typical * m),
  };
}).sort((a, b) => a.name.localeCompare(b.name));

const sorted = [...states].sort((a, b) => b.m - a.m);
const top5 = sorted.slice(0, 5);
const bottom5 = sorted.slice(-5).reverse();
const pctOf = m => Math.round(Math.abs(m - 1) * 100);
const prose = x => x.abbr === 'WA' ? 'Washington state' : x.name;
const listOf = xs => xs.slice(0, -1).map(prose).join(', ') + ', and ' + prose(xs[xs.length - 1]);
const SPREAD = Math.round((sorted[0].m / sorted[sorted.length - 1].m - 1) * 10) * 10;
const MOST = `${top5[0].name} (about ${pctOf(top5[0].m)}% above the national average), followed by ${listOf(top5.slice(1))}`;
const LEAST = `${bottom5[0].name} (about ${pctOf(bottom5[0].m)}% below the national average), followed by ${listOf(bottom5.slice(1, 4))}`;
const mOf = a => multipliers.find(x => x.abbr === a).m;
/* CareCredit 2025 state-average and ER figures are quoted from the source and live in
   external-benchmarks.csv. CareCredit gives no national median (the median of its 51
   state/D.C. averages sits a dollar above our typical), hence "near the middle". */
const EXT = {};
rows(CSV('external-benchmarks.csv')).slice(1).forEach(([k, v]) => { EXT[k] = +v; });
const ext = k => { if (!(EXT[k] > 0)) throw new Error(`external-benchmarks.csv: ${k} missing`); return EXT[k]; };
const CC_MIN = ext('carecredit_routine_dog_state_avg_min'), CC_MAX = ext('carecredit_routine_dog_state_avg_max');
const CC_ER_DOG = ext('carecredit_er_exam_dog_avg'), CC_ER_CAT = ext('carecredit_er_exam_cat_avg');
const METHOD = `The national routine-exam figure comes from CareCredit's 2025 veterinary cost study: our $${exam.typical} typical sits near the middle of its state averages for a routine dog visit, and its ER exam averages are $${CC_ER_DOG} for dogs and $${CC_ER_CAT} for cats. Each state figure is the national benchmark multiplied by a per-state cost index: half the state's BEA regional price parity for all items (2024) and half its mean wage for veterinary technicians relative to the U.S. average (BLS, May 2025). Annual routine care is our base routine vet care plus vaccines for a dog ($${dogAnnual.typical}). Planning ranges, not quotes.`;

const stateCell = s => {
  const sl = slug(s.name);
  return STATE_HUBS.has(sl)
    ? `<a href="/states/${sl}-pet-cost/">${s.name}</a>`
    : s.name;
};

const tableRows = states.map(s =>
  `        <tr id="st-${s.abbr}"><td data-v="${s.name}">${stateCell(s)}</td>` +
  `<td class="num" data-v="${s.m}">${Math.round(s.m * 100)}</td>` +
  `<td class="num" data-v="${s.examTyp}">${fmt(s.examLow)}–${fmt(s.examHigh)}</td>` +
  `<td class="num" data-v="${s.erTyp}">${fmt(s.erLow)}–${fmt(s.erHigh)}</td>` +
  `<td class="num" data-v="${s.annualTyp}">${fmt(s.annualTyp)}</td></tr>`
).join('\n');

const list5 = arr => arr.map(s =>
  `${s.name} (index ${Math.round(s.m * 100)}, typical exam ~${fmt(s.examTyp)})`).join(', ');

const NATIONAL = `$${exam.typical} for a routine exam, $${er.typical} for an after-hours ER exam, and about $${dogAnnual.typical}/year in routine vet care for a dog`;

/* Title/description/H1/lede/top FAQs target what Google actually shows this page
   for: generic "how much is a vet visit / how much are vet bills" queries (~90K
   impressions in Aug–Nov 2026; only ~99 were state queries). See
   scripts/ctr-rewrite-2026-11.js, which applied the same copy to the live page. */
const TITLE = `How Much Is a Vet Visit? About $${exam.typical}, All 50 States (2026)`;
const DESC = `A routine vet visit costs about $${exam.typical} in the U.S. ($${exam.low}–$${exam.high}), an ER exam about $${er.typical}, and routine care about $${dogAnnual.typical} a year for a dog. Compare all 50 states.`;
const FAQ_VISIT_Q = 'How much does a vet visit cost?';
const FAQ_VISIT_A = `A routine vet exam costs about $${exam.typical} in the U.S., with a typical range of $${exam.low}–$${exam.high} depending on the clinic and where you live. An after-hours emergency exam averages about $${er.typical} before any tests or treatment. Find your state in the table above for a local estimate.`;
const FAQ_BILLS_Q = 'How much are vet bills for a dog?';
const FAQ_BILLS_TAIL = `Illness and emergencies cost more: an ER exam alone averages about $${er.typical} before diagnostics, and treatment can reach the thousands.`;
const FAQ_BILLS_A = `Routine care for a healthy dog runs about $${dogAnnual.typical} a year. ${FAQ_BILLS_TAIL} The vet bill calculator prices specific procedures for your state.`;
const FAQ_BILLS_HTML = `Routine care for a healthy dog runs about $${dogAnnual.typical} a year. ${FAQ_BILLS_TAIL} The <a href="/vet-bill-calculator/">vet bill calculator</a> prices specific procedures for your state.`;

const FAQ_MOST_A = `${MOST}. A routine exam in these markets typically runs ${fmt(top5[4].examTyp)}–${fmt(top5[0].examTyp)}.`;
const FAQ_LEAST_A = `${LEAST}. A typical routine exam there costs around ${fmt(bottom5[0].examTyp)}.`;
const FAQ_MINE_A = `Find your state in the table above — the routine-exam column shows the low–high range for a standard wellness visit. Nationally it is $${exam.low}–$${exam.high}, with $${exam.typical} typical.`;
const FAQ_WHY_A = `Clinic rent, staff wages, insurance overhead, and the local mix of specialty/ER hospitals all track regional cost of living. The cheapest-to-most-expensive spread is roughly ${SPREAD}%.`;

const html = require('./sync-guide-sources').syncPage('vet-costs-by-state', `<!doctype html>
<html lang="en">
<head>
<script data-theme-init>(function(){try{document.documentElement.setAttribute("data-theme",localStorage.getItem("ppw-theme")==="dark"?"dark":"light");}catch(e){}})();</script>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${TITLE}</title>
  <meta name="description" content="${DESC}" />
  <meta property="og:title" content="${TITLE}" />
  <meta property="og:description" content="${DESC}" />
  <link rel="canonical" href="https://petplanwise.com/guides/vet-costs-by-state/" />
<meta property="og:site_name" content="PetPlanWise" />
  <meta property="og:url" content="https://petplanwise.com/guides/vet-costs-by-state/" />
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
  <script src="/assets/js/layout-${V}.js" defer></script>
  <style>
    .cost-table tr.us-avg td, .cost-table tr.us-avg td:first-child { font-weight: 600; background: linear-gradient(rgba(15,118,110,.07), rgba(15,118,110,.07)), var(--surface); }
    .state-pick { max-width: 460px; margin: 16px 0 0; }
    .state-pick-out { margin: 8px 0 0; line-height: 1.5; min-height: 4.5em; color: var(--ink); }
    @media (min-width: 721px) { .state-pick-out { min-height: 3em; } }
    #state-cost-table th button { background: none; border: 0; padding: 0; margin: 0; font: inherit; color: inherit; text-align: inherit; cursor: pointer; }
    #state-cost-table tr.is-picked td { background: var(--primary-50); }
  </style>
  <noscript><style>.state-pick { display: none; }</style></noscript>
  <script type="application/ld+json">{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"Home","item":"https://petplanwise.com/"},{"@type":"ListItem","position":2,"name":"Guides","item":"https://petplanwise.com/guides/"},{"@type":"ListItem","position":3,"name":"Vet costs by state","item":"https://petplanwise.com/guides/vet-costs-by-state/"}]}</script>
  <script type="application/ld+json">{"@context":"https://schema.org","@type":"FAQPage","mainEntity":[{"@type":"Question","name":"${FAQ_VISIT_Q}","acceptedAnswer":{"@type":"Answer","text":"${FAQ_VISIT_A}"}},{"@type":"Question","name":"${FAQ_BILLS_Q}","acceptedAnswer":{"@type":"Answer","text":"${FAQ_BILLS_A}"}},{"@type":"Question","name":"Which state has the most expensive vet care?","acceptedAnswer":{"@type":"Answer","text":"${FAQ_MOST_A}"}},{"@type":"Question","name":"Which state has the cheapest vet care?","acceptedAnswer":{"@type":"Answer","text":"${FAQ_LEAST_A}"}},{"@type":"Question","name":"How much does a vet visit cost in my state?","acceptedAnswer":{"@type":"Answer","text":"${FAQ_MINE_A}"}},{"@type":"Question","name":"Why do vet costs vary so much by state?","acceptedAnswer":{"@type":"Answer","text":"${FAQ_WHY_A}"}},{"@type":"Question","name":"How were these numbers calculated?","acceptedAnswer":{"@type":"Answer","text":"${METHOD}"}}]}</script>
  <script type="application/ld+json">{"@context":"https://schema.org","@type":"Dataset","name":"U.S. Veterinary Costs by State (2026)","description":"Comparison of routine vet exam, emergency exam, and annual routine veterinary care costs across all 50 U.S. states and Washington, D.C., indexed to the national average.","url":"https://petplanwise.com/guides/vet-costs-by-state/","keywords":["vet costs by state","veterinary prices","pet care costs","vet visit cost"],"license":"https://creativecommons.org/licenses/by/4.0/","creator":{"@type":"Organization","name":"PetPlanWise","url":"https://petplanwise.com/"},"temporalCoverage":"2026","spatialCoverage":{"@type":"Place","name":"United States"}}</script>
  <script type="application/ld+json">{"@context":"https://schema.org","@type":"Article","headline":"${TITLE}","datePublished":"2026-06-11","dateModified":"2026-12-06","author":{"@type":"Organization","name":"PetPlanWise Editorial","url":"https://petplanwise.com/about/"},"publisher":{"@type":"Organization","name":"PetPlanWise","url":"https://petplanwise.com/","logo":{"@type":"ImageObject","url":"https://petplanwise.com/assets/og-image.png"}},"mainEntityOfPage":"https://petplanwise.com/guides/vet-costs-by-state/","image":"https://petplanwise.com/assets/og-image.png"}</script>
</head>
<body>
<div id="site-header"></div>
<main>
  <div class="container"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>›</span><a href="/guides/">Guides</a><span>›</span>Vet costs by state</nav></div>
  <section style="padding: 24px 0 12px;"><div class="container">
    <h1>How much does a vet visit cost? Averages for all 50 states</h1>
    <p class="last-updated-stamp last-updated-static">Last updated: <strong>December 2026</strong> · <a href="/about/">Methodology</a> · <a href="/sources/">Sources</a></p>
    <p class="lede prose">A routine vet visit costs about <strong>$${exam.typical}</strong> in the U.S. (typically $${exam.low}–$${exam.high}), an after-hours ER exam about <strong>$${er.typical}</strong>, and routine care for a dog about <strong>$${dogAnnual.typical} a year</strong>. Prices vary by roughly ${SPREAD}% across states: the same visit costs <strong>${fmt(exam.typical * sorted[0].m)}</strong> typical in ${sorted[0].name} and <strong>${fmt(exam.typical * sorted[sorted.length - 1].m)}</strong> in ${sorted[sorted.length - 1].name}.</p>
    <div class="field state-pick">
      <label for="state-pick">Your state</label>
      <select id="state-pick"><option value="">Choose a state</option>${states.map(s => `<option value="${s.abbr}">${s.name}</option>`).join('')}</select>
      <p id="state-pick-out" class="state-pick-out" aria-live="polite"></p>
    </div>
  </div></section>

  <section><div class="container prose">
    <h2>Vet cost comparison table (2026)</h2>
    <p>Click any column header to sort. The cost index expresses each state relative to the national average (100). Ranges are planning estimates — low to high for a typical clinic in that state, not quotes.</p>
    <div style="overflow-x:auto;">
    <table class="cost-table" id="state-cost-table">
      <thead><tr>
        <th aria-sort="ascending"><button type="button" data-sort>State<span aria-hidden="true"> ↕</span></button></th>
        <th class="num"><button type="button" data-sort>Cost index<span aria-hidden="true"> ↕</span></button></th>
        <th class="num"><button type="button" data-sort>Routine exam<span aria-hidden="true"> ↕</span></button></th>
        <th class="num"><button type="button" data-sort>ER exam<span aria-hidden="true"> ↕</span></button></th>
        <th class="num"><button type="button" data-sort>Annual routine vet care (dog)<span aria-hidden="true"> ↕</span></button></th>
      </tr></thead>
      <tbody>
        <tr class="us-avg"><td data-v="0">United States (average)</td><td class="num" data-v="1">100</td><td class="num" data-v="${exam.typical}">$${exam.low}–$${exam.high}</td><td class="num" data-v="${er.typical}">$${er.low}–$${er.high}</td><td class="num" data-v="${dogAnnual.typical}">$${dogAnnual.typical}</td></tr>
${tableRows}
      </tbody>
    </table>
    </div>
    <p class="muted" style="font-size:14px;">Annual routine vet care covers wellness exams, core vaccines, and routine bloodwork for a healthy adult dog — it excludes emergencies, dental cleanings, and chronic conditions. Cat routine care runs roughly ${Math.round((1 - catAnnual.typical / dogAnnual.typical) * 20) * 5}% less. Estimate your own total in the <a href="/dog-cost-calculator/">dog</a> or <a href="/cat-cost-calculator/">cat cost calculator</a>.</p>

    <h2>How these numbers are made</h2>
    <p>CareCredit's 2025 veterinary cost study, the source of the national figure, puts state averages for a routine dog visit between $${CC_MIN} (Mississippi and West Virginia) and $${CC_MAX} (Hawaii). Our table is modeled from a cost index (BEA regional price parities plus veterinary technician wages), so its state figures will not match CareCredit's per-state survey averages. The sortable table above compares every state, indexed to the national average (index 100).</p>
<!-- calc-cta -->
    <div class="card" data-calc-cta="vet-bill" style="max-width:var(--readw);margin:20px 0;">
      <h2 style="font-size:18px;margin:0 0 8px;">Estimate your own cost</h2>
      <p style="margin:0 0 12px;">Pick your state and the procedures your vet has mentioned to see a low, typical, and high range for the visit. Free, no sign-up. Results are planning ranges, not a vet quote.</p>
      <p style="margin:0;"><a class="btn btn-primary" href="/vet-bill-calculator/">Open the vet bill calculator</a></p>
      <p class="note" style="margin:12px 0 0;">Pricing an urgent visit? Use the <a href="/emergency-vet-cost-calculator/">emergency vet cost calculator</a>.</p>
    </div>
<!-- /calc-cta -->

    <h2>The most and least expensive states for vet care</h2>
    <ul>
      <li><strong>Most expensive:</strong> ${list5(top5)}.</li>
      <li><strong>Least expensive:</strong> ${list5(bottom5)}.</li>
    </ul>
    <p>The spread is driven by clinic rent, veterinary staff wages, and the mix of practices: dense coastal metros support more 24-hour ER and specialty hospitals, which price above general practices. Within a state, cities run above the state index and rural areas below it — see the individual <a href="/states/">state cost pages</a> for city-level detail.</p>

    <h2>What this means for your budget</h2>
    <ul>
      <li><strong>Routine care scales with your state.</strong> Budget the national $${dogAnnual.low}–$${dogAnnual.high}/year for a dog's routine vet care, then adjust by your state's index.</li>
      <li><strong>Emergencies scale harder.</strong> An <a href="/guides/emergency-vet-visit-cost/">ER visit</a> starts at the exam fee above before any treatment — a <a href="/guides/pet-surgery-cost/">surgery</a> or hospitalization multiplies the state gap into thousands of dollars.</li>
      <li><strong>Insurance premiums follow the same geography.</strong> Insurers price by ZIP code, so high-index states also pay more per month — compare in the <a href="/pet-insurance-vs-savings/">insurance vs. savings calculator</a>.</li>
    </ul>

${OBSERVED}    <div style="border:1px solid var(--border, #E5E7EB); border-left:4px solid #0F766E; border-radius:8px; padding:16px 20px; margin:28px 0; background:rgba(15,118,110,0.04);">
      <strong>Cite or share this data</strong>
      <p style="margin:8px 0 8px; font-size:15px;">This table is free to reference, quote, or reproduce with attribution. Suggested citation:</p>
      <p style="margin:0; font-size:14px; font-style:italic;">PetPlanWise, &ldquo;Vet Costs by State (2026)&rdquo; — petplanwise.com/guides/vet-costs-by-state/</p>
    </div>

    <h2>Related cost guides</h2>
    <ul>
      <li><a href="/guides/vet-visit-cost-without-insurance/">Vet visit cost without insurance</a> — the full out-of-pocket picture.</li>
      <li><a href="/guides/emergency-vet-visit-cost/">Emergency vet visit cost</a> — what the ER exam fee leads to.</li>
      <li><a href="/guides/why-are-vet-bills-so-expensive-in-2026/">Why are vet bills so expensive?</a> — the inflation behind these numbers.</li>
      <li><a href="/vet-bill-calculator/">Vet bill calculator</a> — build a procedure-level estimate.</li>
      <li><a href="/guides/dog-vet-visit-cost/">Dog vet visit cost</a> — the exam fee, a visit with vaccines, and a year of routine care.</li>
      <li><a href="/guides/cat-vet-visit-cost/">Cat vet visit cost</a> — the exam fee, a wellness visit with vaccines, and yearly vet bills.</li>
      <li><a href="/guides/affordable-vet-near-me/">Affordable vet near me</a> — what a fair local price looks like and what to ask on the phone.</li>
    </ul>
  </div></section>

  <section><div class="container">
    <h2>FAQ</h2>
    <div class="faq" style="max-width: var(--readw)">
      <details><summary>${FAQ_VISIT_Q}</summary><p>${FAQ_VISIT_A}</p></details>
      <details><summary>${FAQ_BILLS_Q}</summary><p>${FAQ_BILLS_HTML}</p></details>
      <details><summary>Which state has the most expensive vet care?</summary><p>${FAQ_MOST_A}</p></details>
      <details><summary>Which state has the cheapest vet care?</summary><p>${FAQ_LEAST_A}</p></details>
      <details><summary>How much does a vet visit cost in my state?</summary><p>${FAQ_MINE_A}</p></details>
      <details><summary>Why do vet costs vary so much by state?</summary><p>${FAQ_WHY_A}</p></details>
      <details><summary>How were these numbers calculated?</summary><p>${METHOD}</p></details>
    </div>
  </div></section>

  <section><div class="container" style="padding: 12px 0 8px;">
    <div class="reviewer-block">
        <span class="avatar" aria-hidden="true">PC</span>
        <div>
          <div class="who">Fact-checked by PetPlanWise Editorial</div><div class="who-meta" style="font-size:12px;color:var(--muted, #6B7280);font-weight:400;margin-top:2px;">Prices come from the sources listed on this page and our <a href="/data/">open cost tables</a>. <a href="/editorial-standards/">How we check them</a>. No individual veterinarian endorsement.</div>
          <div class="meta">Cost data reviewed December 2026 · <a href="/changelog/">what changed</a></div>
        </div>
      </div>
  </div></section>

<section><div class="container sources">
    <h2>Sources</h2>
    <ul>
${OBSERVED_SRC}      <li><a href="https://www.bls.gov/cpi/" rel="noopener" target="_blank">BLS CPI — veterinary services</a></li>
      <li><a href="https://apps.bea.gov/regional/zip/SARPP.zip" rel="noopener" target="_blank">BEA — Regional price parities by state, 2024 (data file)</a></li>
      <li><a href="https://www.bls.gov/oes/current/oes292056.htm" rel="noopener" target="_blank">BLS OEWS — Veterinary technologists and technicians, May 2025</a></li>
      <li><a href="https://www.aaha.org/resources/" rel="noopener" target="_blank">AAHA resources</a></li>
      <li><a href="https://www.avma.org/resources-tools/pet-owners/petcare" rel="noopener" target="_blank">AVMA — Pet care &amp; veterinary services</a></li>
    </ul>
  </div></section>
</main>
<div id="site-footer"></div>
<script>
(function () {
  var table = document.getElementById('state-cost-table');
  if (!table) return;
  var tbody = table.tBodies[0];
  var ths = table.tHead.rows[0].cells;
  var dirs = { 0: 1 }; // rows ship sorted by state name, ascending
  Array.prototype.forEach.call(ths, function (th, idx) {
    th.querySelector('button').addEventListener('click', function () {
      var dir = dirs[idx] = -(dirs[idx] || -1);
      var rows = Array.prototype.slice.call(tbody.rows, 1); // keep US-average row pinned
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

  // "Your state": show the row's figures on one line, then scroll to and highlight the row.
  var pick = document.getElementById('state-pick'), out = document.getElementById('state-pick-out');
  if (!pick || !out) return;
  pick.addEventListener('change', function () {
    var prev = tbody.querySelector('tr.is-picked');
    if (prev) prev.classList.remove('is-picked');
    out.textContent = '';
    var row = pick.value && document.getElementById('st-' + pick.value);
    if (!row) return;
    var c = row.cells, link = c[0].querySelector('a');
    out.appendChild(link ? link.cloneNode(true) : document.createTextNode(c[0].textContent));
    var parts = [1, 2, 3, 4].map(function (i) { return ths[i].querySelector('button').firstChild.nodeValue + ' ' + c[i].textContent; });
    out.appendChild(document.createTextNode(': ' + parts.join(' · ')));
    row.classList.add('is-picked');
    row.scrollIntoView({ block: 'center' });
    if (window.ppwTrack) window.ppwTrack('state_select', { state: pick.value });
  });
})();
</script>
</body>
</html>
`);

if (CHECK) {
  if (onDisk === html) { console.log('check: guides/vet-costs-by-state/index.html matches the generator'); process.exit(0); }
  const a = onDisk.split('\n'), b = html.split('\n');
  let i = a.findIndex((l, n) => l !== b[n]);
  if (i < 0) i = Math.min(a.length, b.length); // one file is the other plus trailing lines
  console.error(`check: differs from the generator at line ${i + 1}\n  disk: ${(a[i] || '').slice(0, 200)}\n  gen:  ${(b[i] || '').slice(0, 200)}`);
  process.exit(1);
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, html);
console.log('Wrote guides/vet-costs-by-state/index.html');
console.log('Top 5:', list5(top5));
console.log('Bottom 5:', list5(bottom5));
console.log('States in table:', states.length);
