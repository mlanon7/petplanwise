# PetPlanWise SEO audit and action plan — for Codex review

- **Date:** 2026-12-10
- **Site:** https://petplanwise.com (repo `mlanon7/petplanwise`, live commit `535cda72`, asset version `20261210a`)
- **Prepared by:** Claude, from a `claude-seo` 2.7.1 full audit (11 specialist reviewers) plus manual checks against the repo
- **Raw evidence:** `seo-audit/petplanwise.com-audit/` (gitignored): `findings/*.md|json`, `fixes/`, `raw/crawl-summary.json`, `screenshots/`

## What we want from Codex

Review Part 2 (the action plan) against the repo and tell us:

1. Which tasks you agree with, which you would drop, and which are mis-prioritized.
2. Any task whose proposed implementation is wrong or risky for this codebase (static HTML, one-shot generators, `--check` gates, cache-bust by renamed files).
3. Anything the audit missed that matters more than what is listed.
4. For the five open decisions in Part 3, your recommendation.

Please write your response to `audit/CODEX_REVIEW_OF_SEO_PLAN_2026-12-10.md`. Verify claims against the worktree or the live URL, not a stale checkout (see `.claude/lessons/09-audit-the-live-state.md`). Do not make code changes in this pass.

## Constraints any plan must respect

- Static HTML/CSS/vanilla JS, no build. Bulk changes go in a one-shot script in `scripts/`, committed with the result.
- Numbers live in `assets/data/csv/*.csv` and come from the engine (`scripts/lib-engine.js`); do not hand-type figures into pages.
- After any CSS/JS change: `node scripts/bump-cache-bust.js` (four places must agree).
- Gates before shipping: `npm test` (35), `validate-consistency.js`, `gen-state-figures.js --check`, `gen-vet-costs-by-state.js --check`, `gen-vet-price-report.js --check`, `check-observed-raw.js`, `check-faq-schema.js`, `check-table-rows.js`.
- Brand position: no lead forms, email gates, quote funnels or pop-ups; no owner personal name (author is "PetPlanWise Editorial"); no emojis; planning ranges, not quotes; no individual clinics named.
- Standing content rule: no new breeds, pages or guides without Search Console data showing demand.
- Owner priority (2026-12-07): traffic and credibility before affiliate revenue.

## How reliable each finding is

| Finding | Status |
|---|---|
| 285 pages crawled, all 200, 196 sitemap URLs all indexable | Measured by the crawler; all 196 fetched directly |
| `/compare/?a=` variants canonicalize to `/compare/` | Verified by Claude with curl |
| Duplicate "Quick answer" on 5 state pages, stray "&" on Arizona, "40+ guides", $150 vs $200 | Verified by Claude in source |
| Trailing-slash canonical mismatch (reviewer flagged, "unverified") | **False positive.** `/about` makes one 308 to `/about/` |
| "2 homepage images missing alt" | **False positive.** Both are decorative icons with `alt=""` beside text labels |
| "Dog calculator redirects to preset query string" | Not a redirect. `calculator.js` writes state with `history.replaceState` |
| Lab performance numbers | Single run per page on system Chrome; no field data |
| Brand grounding check (0 of 6) | WebSearch proxy, not a live assistant test |
| State-page uniqueness 38% | Reviewer's own 5-word-phrase proxy; treat as an estimate |
| Keyword table | No volumes or ranks; difficulty inferred from who ranks |
| Competitor attributes | From SERP snippets only; pages not fetched |
| Backlinks | No data source; cannot be scored |

---

# Part 1 — Full audit


### Executive verdict

**SEO Health Score: 79/100.** The site is technically clean: all 285 crawled pages return 200, there are no broken links, and every AI crawler is allowed. The main problem is outside the site. The brand doesn't show up in search grounding, and it has no off-site entity signals. On the site, the problems are layout shift and some thin state pages.

- **Business type:** publisher and tool site (calculator-first pet cost content, close to "your money or your life" territory).
- **Single biggest lever:** make the brand a recognizable entity. That means Organization schema with `sameAs`, consistent profiles that link back, and citations for the vet price report and 50-state data page.
- **Top 3 blockers:**
  1. 0 of 6 grounding queries surfaced the site, and the name collides with Pet Plan and PDSA PetWise.
  2. Lab CLS of 0.23–0.46 on guide and calculator pages, most likely from the Inter font swap.
  3. State pages sit at about 38% unique content, against a 60% target. Five of them also repeat the "Quick answer" block.

### Coverage and data limitations

