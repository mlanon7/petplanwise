// One-shot generator: /guides/vet-costs-by-state/ — the linkable 50-state
// vet-cost comparison table. Every dollar figure is computed from the CSVs
// (state-multipliers.csv x procedures.csv / base-costs.csv) so the page can
// never drift from the data layer. Re-run after a CSV change to refresh.
//
// Usage: node scripts/gen-vet-costs-by-state.js
//
// DO NOT RUN (2026-12). This template is out of date: it writes the old
// 20260516z asset names (breaking the calculator and nav) and drops the
// theme-init script, og:site_name, the calculator CTA, related links, the
// BEA/BLS sources, the CareCredit methodology FAQ and the cite-block polish.
// The published page is now maintained in place by
// apply-base-audit-2026-12.js, apply-procedure-audit-2026-12.js and
// fix-audit-review-2026-12.js; the posted clinic-price section (between the
// <!-- observed-prices --> markers) is written by gen-observed-prices-2026-12.js.
// Fold the current page back into this template
// (and confirm a byte-identical re-run) before removing this guard.
if (!process.argv.includes('--force')) {
  console.error('gen-vet-costs-by-state.js is out of date and would regress the published page; see the comment at the top. Refusing to run.');
  process.exit(1);
}

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CSV = f => fs.readFileSync(path.join(ROOT, 'assets/data/csv', f), 'utf8');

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
const exam = proc('physical_exam');        // 80 / 150 / 300
const er = proc('emergency_exam');         // 100 / 200 / 400
const dental = proc('dental_cleaning');    // 200 / 600 / 1200

const base = rows(CSV('base-costs.csv')).slice(1);
// Annual routine care = routine_vet + vaccines (APPA's total veterinary spend includes vaccines)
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
const METHOD = `Each state figure is a national benchmark cost multiplied by a per-state cost index: half the state's BEA regional price parity for all items (2024) and half its mean wage for veterinary technicians relative to the U.S. average (BLS, May 2025). Annual routine care is our base routine vet care plus vaccines for a dog. Figures are planning ranges, not quotes; individual clinics vary.`;

const stateCell = s => {
  const sl = slug(s.name);
  return STATE_HUBS.has(sl)
    ? `<a href="/states/${sl}-pet-cost/">${s.name}</a>`
    : s.name;
};

const tableRows = states.map(s =>
  `        <tr><td data-v="${s.name}">${stateCell(s)}</td>` +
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

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${TITLE}</title>
  <meta name="description" content="${DESC}" />
  <meta property="og:title" content="${TITLE}" />
  <meta property="og:description" content="${DESC}" />
  <link rel="canonical" href="https://petplanwise.com/guides/vet-costs-by-state/" />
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
  <link rel="stylesheet" href="/assets/css/site.css?v=20260516z" />
  <script src="/assets/data/csv-loader-20260516z.js" defer></script>
  <script src="/assets/js/layout-20260516z.js" defer></script>
  <script src="/assets/js/calculator-20260516z.js" defer></script>
  <script type="application/ld+json">{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"Home","item":"https://petplanwise.com/"},{"@type":"ListItem","position":2,"name":"Guides","item":"https://petplanwise.com/guides/"},{"@type":"ListItem","position":3,"name":"Vet costs by state","item":"https://petplanwise.com/guides/vet-costs-by-state/"}]}</script>
  <script type="application/ld+json">{"@context":"https://schema.org","@type":"FAQPage","mainEntity":[{"@type":"Question","name":"${FAQ_VISIT_Q}","acceptedAnswer":{"@type":"Answer","text":"${FAQ_VISIT_A}"}},{"@type":"Question","name":"${FAQ_BILLS_Q}","acceptedAnswer":{"@type":"Answer","text":"${FAQ_BILLS_A}"}},{"@type":"Question","name":"Which state has the most expensive vet care?","acceptedAnswer":{"@type":"Answer","text":"${MOST}. A routine exam that averages $${exam.typical} nationally runs ${fmt(top5[4].examTyp)}–${fmt(top5[0].examTyp)} typical in these markets."}},{"@type":"Question","name":"Which state has the cheapest vet care?","acceptedAnswer":{"@type":"Answer","text":"${LEAST}. A routine exam in these states typically costs around ${fmt(bottom5[0].examTyp)}."}},{"@type":"Question","name":"How much does a vet visit cost in my state?","acceptedAnswer":{"@type":"Answer","text":"Nationally, a routine vet exam runs $${exam.low}–$${exam.high} ($${exam.typical} typical). Multiply by your state's cost index: in California (index ${Math.round(mOf('CA') * 100)}) a typical exam is about ${fmt(exam.typical * mOf('CA'))}, while in Mississippi (index ${Math.round(mOf('MS') * 100)}) it is about ${fmt(exam.typical * mOf('MS'))}. The full sortable table on this page lists all 50 states plus D.C."}},{"@type":"Question","name":"Why do vet costs vary so much by state?","acceptedAnswer":{"@type":"Answer","text":"Veterinary pricing tracks local cost of living: clinic rent, staff wages, and insurance overhead are all higher in coastal metros. Demand also matters — dense urban areas support more specialty and emergency hospitals, which price higher than rural general practices. The spread between the cheapest and most expensive states is roughly ${SPREAD}%."}},{"@type":"Question","name":"How were these numbers calculated?","acceptedAnswer":{"@type":"Answer","text":"${METHOD}"}}]}</script>
  <script type="application/ld+json">{"@context":"https://schema.org","@type":"Dataset","name":"U.S. Veterinary Costs by State (2026)","description":"Comparison of routine vet exam, emergency exam, and annual routine veterinary care costs across all 50 U.S. states and Washington, D.C., indexed to the national average.","url":"https://petplanwise.com/guides/vet-costs-by-state/","keywords":["vet costs by state","veterinary prices","pet care costs","vet visit cost"],"license":"https://creativecommons.org/licenses/by/4.0/","creator":{"@type":"Organization","name":"PetPlanWise","url":"https://petplanwise.com/"},"temporalCoverage":"2026","spatialCoverage":{"@type":"Place","name":"United States"}}</script>
  <script type="application/ld+json">{"@context":"https://schema.org","@type":"Article","headline":"${TITLE}","datePublished":"2026-06-11","dateModified":"2026-06-11","author":{"@type":"Organization","name":"PetPlanWise Editorial","url":"https://petplanwise.com/about/"},"publisher":{"@type":"Organization","name":"PetPlanWise","url":"https://petplanwise.com/","logo":{"@type":"ImageObject","url":"https://petplanwise.com/assets/og-image.png"}},"mainEntityOfPage":"https://petplanwise.com/guides/vet-costs-by-state/","image":"https://petplanwise.com/assets/og-image.png"}</script>