| Item | Value |
|---|---|
| Pages crawled | 285 (267 HTML + 18 CSV), crawl complete, 0 errors |
| Sitemap URLs | 196 in 5 child sitemaps; every indexable page is listed |
| Tools used | render_page, crawl_site, sitemap_discovery, transport_check, page_checks, content_quality, metadata_template, Playwright (system Chrome), WebSearch, Common Crawl |
| Unavailable | GSC, GA4, CrUX, PageSpeed Insights (HTTP 429, no key), DataForSEO, Moz, Bing Webmaster |
| Caveats | Performance figures are single-run lab data. Keyword volume and rank are not measured. Assistant visibility comes from a WebSearch proxy. |

### Weighted score breakdown

| Category | Weight | Score | Points | Takeaway |
|---|---|---|---|---|
| Technical SEO | 22% | 92 | 20.2 | Clean; the only waste is `/compare?a=` duplicates |
| Content Quality | 23% | 82 | 18.9 | Strong trust signals; thin state pages; fact conflicts |
| On-Page SEO | 20% | 80 | 16.0 | Long descriptions; breed H1 doesn't answer the price question |
| Schema | 10% | 76 | 7.6 | No Organization node; calculators lack WebApplication |
| Performance (lab) | 10% | 72 | 7.2 | CLS on guides and calculators; breed hero LCP 2.7s on mobile |
| AI Search Readiness | 10% | 58 | 5.8 | Open to crawlers, invisible as an entity |
| Images | 5% | 70 | 3.5 | WebP + srcset good; 2 missing alts; no charts |
| **Total** | 100% | | **79.2** | |

### Keyword opportunities and questions

Volume, difficulty and position are not measured, because no GSC or keyword tool is connected. Difficulty is inferred from who ranks in the SERP. The questions come from question mining, not live People Also Ask boxes.

| Keyword | Intent | Difficulty (SERP-inferred) | Opportunity | Target |
|---|---|---|---|---|
| how much does a dog cost per year | informational/commercial | high | medium | /guides/average-cost-of-owning-a-dog |
| cost of owning a dog calculator | commercial/tool | medium | high | /dog-cost-calculator |
| cat cost calculator | commercial/tool | medium | high | /cat-cost-calculator |
| average cost of owning a cat per year | informational | high | medium | /guides/average-cost-of-owning-a-cat |
| lifetime cost of owning a dog vs cat | informational | high | medium | /guides/dog-vs-cat-lifetime-cost |
| are cats cheaper than dogs | informational | high | medium | /guides/dog-vs-cat-lifetime-cost |
| golden retriever cost of ownership per year | informational | high | medium | /breeds/golden-retriever-cost |
| french bulldog cost per year | informational | high | medium | /breeds/french-bulldog-cost |
| dog acl surgery cost | informational/commercial | high | medium | /guides/dog-acl-surgery-cost |
| dog broken leg surgery cost | informational | medium | medium | /guides/dog-broken-leg-cost |
| cat dental cleaning cost | informational | high | medium | /guides/cat-dental-cleaning-cost |
| cat dental extraction cost | informational | medium | high | /guides/cat-dental-extraction-cost |
| emergency vet visit cost without insurance | informational | high | medium | /guides/emergency-vet-visit-cost |
| emergency vet cost calculator | commercial/tool | medium | high | /emergency-vet-cost-calculator |
| vet visit cost without insurance | informational | high | low | /guides/vet-visit-cost-without-insurance |
| vet bill calculator | commercial/tool | medium | medium | /vet-bill-calculator |
| is pet insurance worth it | commercial | high | low | /guides/is-pet-insurance-worth-it |
| pet insurance vs savings account | commercial | medium | high | /pet-insurance-vs-savings |
| lemonade vs embrace pet insurance | commercial | high | low | /guides/lemonade-vs-embrace-pet-insurance |
| average vet cost by state | informational | medium | high | /guides/vet-costs-by-state |
| why are vet bills so expensive | informational | medium | medium | /guides/why-are-vet-bills-so-expensive-in-2026 |
| puppy first year cost | informational | high | medium | /guides/puppy-first-year-cost |
| compare dog breeds cost side by side | commercial/tool | medium | high | /compare |
| dog cost comparison by breed | informational | medium | medium | /compare |

| Question | Answered on site | Page |
|---|---|---|
| Are cats cheaper than dogs? | Yes | /guides/dog-vs-cat-lifetime-cost |
| How much does a dog cost per year? | Yes | /guides/average-cost-of-owning-a-dog |
| How much does a cat cost per year? | Yes | /guides/average-cost-of-owning-a-cat |
| How much is an emergency vet visit without insurance? | Yes | /guides/emergency-vet-visit-cost |
| How much does dog ACL surgery cost? | Yes | /guides/dog-acl-surgery-cost |
| How much does a cat dental cleaning cost? | Yes | /guides/cat-dental-cleaning-cost |
| Is pet insurance worth it or should I save instead? | Yes | /pet-insurance-vs-savings |
| Which is better, Lemonade or Embrace? | Yes | /guides/lemonade-vs-embrace-pet-insurance |
| Why are vet bills so expensive? | Yes | /guides/why-are-vet-bills-so-expensive-in-2026 |
| What is the most expensive state for vet care? | Yes | /guides/vet-costs-by-state |
| How much does a golden retriever cost per year? | Yes | /breeds/golden-retriever-cost |
| What do I do if I cannot afford a vet bill? | Yes | /guides/cant-afford-vet-bill |
| Is pet insurance cheaper than CareCredit? | Yes | /guides/pet-insurance-vs-carecredit |
| How much does a dog cost over its lifetime by size? | Yes | /guides/small-vs-large-dog-lifetime-cost |
| How much does a dog spay or neuter cost at a low-cost clinic? | Yes | /guides/dog-spay-cost |
| Does pet insurance cover dental cleanings? | **No** | /guides/is-pet-insurance-worth-it |

| Gap | Type | Priority | Effort |
|---|---|---|---|
| Pet dental insurance coverage and wellness plan exclusions | missing answer on existing topic | medium | low |
| Dog and cat TPLO vs other ACL repair price split by region | depth gap vs insurer pages | high | low |
| Breed cost ranking hub (annual and lifetime, all breeds) | missing hub | high | medium |
| Dog vs cat cost-comparison pillar tied to calculators | cluster consolidation | high | medium |
| State pages: differentiated local vet cost content | thin geographic spokes | medium | medium |
| Vet bill payment options and assistance (CareCredit, payment plans, nonprofits) | partially covered | medium | low |
| Senior cat cost and chronic conditions (kidney, hyperthyroid, diabetes) lifetime pillar | cluster hub missing | medium | medium |
| Small-animal and other pets (rabbit, guinea pig, bird) | out of scope | low | high |
| Dog dental/ear/skin condition costs beyond current set (e.g. pyometra, IVDD, pancreatitis) | procedure gap | medium | medium |

### Competitor snapshot

These attributes come from SERP titles and snippets only; the competitor pages were not fetched.
- **Omni Calculator:** ranks first for the head "cost of owning a dog" calculator term on domain authority.
- **Small procedure-calculator sites** (dog.it.com and similar): compete directly on procedure queries.
- **Insurer and lender editorial pages** (Lemonade, CareCredit, GoodRx Pets): dominate the insurance and procedure head terms.

PetPlanWise has the edge on tools, sourcing and having no funnel, and the weakest authority of the group. It should compete on long-tail procedure, state and breed queries.

### AI and agent readiness

- **Crawlers:** GPTBot, ChatGPT-User, ClaudeBot, Claude-Web, PerplexityBot, Google-Extended and CCBot are allowed. OAI-SearchBot and Claude-SearchBot are allowed through `*`.
- **Citability:** 66/100. The vet price report and `/guides/vet-costs-by-state/` are the most citable pages.
- **Agent accessibility tree:** clean on the homepage and dog calculator (no unnamed controls). The Lighthouse agentic fraction wasn't measured, because PageSpeed Insights returned 429.
- **Discovery files:** `llms.txt` is missing, Markdown delivery is absent, and WebMCP is absent. All of these are optional.
- **Grounding check (WebSearch proxy):** 6 queries (2 brand, 2 category, 2 use-case). The site appeared 0 times and was cited 0 times. The recheck is on 2027-01-09.
- **Off-site entity:** no `sameAs` is declared and no profiles were verified. The name collides with Pet Plan and PDSA PetWise, and no fact contradictions were found.

### Top copy-paste fixes (full files in `fixes/`)

1. **Organization JSON-LD** for the homepage: `fixes/01-organization-schema.jsonld`.
2. **WebApplication JSON-LD** for the 5 calculators: `fixes/02-webapplication-dog-calculator.jsonld`.
3. **Duplicate quick answer:** remove the second "Quick answer" block on AZ, GA, IL, NC and PA (`fixes/06-copy-and-offsite.md`).
4. **noindex on `/compare/?a=` variants and raw CSVs:** `fixes/05-robots-additions.txt`.
5. **Preload the breed hero:**
   ```html
   <link rel="preload" as="image" type="image/webp" imagesrcset="/breeds/golden-retriever-cost/hero-720.webp 720w, /breeds/golden-retriever-cost/hero.webp 1600w" imagesizes="(min-width: 900px) 320px, 92vw" fetchpriority="high">
   ```
   This matches the page's existing `<source>` sizes. Generate it per breed in the breed template.

### Category findings

#### Technical SEO (92)

Works: 285/285 crawled pages return 200, 0 broken internal links, 0 redirect chains; HTTP->HTTPS and www->apex in one 308 hop; HSTS preload-eligible; TLS 1.3; Valid sitemap index, robots.txt allows search and AI crawlers; Static HTML: full content without JavaScript