</head>
<body>
<div id="site-header"></div>
<main>
  <div class="container"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>›</span><a href="/guides/">Guides</a><span>›</span>Vet costs by state</nav></div>
  <section style="padding: 24px 0 12px;"><div class="container">
    <span class="eyebrow">Data · All 50 states</span>
    <h1>How much does a vet visit cost? Averages for all 50 states</h1>
    <p class="last-updated-stamp last-updated-static">Last updated: <strong>June 2026</strong> · <a href="/about/">Methodology</a> · <a href="/sources/">Sources</a></p>
    <p class="lede prose">A routine vet visit costs about <strong>$${exam.typical}</strong> in the U.S. (typically $${exam.low}–$${exam.high}), an after-hours ER exam about <strong>$${er.typical}</strong>, and routine care for a dog about <strong>$${dogAnnual.typical} a year</strong>. Prices vary by roughly ${SPREAD}% across states: the same visit costs <strong>${fmt(exam.typical * sorted[0].m)}</strong> typical in ${sorted[0].name} and <strong>${fmt(exam.typical * sorted[sorted.length - 1].m)}</strong> in ${sorted[sorted.length - 1].name}. The sortable table below compares every state, indexed to the national average (index 100).</p>
  </div></section>

  <section><div class="container prose">
    <h2>Vet cost comparison table (2026)</h2>
    <p>Click any column header to sort. The cost index expresses each state relative to the national average (100). Ranges are planning estimates — low to high for a typical clinic in that state, not quotes.</p>
    <div style="overflow-x:auto;">
    <table class="cost-table" id="state-cost-table">
      <thead><tr>
        <th data-sort role="button" tabindex="0" style="cursor:pointer;">State ↕</th>
        <th data-sort class="num" role="button" tabindex="0" style="cursor:pointer;">Cost index ↕</th>
        <th data-sort class="num" role="button" tabindex="0" style="cursor:pointer;">Routine exam ↕</th>
        <th data-sort class="num" role="button" tabindex="0" style="cursor:pointer;">ER exam ↕</th>
        <th data-sort class="num" role="button" tabindex="0" style="cursor:pointer;">Annual routine vet care (dog) ↕</th>
      </tr></thead>
      <tbody>
        <tr style="background:rgba(15,118,110,0.07);font-weight:600;"><td data-v="0">United States (average)</td><td class="num" data-v="1">100</td><td class="num" data-v="${exam.typical}">$${exam.low}–$${exam.high}</td><td class="num" data-v="${er.typical}">$${er.low}–$${er.high}</td><td class="num" data-v="${dogAnnual.typical}">$${dogAnnual.typical}</td></tr>
${tableRows}
      </tbody>
    </table>
    </div>
    <p class="muted" style="font-size:14px;">Annual routine vet care covers wellness exams, core vaccines, and routine bloodwork for a healthy adult dog — it excludes emergencies, dental cleanings, and chronic conditions. Cat routine care runs roughly ${Math.round((1 - catAnnual.typical / dogAnnual.typical) * 20) * 5}% less. Estimate your own total in the <a href="/dog-cost-calculator/">dog</a> or <a href="/cat-cost-calculator/">cat cost calculator</a>.</p>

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

    <div style="border:1px solid var(--border, #E5E7EB); border-left:4px solid #0F766E; border-radius:8px; padding:16px 20px; margin:28px 0; background:rgba(15,118,110,0.04);">
      <strong>Cite or share this data</strong>
      <p style="margin:8px 0 6px; font-size:15px;">This table is free to reference, quote, or reproduce with attribution. Suggested citation:</p>
      <p style="margin:0; font-size:14px; font-style:italic;">PetPlanWise, &ldquo;Vet Costs by State (2026)&rdquo; — petplanwise.com/guides/vet-costs-by-state/</p>
    </div>

    <h2>Related cost guides</h2>
    <ul>
      <li><a href="/guides/vet-visit-cost-without-insurance/">Vet visit cost without insurance</a> — the full out-of-pocket picture.</li>
      <li><a href="/guides/emergency-vet-visit-cost/">Emergency vet visit cost</a> — what the ER exam fee leads to.</li>
      <li><a href="/guides/why-are-vet-bills-so-expensive-in-2026/">Why are vet bills so expensive?</a> — the inflation behind these numbers.</li>
      <li><a href="/vet-bill-calculator/">Vet bill calculator</a> — build a procedure-level estimate.</li>
    </ul>
  </div></section>

  <section><div class="container">
    <h2>FAQ</h2>
    <div class="faq" style="max-width: var(--readw)">
      <details><summary>${FAQ_VISIT_Q}</summary><p>${FAQ_VISIT_A}</p></details>
      <details><summary>${FAQ_BILLS_Q}</summary><p>${FAQ_BILLS_HTML}</p></details>
      <details><summary>Which state has the most expensive vet care?</summary><p>${MOST}. A routine exam in these markets typically runs ${fmt(top5[4].examTyp)}–${fmt(top5[0].examTyp)}.</p></details>
      <details><summary>Which state has the cheapest vet care?</summary><p>${LEAST}. A typical routine exam there costs around ${fmt(bottom5[0].examTyp)}.</p></details>
      <details><summary>How much does a vet visit cost in my state?</summary><p>Find your state in the table above — the routine-exam column shows the low–high range for a standard wellness visit. Nationally it is $${exam.low}–$${exam.high}, with $${exam.typical} typical.</p></details>
      <details><summary>Why do vet costs vary so much by state?</summary><p>Clinic rent, staff wages, insurance overhead, and the local mix of specialty/ER hospitals all track regional cost of living. The cheapest-to-most-expensive spread is roughly ${SPREAD}%.</p></details>
      <details><summary>How were these numbers calculated?</summary><p>${METHOD}</p></details>
    </div>
  </div></section>

  <section><div class="container" style="padding: 12px 0 8px;">
    <div class="reviewer-block">
        <span class="avatar" aria-hidden="true">PC</span>
        <div>
          <div class="who">Fact-checked by PetPlanWise Editorial</div><div class="who-meta" style="font-size:12px;color:var(--muted, #6B7280);font-weight:400;margin-top:2px;">Cost methodology cross-referenced with published AAHA, AVMA, NAPHIA, and Banfield data. <a href="/editorial-standards/">Read our editorial standards</a> — no individual veterinarian endorsement.</div>
          <div class="meta">Cost data reviewed June 2026 · methodology audited quarterly</div>
        </div>
      </div>
  </div></section>

<section><div class="container sources">
    <h2>Sources</h2>
    <ul>
      <li><a href="https://www.bls.gov/cpi/" rel="noopener" target="_blank">BLS CPI — veterinary services</a></li>
      <li><a href="https://www.carecredit.com/vetmed/costs/" rel="noopener" target="_blank">CareCredit — published veterinary procedure cost ranges</a></li>
      <li><a href="https://www.aaha.org/aaha-guidelines/2019-aaha-canine-life-stage-guidelines/" rel="noopener" target="_blank">AAHA Canine Life Stage Guidelines</a></li>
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
  var dirs = {};
  table.querySelectorAll('th[data-sort]').forEach(function (th, idx) {
    function sortBy() {
      var dir = dirs[idx] = -(dirs[idx] || -1);
      var rows = Array.prototype.slice.call(tbody.rows, 1); // keep US-average row pinned
      rows.sort(function (a, b) {
        var av = a.cells[idx].getAttribute('data-v'), bv = b.cells[idx].getAttribute('data-v');
        var an = parseFloat(av), bn = parseFloat(bv);
        if (!isNaN(an) && !isNaN(bn)) return (an - bn) * dir;
        return av.localeCompare(bv) * dir;
      });
      rows.forEach(function (r) { tbody.appendChild(r); });
    }
    th.addEventListener('click', sortBy);
    th.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sortBy(); } });
  });
})();
</script>
</body>
</html>
`;

const outDir = path.join(ROOT, 'guides', 'vet-costs-by-state');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'index.html'), html);
console.log('Wrote guides/vet-costs-by-state/index.html');
console.log('Top 5:', list5(top5));
console.log('Bottom 5:', list5(bottom5));
console.log('States in table:', states.length);