- **[Medium] 71 /compare?a=<breed> parameter URLs are crawlable duplicates.** Crawl found 71 parameter URLs with identical title, description and H1 (149 words each). All canonicalize to /compare/ (verified), so this is crawl budget waste, not an indexing error. 72 internal links point at them. *Fix:* Keep the canonical; add <meta name="robots" content="noindex,follow"> when a query string is present, or link to /compare/ with a fragment instead of a query. *Verify:* GSC Pages report: "Alternate page with proper canonical" count for /compare/?a= stops growing.
- **[Low] 18 raw CSV files under /assets/data/csv/ are crawlable.** CSV files return 200 text/csv with no X-Robots-Tag (verified on breeds.csv). *Fix:* Add X-Robots-Tag: noindex for /assets/data/csv/* in vercel.json unless the CSVs are meant to rank as datasets. *Verify:* curl -I shows x-robots-tag: noindex on a CSV URL.
- **[Low] CSP lacks script-src/default-src, object-src and base-uri.** Transport check of the response headers. *Fix:* Tighten the Content-Security-Policy header in vercel.json; test GA4 and Ahrefs analytics afterwards. *Verify:* securityheaders.com grade and no console CSP errors.

#### Content Quality (82)

Works: Strong trust signals: sources page, corrections, changelog, editorial standards, open CSV data; Breed pages 607-1,400 words with unique tables; no templated metadata across 196 pages; Sampled page (Beagle) scored 97 on content_quality.py with 0 filler hits

- **[Medium] Duplicate "Quick answer" on 5 state pages.** Arizona, Georgia, Illinois, North Carolina and Pennsylvania state pages carry a "Quick answer:" lede paragraph and a separate <h2>Quick answer</h2> section (verified in source). *Fix:* Remove one of the two blocks in the state generator and regenerate. *Verify:* grep -ci "quick answer" returns 1 for every state page.
- **[Medium] Cross-page fact conflicts.** Homepage says "40+ guides" (75 exist). dog-surgery-cost title floor $150 vs description $200. Vet price report title says "39 States and D.C." while the body says prices were collected in all 50 states and D.C. (40 of 51 had enough clinics). Arizona table row "Valley fever testing & (endemic)" has a stray ampersand. *Fix:* Correct the guide count, align the surgery floor to the figure the page data supports, decide the report title wording, fix the row label. *Verify:* Re-crawl shows consistent figures; no stray "& (" in state pages.
- **[Medium] State pages are thin relative to the location gate.** 25 state pages, median 647 words; 8 at 414-475 words (AZ, FL, GA, IL, NY, NC, PA, TX). Unique 5-gram share averages 38% (proxy; target 60%). *Fix:* Add state-specific content (local cost drivers, observed clinic medians from the vet price report, licensing or climate factors) before adding any new state pages. *Verify:* Uniqueness proxy rises above 50%; GSC impressions on state pages.
- **[Low] E-E-A-T capped by anonymous editorial identity.** E-E-A-T 72/100 (Trust 90, Authority 58). The no-named-reviewer choice is deliberate. *Fix:* Raise Experience without a personal name: document clinic price collection method and counts on the report and methodology pages. *Verify:* Methodology page states collection date, sample size and exclusion rules.

#### On-Page SEO (80)

Works: No missing or duplicate titles, descriptions or H1s outside the /compare group

- **[Low] 19 meta descriptions over 160 characters; 1 title at 70 characters.** Crawl metadata. Five worst cases with proposed rewrites in fixes/04-titles-and-descriptions.csv. *Fix:* Apply the CSV rows (two need owner confirmation). *Verify:* Re-crawl: desc_len <= 160 on edited pages.
- **[Medium] Breed page H1 framed as a calculator, SERP wants a direct price answer.** SXO: "how much does a golden retriever cost" SERP is ~85% editorial answers; page H1 is "Golden Retriever cost calculator" at 634 words. *Fix:* Lead with the question-form H1 and a one-sentence price answer, keep the calculator below. *Verify:* GSC CTR and average position on breed "cost" queries over 28 days.
- **[Low] Inconsistent state page title patterns.** Mix of "AZ", "Florida", "Across Texas", "Cost" vs "Costs". *Fix:* Normalize in the state generator. *Verify:* All 25 titles follow one pattern.

#### Schema / Structured Data (76)

Works: No JSON-LD parse errors across 198 pages; BreadcrumbList on 189, Article on all guides, Dataset on data pages

- **[Medium] No Organization node on the homepage.** Homepage WebSite has only a name-only publisher stub; no logo, no sameAs. *Fix:* Paste fixes/01-organization-schema.jsonld; add sameAs once profiles exist. *Verify:* Rich Results Test detects Organization with logo.
- **[Medium] Main calculators lack WebApplication schema.** Only /pet-cost-simulator/ has it. *Fix:* Use fixes/02-webapplication-dog-calculator.jsonld as the template for all five calculators. *Verify:* Schema validator shows WebApplication on each calculator.
- **[Info] FAQPage on 165 pages.** Google retired FAQ rich results on 2026-05-07; no SERP benefit, AI benefit unconfirmed. *Fix:* Keep as is; do not expand. *Verify:* n/a

#### Performance (CWV) (72)

Works: TTFB ~50 ms desktop; scripts defer/async; 389-691 KB per page

- **[High] Layout shift on guide and calculator pages (lab).** Single-run lab CLS: pet-surgery-cost 0.456 desktop / 0.227 mobile; dog calculator 0.311 desktop. Blocking Google Fonts cut guide CLS from 0.42 to ~0.13, pointing at Inter font-swap reflow. *Fix:* Self-host Inter with a size-adjusted fallback (or font-display: optional); reserve space for the calculator note, sticky amount and consent banner. *Verify:* Lab CLS < 0.1 on both pages; CrUX CLS once a key is configured.
- **[Medium] Breed hero LCP 2.72s on throttled mobile.** Golden Retriever page, lab, single run. *Fix:* Add <link rel="preload" as="image" imagesrcset=... imagesizes=...> for the hero. *Verify:* Lab mobile LCP < 2.5s.
- **[Low] ~70 KB of calculator CSVs load on every page.** Including guides with no calculator. *Fix:* Load csv-loader only where a calculator mounts. *Verify:* Network panel on a guide shows no CSV requests.

#### AI Search Readiness (58)

Works: All AI crawlers allowed; static HTML; Dataset pages with method and dates are highly citable; Agent accessibility tree clean on homepage and dog calculator (no unnamed controls)

- **[High] Brand is not surfaced by search grounding.** 0 of 6 WebSearch-proxy queries surfaced petplanwise.com; "PetPlanWise" returns other products (name collision with Pet Plan, PDSA PetWise). No sameAs, no verified off-site profiles found. *Fix:* Organization schema with sameAs; consistent brand profiles linking back; promote the vet price report and 50-state data page for citations. *Verify:* Recheck the 6 queries on 2027-01-09.
- **[Low] No llms.txt, no Markdown delivery, Lighthouse agentic fraction unmeasured.** llms.txt 404; PSI returned 429 without an API key. *Fix:* Optional: publish an owner-approved llms.txt; rerun Lighthouse with a key. *Verify:* GET /llms.txt returns 200.
- **[Medium] No images or charts on key data pages.** Multi-modal dimension 25/100; vet price report and pillar guides are text and tables only. *Fix:* Add a chart (e.g. state median exam fee) with descriptive alt text to the two data pages. *Verify:* Image appears in Google Images for the report topic.

#### Images (70)

Works: Breed heroes ship WebP with a 720px srcset; hero has fetchpriority=high

- **[Withdrawn] 2 homepage images without alt text.** False positive: both are decorative icons with `alt=""`.
- **[Low] All Articles share one og-image.png.** Schema scan. *Fix:* Per-guide social images later; low priority. *Verify:* Distinct og:image per guide.

#### Supplementary

- **Backlinks:** there isn't enough data to score them. The domain isn't in Common Crawl's web graph yet, and no Moz or Bing keys are set. Use the GSC Links report and Bing Webmaster Tools, which are free and need site ownership.
- **Search experience:** the average gap score is 62. The only page-type mismatch is the breed page, rated MEDIUM; the calculator, surgery and state-data pages match their SERPs. All four pages are weakest on media.
- **Visual and mobile:** no horizontal overflow, and touch targets pass. The mobile consent bar covers about 15% of the viewport. The breed calculator sits below the first mobile screen.

---

# Part 2 — Detailed action plan

Each task lists: why, exact files, steps, how to verify, risk, and effort. Tasks are ordered by the sequence I would ship them. Release A is safe mechanical work; Release B changes layout and templates; Release C is off-site and content.

## Release A — correctness and markup (one commit, about half a day)

### A1. Remove the duplicate "Quick answer" on 5 state pages
- **Why:** AZ, GA, IL, NC and PA show a generated "Quick answer:" lede and then an older hand-written `<h2>Quick answer</h2>` section. The two quote different figures (Arizona: lede "$2,360 a year", section "$1,300–$4,400 per year"), so this is also a number-consistency defect.
- **Files:** `states/{arizona,georgia,illinois,north-carolina,pennsylvania}-pet-cost/index.html`; lede is written by `scripts/gen-state-figures.js:52`.
- **Steps:** One-shot script `scripts/dedupe-state-quick-answer-2026-12.js` that deletes the `<h2>Quick answer</h2>` heading and its following `<p>`. Before deleting, move any state-specific sentence worth keeping (e.g. Arizona's Valley fever and rattlesnake drivers) into the existing cost-drivers section without its dollar range. Check whether the page's FAQ JSON-LD quotes the deleted range.
- **Verify:** `grep -ci "quick answer"` is 1 on all 25 state pages; `gen-state-figures.js --check`, `check-faq-schema.js`, `validate-consistency.js` pass.
- **Risk:** Low. **Effort:** Low.

### A2. Fix three copy errors
- **Arizona row label:** `states/arizona-pet-cost/index.html:54` reads "Valley fever testing &amp; (endemic)". Change to "Valley fever testing (endemic)". Run `check-table-rows.js`.
- **Guide count:** `index.html:521` says "40+ guides"; the site has 75 guide pages. Change to "75 guides" only if a script keeps it current, otherwise "70+ guides".
- **Dog surgery floor:** `guides/dog-surgery-cost/index.html` title, `og:title` and `twitter:title` say "$150–$8,000"; the description, `og:description` and the page's own lede say "$200–$8,000". Change the three titles to $200. (The page's cheapest private-vet row is $200; the $50 row is low-cost clinics, which the lede excludes.)
- **Verify:** `validate-consistency.js`; grep shows no "$150–$8,000".
- **Risk:** Low. **Effort:** Low.

### A3. Organization JSON-LD on the homepage
- **Why:** The homepage `WebSite` node has a name-only publisher. There is no logo and no `sameAs`, and the brand name collides with "Pet Plan" and PDSA "PetWise".
- **Files:** `index.html` `<head>`; draft in `seo-audit/petplanwise.com-audit/fixes/01-organization-schema.jsonld`.
- **Steps:** Add one `Organization` node with `@id` `https://petplanwise.com/#org`, name, url, logo (the header logo already used for favicon and share cards). Point the `WebSite.publisher` and every guide's `Article.publisher` at that `@id` in a later sweep. Leave `sameAs` out until profile URLs are confirmed (Part 3).
- **Verify:** Rich Results Test; JSON parses.
- **Risk:** Low. **Effort:** Low.

### A4. WebApplication JSON-LD on the five calculators
- **Why:** Only `/pet-cost-simulator/` has it.
- **Files:** `dog-cost-calculator/`, `cat-cost-calculator/`, `vet-bill-calculator/`, `emergency-vet-cost-calculator/`, `pet-insurance-vs-savings/` (`index.html` each); template in `fixes/02-webapplication-dog-calculator.jsonld`.
- **Steps:** One-shot script adding a `WebApplication` node (`applicationCategory: FinanceApplication`, `operatingSystem: Any`, `offers.price: 0`, `isAccessibleForFree: true`). No ratings or review counts.
- **Verify:** Schema validator on each page.
- **Risk:** Low. **Effort:** Low.

### A5. Keep `/compare/?a=` variants and raw CSVs out of the index
- **Why:** 71 breed pages link to `/compare/?a=<breed>`. Each variant is a 149-word page with the same title; canonical already points to `/compare/`. 18 CSVs are crawlable with no `X-Robots-Tag`.
- **Files:** `vercel.json` `headers`.
- **Steps:** Add `X-Robots-Tag: noindex, follow` for `/compare/` when query key `a` is present (Vercel `has` condition), and `X-Robots-Tag: noindex` for `/assets/data/csv/(.*)`. Do not block either in robots.txt (a blocked URL cannot be seen as noindex, and the CSVs are fetched by the calculators).
- **Checked:** the vet price report download is `/assets/data/csv/observed-clinic-prices.csv`, inside that folder, and its `Dataset` schema cites it as `contentUrl`. The rule must exclude that file (list the other 17 explicitly or use a negative pattern), otherwise the dataset download is de-indexed.
- **Verify:** `curl -I` on a variant and a CSV shows the header; calculators still load data.
- **Risk:** Low to medium (a wrong `source` pattern could noindex `/compare/` itself). **Effort:** Low.

### A6. Title and description trims
- **Files:** `guides/cat-urinary-blockage-cost/`, `guides/dog-allergy-testing-cost/`, `guides/cat-dental-extraction-cost/`; rows in `fixes/04-titles-and-descriptions.csv`.
- **Steps:** Apply the three confirmed rows. 16 more descriptions exceed 160 characters; trim only those where the cut-off hides the price.
- **Risk:** Low. **Effort:** Low.

## Release B — layout stability and templates (needs a cache bump)

### B1. Stop the layout shift on guides and calculators
- **Why:** Lab CLS 0.456 desktop / 0.227 mobile on `/guides/pet-surgery-cost/`, 0.311 desktop on `/dog-cost-calculator/` (good is under 0.1). Blocking Google Fonts cut the guide's CLS to about 0.13, so most of it is Inter swapping in. Note an earlier measurement in this project read 0.34–0.37 while another read 0, so this has been disputed twice; measure before and after.
- **Files:** every page `<head>` (lines tagged `data-ppw-inter`), `assets/css/site.css`, `assets/js/calculator-<V>.js`, `assets/js/layout-<V>.js`.
- **Steps:**
  1. Self-host Inter (variable woff2, latin subset) under `/assets/fonts/`, preload it, and declare `@font-face` with `font-display: swap`.
  2. Add a fallback `@font-face` (local Arial) with `size-adjust`, `ascent-override`, `descent-override` matched to Inter, and put it second in the font stack.
  3. Reserve height for `.calc-note` and `.calc-sticky-amt` (min-height), and make the consent bar overlay content without pushing it.
  4. Remove the Google Fonts `<link>` tags in a sweep script.
- **Verify:** Lab CLS under 0.1 on both pages, mobile and desktop, three runs each; visual check that text metrics look unchanged.
- **Risk:** Medium (touches all pages and the font). **Effort:** Medium.

### B2. Preload the breed hero
- **Why:** Golden Retriever mobile LCP 2.72s in the throttled lab.
- **Files:** 71 breed pages; extend `scripts/add-breed-hero-srcset.js`.
- **Steps:** Add `<link rel="preload" as="image" type="image/webp" imagesrcset="…/hero-720.webp 720w, …/hero.webp 1600w" imagesizes="(min-width: 900px) 320px, 92vw" fetchpriority="high">`, matching the existing `<source>`.
- **Verify:** Lab mobile LCP under 2.5s; one image request, not two.
- **Risk:** Low. **Effort:** Low.

### B3. Load calculator CSVs only where a calculator mounts
- **Why:** About 70 KB of CSV loads on guides with no calculator.
- **Files:** `assets/data/csv-loader-<V>.js`, guide pages that include it.
- **Steps:** In the loader, return early unless the page has `[data-calculator]` (or another consumer). Check `layout.js` hub search and any guide widgets first.
- **Verify:** Network panel on a guide shows no CSV requests; `npm test` passes.
- **Risk:** Medium (hidden consumers). **Effort:** Low.

### B4. Answer-first breed pages
- **Why:** The SERP for "how much does a golden retriever cost" is about 85% editorial answers; the page H1 is "Golden Retriever cost calculator".
- **Files:** 71 breed pages; template string at `scripts/add-twelve-breeds.js:633`.
- **Steps:** H1 "How much does a <Breed> cost?", then one sentence with the engine's yearly and first-year range (from `lib-engine.js`), then the existing calculator. Keep the title tag pattern unless Search Console shows it underperforming.
- **Open point for Codex:** is the H1 change worth the risk on pages already getting impressions for "calculator" terms? An alternative is to keep the H1 and add the answer sentence only.
- **Verify:** `validate-consistency.js`; 28-day Search Console CTR and position on breed "cost" queries.
- **Risk:** Medium. **Effort:** Medium.

## Release C — content depth and entity (weeks 2–8)

### C1. Deepen the 25 state pages
- **Why:** Median 647 words; 8 pages at 414–475; about 38% unique wording.
- **Steps:** Add per-state observed clinic medians from the vet price report data (states with 3+ clinics only, same wording rules as the report), the state's multiplier and what drives it, and one or two cited local factors. Normalize the title pattern. No new state pages until this is done.
- **Verify:** `gen-state-figures.js --check`, `check-observed-raw.js`; uniqueness proxy above 50%.
- **Risk:** Medium (figures must come from data). **Effort:** Medium to high.

### C2. Charts on the two data pages
- **Why:** The most citable pages have no images.
- **Steps:** Inline SVG bar chart of state median exam fees on `/vet-price-report/` and `/guides/vet-costs-by-state/`, generated by the existing generators from the same data, with a text alternative.
- **Risk:** Low. **Effort:** Medium.

### C3. Build the brand entity (off-site)
- **Steps:** Consistent "PetPlanWise" profiles linking back; add confirmed URLs to `sameAs`; continue pitching the vet price report and the 50-state data page to journalists and data-roundup pages. No paid links, no posts without per-item approval.
- **Verify:** Re-run the 6 grounding queries on 2027-01-09; referring domains in Search Console Links.
- **Risk:** Low. **Effort:** High, ongoing.

### C4. Connect measurement
- **Steps:** Google API key for the plugin (CrUX, PageSpeed, Search Console) and Bing Webmaster verification. This replaces lab guesses with field data and unlocks backlink data.
- **Owner-only:** needs account access.

### C5. Content gaps, gated on Search Console demand
- Breed cost ranking hub (links the 71 breed pages), dog-vs-cat pillar, TPLO vs other ACL repair split, a dental-insurance coverage section. Build only where Search Console shows impressions.

### C6. Low priority
- Tighten the CSP (`script-src`, `object-src`, `base-uri`).
- Optional `llms.txt` with owner-approved copy; name OAI-SearchBot and Claude-SearchBot in robots.txt.
- Per-guide social images.

## Deliberately not planned

- Adding FAQPage schema (no SERP feature since May 2026); the existing 165 stay.
- Any lead form, email gate or insurer quote widget.
- A named individual reviewer.
- New state or breed pages.

---

# Part 3 — Open decisions

1. **Vet price report title.** "…in 39 States and D.C." (states with enough clinics) or wording that reflects collection in all 50 states and D.C.? Claude's lean: keep 39, because it is the number with medians, and say "50 states surveyed" in the description.
2. **Homepage guide count.** Exact and scripted, or "70+"?
3. **Breed H1.** Question-form H1, or keep the H1 and add an answer sentence?
4. **CSV indexing.** noindex all raw CSVs, or leave the download CSV for the report indexable as a dataset?
5. **`sameAs` URLs.** Which profiles are live and should be declared (Pinterest, Qwoted, others)?

# Part 4 — 30-day recheck (2027-01-09)

- Re-run the 6 grounding queries in `seo-audit/petplanwise.com-audit/findings/geo.md`.
- Rich Results Test on the homepage and dog calculator.
- Lab CLS on the surgery guide and dog calculator.
- Search Console: `/compare/?a=` and CSV URLs not indexed; impressions on state and breed pages.

---

# Part 5 — Revised plan after Codex review (2026-12-10)

Codex's review is in `CODEX_REVIEW_OF_SEO_PLAN_2026-12-10.md`. I accept it in full. Part 2 above is superseded by this section where they differ.

## Shipped in the first patch (2026-12-10)

| Item | What changed |
|---|---|
| A1 | Removed the legacy `<h2>Quick answer</h2>` block on AZ, GA, IL, NC, PA. Its ranges matched no engine output, so it was removed and not relabelled. The local context it carried (metros, Valley fever, heartworm, Lyme) is still covered lower on each page. |
| A2 | Arizona row label fixed; homepage count now "70+ guides"; dog surgery floor aligned to $200–$8,000 in the title, social titles, Article headline, both FAQ answers (visible and JSON-LD) and the guides hub card. |
| Report title | Generator now emits "Vet Price Report 2026: What Clinics Post, by State". The description separates collection (all 50 states and D.C.) from exam medians (39 states and D.C.). |
| A3 | Homepage JSON-LD is now a graph: `Organization` (`#organization`, logo) and `WebSite` whose publisher points to it. No `sameAs`, no founding date. |
| Deploy hygiene | `seo-audit/` added to `.vercelignore`. |
| Sitemaps | `lastmod` bumped for the nine changed URLs and the three child sitemaps. |

Script: `scripts/seo-patch-2026-12-10.js`. All gates passed.

## Changed by the review

| Item | Before | Now |
|---|---|---|
| A4 WebApplication | Release A, all five calculators as FinanceApplication | Optional, later; truthful category per tool |
| A5 compare variants and CSVs | Add `X-Robots-Tag` rules | Deferred. Canonical stays. No CSV rule unless Search Console shows an unwanted file indexed |
| A6 metadata | Apply three rows plus trims | Selective; fact-check each against the page; record a query baseline first |
| B1 layout shift | Self-host Inter, fallback metrics, reserve heights, all at once | Reproduce first (three cold runs per viewport, both templates), identify the shifting elements, then the smallest change that works |
| B2 hero preload | All 71 breed pages | Pilot on a few breeds; prove one image request and no regression |
| B3 CSV loading | Gate the loader on `[data-calculator]` | Remove loader includes only from templates confirmed to have no consumer; test compare, quiz, galleries, offers |
| B4 breed pages | Question-form H1 on 71 pages | Keep the H1; pilot an answer sentence on a few pages chosen from Search Console |
| C1 state pages | Deepen all 25 | Pilot on pages with impressions; observed and modeled figures kept distinct |
| C2 charts | New charts on both data pages | Report already has a map and table; add a figure only for a distinct reader question |
| C4 measurement | Week 2+ | Moved to the front |
| C5, C6 | Planned | Deferred until demand is shown |

## Next, in order

1. **Search Console export (owner).** Pages, queries and devices for the last 28 days, plus index status. This decides the breed and state pilots.
2. **Layout-shift baseline.** Three cold runs per viewport on `/guides/pet-surgery-cost/` and `/dog-cost-calculator/`, with the shifting elements named.
3. **Performance and content pilots**, shipped separately, each widened only after the sample improves.
4. **Recheck on 2027-01-09** against comparable periods.

Scores (79/100), the 38% uniqueness figure and the 0-of-6 search probes are discovery notes, not release gates.
