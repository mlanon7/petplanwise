# PetPlanWise growth plan (December 2026)

- **Written:** 2026-12-07, against commit `ea09dc71` (live asset version `20261206h`).
- **Status:** draft for owner review. Nothing in it has been executed.
- **Goal set by the owner:** make the site read as a professional, useful publication rather than a hobby, bring in far more visitors, and only then add partners. Aim at large outcomes, not small commissions. Do not invent anything.
- **Who executes:** the routed agents in this repo. `/run-phase <N>` dispatches each item to `builder` (Sonnet) or `judge` (Opus), and a fresh `judge` reviews every item before it is committed.
- **This file is public** (the GitHub repo is public; `docs/` is kept off the live site by `.vercelignore`). It carries no personal names and no prospect lists. Those stay in the gitignored `_research/` folder.

---

## 0. How to run this plan

1. The owner reads sections 3, 7 and 8 and answers the decisions in section 8 (or says "use the recommendations").
2. Phase 0: commit this file and the edits to `.claude/commands/run-phase.md`, `.claude/agents/builder.md`, `.claude/agents/judge.md`. Docs only; nothing on the site changes.
3. For each phase in section 7, in order: `/run-phase <N>`. The dispatcher checks the gates, routes each item by its **Route** column, has every item reviewed, runs the phase-close checks, makes one commit, and **stops before pushing**. Pushing to `main` deploys to production.
4. Phase 5 collection (RP2) writes only to the private `_research/` folder, so it can run in a second session while phases 1 to 3 edit the site.
5. After each push: wait for the deploy, re-check the phase's "Done when" lines on the live site, then run `INDEXNOW_KEY=<key> node scripts/ping-indexnow.js`.

Item ids use two letters (TR, DS, PH, NX, RP, OR, AI, ME, HK) so they never collide with `docs/UPGRADE-PLAN-2026-12.md` (A1 to J5).

---

## 1. Where the site stands (measured 2026-12-07)

Sources: Google Search Console (28 days), Ahrefs dashboard and Ahrefs Web Analytics (30 days), and scripts run against this repo. Nothing here is an estimate unless it says so.

**Search Console, 28 days**

| Measure | Value |
|---|---|
| Clicks | 1,150 |
| Impressions | 244,000 |
| Click-through rate | 0.5% |
| Average position | 6.7 |
| Share of impressions on phones | 77% (188,496) |
| Clicks per day, Nov 28 to Dec 5 | 33 rising to 79 (cause not established) |
| Clicks through Google's AI answers (Generative AI report) | 580, from 64,100 impressions; 142 pages cited |

**Click-through by position (top 1,000 queries: 72,296 impressions, 225 clicks)**

| Position | Impressions | Clicks | Rate |
|---|---|---|---|
| 1 to 3 | 3,156 | 53 | 1.7% |
| 5 to 8 | 35,032 | 85 | 0.24% |
| 8 to 10 | 19,905 | 23 | 0.12% |

**Query groups:** breed price 23,800 impressions (position 7.8); vet visit cost 20,100 (7.6); procedure cost 11,500 (8.4); "near me" 2,800 (3.2).

**Sections:** guides 177,560 impressions and 892 clicks; breed pages 61,363 and 169; state hubs 1,947 and 14.

**Ahrefs:** Domain Rating 2; 751 referring domains; 739 organic keywords (up 325); about 2,500 visitors in 30 days; AI mentions 1,200 prompts (AI Overviews 425, AI Mode 231, ChatGPT 0). Web Analytics: 87.4% of visits are one page; 1.2 pages per visit; 57.4% organic, 40.6% direct; 70.4% from the U.S.

**Who holds page one for the same searches:** Bankrate, Yahoo Finance, This Old House, Lemonade, MetLife, ConsumerAffairs, Insurify, Rover, Dogster, Hepper, A-Z Animals.

**The repo:** 195 URLs in five sitemaps (71 breed pages, 75 guides, 25 state hubs, 5 calculators, 19 core pages). `npm test` passes (23 assertions plus the consistency check).

**Outreach so far:** five data-asset pitches sent in June 2026, no replies. Fifteen shelter embed drafts were prepared in June; whether they were sent is not recorded. A Qwoted source profile is live.

Per-page baselines are in Appendix C.

---

## 2. Rules that bind every item

From `CLAUDE.md`, the portfolio docs, and the owner's standing instructions. A change that breaks one of these is rejected regardless of benefit.

**Carried over**

- Static HTML, CSS, vanilla JS. No build step, no framework, no bundler. The only dev dependency is `sharp`.
- Numbers live in `assets/data/csv/*.csv` with `source_url` and `last_reviewed`. No dollar figure is typed into HTML or JS where a CSV value exists.
- Any CSS or JS change needs the cache bump (`.claude/commands/bump-cache.md`). HTML-only and CSV-only changes do not.
- More than about two pages changed the same way: a one-shot script in `scripts/` with exact match-count assertions and a `--dry` mode. Commit the script and the result. If a generator owns the page, change the generator.
- `npm test` passes before every commit. Stage files explicitly; never `git add -A` or `git add .`.
- No lead forms, email gates, pop-ups, lead-marketplace widgets or time-pressure copy. No partner link without a visible disclosure next to it.
- Planning ranges, never a single number. Every estimate keeps its "not a vet quote" line.
- No emojis and no filler phrases in published copy.
- Never commit `pitch-urls.txt`, anything in `_research/`, or the untracked files under `.claude/commands`, `.claude/lessons`, `.claude/prompts`. Leave `scripts/audit-ahrefs-check.js`, `scripts/gen-brand-images.js` and `scripts/gen-cover-pets.js` alone.

**Changed or added for this plan**

- **Author identity** stays "PetPlanWise Editorial" with no personal name on the public site, unless the owner answers decision D1 with yes. Then a name appears only on the surfaces named in TR6 and TR8, with wording the owner has approved.
- **New pages:** none, except `/vet-price-report/` (item RP5), which needs decision D3.
- **Nothing invented.** A figure with no source is removed or labelled as our estimate with its basis. No reviewer, credential, study, sample size or process is claimed unless it exists. If an agent cannot source something, it leaves it out and reports that.
- **Clinic data:** clinic names and URLs never leave `_research/`. Public output is aggregates only, and a cell with fewer than 3 clinics is not published.
- **Outreach:** agents write drafts and lists; the owner sends. No paid links, no link exchanges. Prospect data lives only in `_research/`.
- **Accounts:** agents never log in, type passwords, accept terms or create accounts. Dashboards are read through the owner's signed-in Chrome.
- **Never run `sed -i` on HTML in Git Bash.** It rewrites line endings across the whole file. Use a node script that reads and writes UTF-8 and leaves untouched bytes alone.
- **Protect what already earns citations.** On a page that receives clicks from AI answers (Appendix C), the first sentence that states the answer stays word for word unless it is wrong. Move text around it; do not rewrite it.
- **Generators own these pages:** `guides/vet-costs-by-state/` (`scripts/gen-vet-costs-by-state.js`, plus the section between the `<!-- observed-prices -->` markers owned by `scripts/gen-observed-prices-2026-12.js`); `/changelog/` and `/data/` (`scripts/add-open-data-pages.js`). Edit the generator, run it, and confirm `node scripts/gen-vet-costs-by-state.js --check` prints "matches the generator".
- **Changelog:** a commit that touches `assets/data/csv/` shows its raw subject on `/changelog/` unless its hash is in `NOTES` in `scripts/add-open-data-pages.js`. Add the hash (reader text, or `null` to hide) and a dated `MANUAL` entry for anything a reader should know.
- The dispatcher stops and asks before every push.

---

## 3. What limits growth

**What the numbers say**

1. The site is found but not chosen. Most searches show it around position 7, where it gets about one click in 400 views. In the top three it gets about one in 60. The difference between those two rows in section 1 is worth more than any new page.
2. Position is held by sites with far more authority. Domain Rating is 2. The 751 referring domains have not raised it, which suggests most are low-value links; that needs checking in Ahrefs (ME1).
3. About half of all clicks already arrive through Google's AI answers. The page cited most is the 50-state table: an original, structured, sourced data page. That is the one thing working at scale, and it points at what to make more of.
4. Phones are 77% of the audience. On the top page the answer paragraph runs 117 words and two tables are wider than the screen (Appendix C).
5. Page claims and page data have drifted apart. Examples found by script on 2026-12-07:
   - `procedures.csv` takes 39 of its 60 rows from CareCredit, but only 14 of 75 guides list CareCredit in their Sources.
   - Every guide and breed page carries the same line, "cross-referenced with published AAHA, AVDC, AVMA, NAPHIA, and Banfield data" and "methodology audited quarterly". The cat X-ray guide's only listed source is the BLS price index, which holds no X-ray prices.
   - Of 75 guides, 4 have no Sources section, 8 name sources without linking them, and 10 link only to home pages (for example `https://www.aaha.org/`). 45 link two or more specific source pages.
   - The About page shows a lifetime formula the calculator stopped using.
   - 13 of 21 base cost rows cite a 2021 ASPCA sheet (7) or nothing (6).
   - Nobody is named as responsible for the site; the Contact page tells readers to email for the publisher's details.

   A reader, a journalist or a quality rater who checks one of these finds a site that asserts more care than it shows. These are the "hobby" tells, and they are all fixable from inside the repo.

**What "big" requires (arithmetic on the site's own numbers, not a forecast)**

- If every impression the site has today earned the 1.7% rate it gets in the top three, 244,000 impressions would give about 4,100 clicks in 28 days, against 1,150 now. Better rankings on today's searches are worth roughly three to four times current traffic, and no more.
- Going past that needs more searches the site appears for, which follows authority: links and citations from sites that already have it.
- The earlier affiliate research (`_research/reports/`, private) put insurer and product income at tens of dollars a month even at 10,000 sessions. No route visible today turns this traffic level into large income.

So the plan does three things in order: remove the checkable defects (phases 1 to 4), build one asset nobody else has and that both journalists and AI answers can cite (phase 5), and put it in front of people who link (phase 6). Whether phases 5 and 6 earn links is not known. The June outreach got no replies, and that is the only data there is.

---

## 4. How items are written and routed

Each row: **ID**, priority, **Route**, what is wrong (with evidence), what to do, and a "Done when" line the reviewer can measure.

| Route | Who | Used for |
|---|---|---|
| **B** | `builder` agent (Sonnet) | Mechanical changes where the row names the file, the fix and the test |
| **J** | `judge` agent (Opus), job 1 | Anything that sets or moves a number, needs a source, writes published prose, or decides layout |
| **R** | research agent (`general-purpose`, web tools, Sonnet) | Reading clinic websites for RP2 and RP3; writes only to `_research/` |
| **D** | the dispatcher in the main session | Read-only dashboard work through Chrome; commits; the cache bump |
| **O** | the owner | Decisions, sending emails, anything behind a login |

Every B and J item is reviewed by a fresh `judge` (job 2) before commit. Priorities: P0 is a defect a reader can catch today; P1 improves the result; P2 is worth doing if cheap.

---

## 5. Workstreams

### 5A. Trust: what the pages claim must match what the data shows (TR)

| ID | Pri | Route | What is wrong | Do this | Done when |
|---|---|---|---|---|---|
| TR1 | P0 | J | `about/index.html` (the `<pre>` block under "How our calculators work") ends with `total_lifetime = total_annual × life_expectancy + first_year_one_time`. The engine (`assets/js/calculator.js`, the lifetime block near line 122) sums three life stages: 1 first year, senior years = 20% of lifespan (minimum 2, maximum 4), adult years = the rest, each with its own annual cost, plus one-time costs. | Rewrite the block to match the engine, including the breed multiplier if the engine applies one to the category cost. Read the code; do not copy this row. Add one plain sentence saying why (senior years cost more, so they are not applied to the whole life). | The formula on the page can be checked line by line against `calculator.js`; `grep -rn "life_expectancy" --include=*.html .` returns nothing; `.claude/lessons/04-phase-weighted-lifetime.md` still describes it correctly. |
| TR2 | P0 | J | Price sources on guides do not match the data (section 3, point 5). 47 guides embed a price widget with a `data-preset` key from `procedures.csv`. | Write `scripts/sync-guide-sources.js`. For each guide, collect the CSV rows it uses (its `data-preset` key, plus an explicit page-to-keys map in the script for pages that quote other rows). Between `<!-- price-sources -->` markers at the top of the page's Sources list, write one line per distinct source: source name, link to the row's `source_url`, "checked" plus the row's `last_reviewed`. Keep existing links below under "Clinical background" only where they are clinical guidance. Create the Sources section where it is missing. `--check` mode writes nothing and exits 1 on drift. Add the `--check` call to `npm test`. | Every guide with a price table lists at least one link equal to a `source_url` of a row it uses; no guide lacks a Sources section; `--check` exits 0. A guide whose figures have no CSV row is listed under OPEN, not patched with a guess. |
| TR3 | P0 | J | The reviewer block on 75 guides and 71 breed pages is one fixed sentence that is not true of each page, and "methodology audited quarterly" is not a recorded process (the site launched in May 2026; data reviews are logged in June and December). | One-shot script with count assertions (75 and 71). New `who-meta` text: "Prices come from the sources listed on this page and our open cost tables. How we check them. No individual veterinarian endorsement." with links to `/data/` and `/editorial-standards/`. New `meta` text: "Cost data reviewed <month year>" plus a link "what changed" to `/changelog/`. Keep "Fact-checked by PetPlanWise Editorial". Find and patch every generator that emits the block (`grep -ln "reviewer-block" scripts/`). | 146 pages changed, 0 left with the old sentence; `grep -rn "audited quarterly" --include=*.html .` returns nothing; generators emit the new block. |
| TR4 | P1 | J | `/about/` "Data sources" and `/editorial-standards/` "How we research" list AVMA, ASPCA, BLS, Banfield and others as a "blend". After the December audit the CSVs cite iii.org (APPA), ASPCA, NAPHIA, CareCredit, Embrace, PetMD, Merck, Cornell, AAHA, ACVS and others. `/editorial-standards/` also says figures are updated quarterly and describes a medical review. `/sources/` has not been compared with the CSVs. | Write `scripts/list-cited-sources.js`: for every CSV, print each `source_url` host, row count and newest `last_reviewed`. Rewrite the two lists from its output. For each process claim on `/editorial-standards/` (update cadence, medical review, corrections callouts), either point to the thing in the repo that makes it true or reword it to what is actually done. Add any host missing from `/sources/`. | Every source named on the three pages appears in the script output and the reverse; the review report lists each process claim with its evidence. |
| TR5 | P1 | B | Six guides have no `author` in their JSON-LD: `cat-vaccine-cost`, `dog-vaccine-cost`, `emergency-vet-visit-cost`, `kitten-first-year-cost`, `pet-insurance-vs-savings`, `puppy-first-year-cost`. | Give each the same `Article` block (author, publisher, `datePublished`, `dateModified`) the other guides carry. Dates from `git log --follow` for the file. | 75 of 75 guides have `Article` JSON-LD with all four fields; every JSON-LD block on those pages parses. |
| TR6 | P1 | J, then O | Needs **D1 and D4**. Nobody is named as responsible for the site. | Add "Who runs PetPlanWise" to `/about/` above "What we do". With D1 yes: name, credentials, role, a plain statement that the publisher is an engineer and analyst and not a veterinarian, and why the site exists. With D1 no: the same section about the publishing entity without a person. Draft 120 to 180 words in the conversation; commit only the wording the owner approves. Add `AboutPage` JSON-LD and extend the home page `Organization` node (`founder` only with D1 yes; `sameAs` only for profiles that exist). | The owner has approved the text in writing; schema parses; the page states plainly that no veterinarian runs the site. |
| TR7 | P1 | B | Needs **D4**. `/contact/` says to email for "our full registered entity details". | Replace that sentence with the entity name and city and state the owner supplies. Add `legalName` and `address` (locality and region only) to the `Organization` node. | Contact shows who publishes the site and where; no street address unless the owner asks for one. |
| TR8 | P1 | J | Needs **D1 yes**. Skip otherwise. | Add "Written by <name>, <credentials>. Not a veterinarian." to the reviewer block (script, 146 pages plus generators) and change JSON-LD `author` to a `Person` whose `url` is `/about/`; keep `publisher` as the organization. | 146 pages carry the byline; `author` is a `Person` on all guides; nothing implies veterinary review. |
| TR9 | P1 | J | Needs **D2 yes**. No licensed veterinarian has reviewed any page. | Write `_research/vet-reviewer-brief.md` (private): the pages to review (the medical-cost guides in Appendix C, in impression order), what review covers (clinical descriptions and "when it is needed" sections, not prices), what the reviewer signs, how they are shown (name, degree, license state, date, a short profile on `/about/`), that the reviewer is paid and independent, and what to verify before hiring (license number and state board lookup, conflicts of interest). No fee figure; the owner gets quotes. | The owner can send the brief unchanged to a candidate. |
| TR10 | P1 | J | After a reviewer has signed off on specific pages. | Script adds "Medically reviewed by <name>, <degree>, <date>" and JSON-LD `reviewedBy` to exactly the pages reviewed, and removes "no individual veterinarian endorsement" from those pages only. Update `/editorial-standards/`. | The reviewed-page list in the script equals the reviewer's signed list. |

### 5B. Data: fresh, sourced, and guarded (DS)

| ID | Pri | Route | What is wrong | Do this | Done when |
|---|---|---|---|---|---|
| DS1 | P0 | J | `base-costs.csv`: seven rows cite the 2021 ASPCA sheet (dog preventatives, grooming, training, license; cat litter, preventatives, dental). | For each row look for a 2024-or-later public source, in this order: CareCredit cost studies, Synchrony Lifetime of Care 2025, APPA figures as reproduced by iii.org, BLS Consumer Expenditure Survey, then others with the reason stated. Where one is found and supports a different range, change the row, set `source_url`, bump `last_reviewed`. Where none is found, keep the value and the ASPCA link and say so. Add a `source_note` column to `base-costs.csv` (confirm the loader and tests ignore an extra column, as they do for `procedures.csv`) recording what was checked. Add a `MANUAL` changelog entry per changed row. | Each of the 7 rows has a 2024-or-later source or a `source_note` naming the sources checked on which date; the methodology table on `/about/` matches; `npm test` passes; the report lists how the default dog and cat annual totals moved. |
| DS2 | P0 | J | Six `base-costs.csv` rows have no source: dog vaccines, boarding, supplies; cat vaccines, supplies, grooming. Four `insurance-monthly-premium.csv` rows have none either: dog puppy, dog senior, cat kitten, cat senior (only the two adult rows cite NAPHIA). | Vaccines: if `procedures.csv` has sourced vaccine rows, derive the annual figure from them and record the arithmetic in `source_note` instead of keeping a second number. Insurance life-stage rows: find how they were derived (`git log -p` on the file), then source them or record the derivation in a `source_note` column. Others: source as in DS1, or label "PetPlanWise estimate" with the basis in `source_note`. | No row in either file has both an empty `source_url` and an empty `source_note`; rows that remain estimates are labelled as estimates wherever they are shown; the DS5 allow-list in `scripts/validate-consistency.js` is deleted and `npm test` still passes. |
| DS3 | P1 | J | Cat dental pages: `guides/cat-dental-extraction-cost` quotes "$150–$1,500" and a per-tooth table with no source; `procedures.csv` `dental_extraction_cat` low 400 and high 780 are unverified; `guides/cat-dental-cleaning-cost` says $250–$900 where CareCredit's cat range is $300–$682. `procedures.csv` row `radioiodine` has no source. | Source each figure or remove it. Where the page and the CSV disagree, the CSV row (once sourced) wins and the page follows. | Every dollar figure on the two pages traces to a CSV row or a source cited on the page; `radioiodine` has a source or a note. |
| DS4 | P1 | B | CareCredit's per-state figures ($57, $127 and others) are typed into the template in `scripts/gen-vet-costs-by-state.js`. | Move them to `assets/data/csv/external-benchmarks.csv` (`key,value,unit,source_url,source_note,last_reviewed`) and read them in the generator. Do this in the same task as PH1 (same file). | No CareCredit dollar literal remains in the generator; `--check` prints "matches the generator". |
| DS5 | P1 | J | Nothing stops an unsourced or stale row from coming back. | Extend `scripts/validate-consistency.js`: fail when a row in `base-costs.csv`, `procedures.csv` or `insurance-monthly-premium.csv` has neither `source_url` nor `source_note`, or when `last_reviewed` is more than 18 months old. Until DS2 (phase 3) deals with them, the ten rows DS2 names are let through by an explicit key list, with a `shortcut:` comment naming DS2; nothing else is let through. | The validator fails on a copy of the CSV with one other source blanked (show the output) and passes on the real files; the allow-list holds exactly those ten keys. |
| DS6 | P2 | B | `/vet-bill-calculator/` was not opened in a browser after the hip-surgery row was split into dog and cat rows. | Open it at 1440 and 390 wide. With Dog selected the FHO line shows the dog row; with Cat, the cat row; totals equal the CSV values. | The report gives the three values read from the page next to the CSV values. |

### 5C. Phones: the answer on the first screen (PH)

Baseline in Appendix C. Measure in a 390 by 844 frame on the local server (`node local-server.js`, port 4173).

| ID | Pri | Route | What is wrong | Do this | Done when |
|---|---|---|---|---|---|
| PH1 | P0 | J | `guides/vet-costs-by-state/` (59,603 impressions, 292 clicks, 190 of them from AI answers): the answer paragraph is 117 words and ends at y=778; the first heading is below the first screen; there is no way to jump to a state in a 51-row table; sort headers have no `aria-sort`. | In `scripts/gen-vet-costs-by-state.js`, order the top as: (1) H1 and date line, unchanged; (2) the first two sentences of the current paragraph, word for word (through "…$55 in Louisiana."); (3) a "Your state" `<select>` with 51 options that shows that state's routine exam, ER exam and annual figures on one line, links to the state hub where one exists (`STATE_HUBS`), and scrolls to and highlights its table row; (4) the table; (5) a new heading "How these numbers are made" holding the rest of the old paragraph. Inline vanilla JS, under 40 lines, no dependency; the page works with JS off. Sort controls become `<button>` inside `<th>` with `aria-sort`. The page has no calculator widget (only a link to one): stop loading `calculator-*.js` and `csv-loader-*.js` there if the header, footer and consent banner from `layout-*.js` still work without them. Fire `ppwTrack("state_select", {state})`. Title, meta description and FAQ stay as they are. | At 390 by 844 the two sentences and the select end above y=844; choosing a state shows four figures equal to its table row; `aria-sort` changes on sort; `--check` passes; JSON-LD parses; no figure on the page changed (diff the numbers before and after). |
| PH2 | P0 | B | Tables wider than the screen give no sign that they scroll. At 390 wide: two on `vet-costs-by-state` (450 and 751 px in a 335 px column), one on `pet-surgery-cost` (398), one on `cat-bloodwork-cost` (420). `.cost-table` is `display:block; overflow-x:auto` under the phone breakpoint (`assets/css/site.css` near line 679). | In `site.css`: keep the first column in view when the table scrolls sideways (`position: sticky; left: 0` with a solid background from the theme tokens) and add an edge shadow that shows only while more content lies off-screen. Light and dark themes. Needs the cache bump. | On the three pages at 390 wide: `document.documentElement.scrollWidth` is not larger than the viewport; each wide table shows the edge cue and keeps its first column visible when scrolled; contrast of the sticky cells passes in both themes. |
| PH3 | P1 | J | On breed pages the answer starts at y=566 on a phone because the photo sits above it (French Bulldog, Labrador, Beagle measured; 71 pages share the template). On a real phone the browser bars leave about 660 to 700 px, so the answer ends below the fold. | Under the phone breakpoint, show the quick-answer paragraph before the photo. Prefer CSS (`order`) if the two share a flex or grid parent; otherwise a one-shot script moves the node on 71 pages and in the breed generators. Desktop layout does not change. | At 390 by 844 on `french-bulldog-cost`, `labrador-retriever-cost`, `beagle-cost` and two others: answer top at or above y=300 and bottom at or above y=620; 1440-wide screenshots before and after are the same; no layout shift added. |
| PH4 | P2 | J | First paragraphs over 60 words on `pet-surgery-cost` (69) and `pet-sedation-anesthesia-cost` (67). | Keep the first sentence word for word; move detail into the next paragraph. | First paragraph is 60 words or fewer on both; the first sentence is unchanged. |

### 5D. After the answer: find out where readers go before building anything (NX)

87% of visits see one page. On guides the price widget already sits right under the answer (y=463 to 710 on a phone), so the obvious next step exists. What is not known is whether people use it.

| ID | Pri | Route | What is wrong | Do this | Done when |
|---|---|---|---|---|---|
| NX1 | P1 | D | No reading has been taken of widget use, exits or consent rate. Events exist (`window.ppwTrack` in `layout.js`) but GA4 loads only after consent, so it sees part of the audience. | In GA4 (select the petplanwise property; it defaults to another site), 28 days: sessions, share with any calculator event, event counts by name, top exit pages. In Ahrefs Web Analytics: exit pages and pages per visit for the ten pages in Appendix C. Record in `docs/GROWTH-STATUS.md`. | The table is in `GROWTH-STATUS.md` with the consent caveat stated. |
| NX2 | P2 | J | Only if NX1 shows fewer than one in ten consenting sessions on guide pages touch the widget. | On three guides add one line directly above the widget, in the page's own words (for example "Change the numbers for your pet and your state"), and fire `ppwTrack("widget_prompt_view")`. Compare widget use after 28 days. Roll out by generator only if use rises; otherwise remove the line. | A before and after row per page in `GROWTH-STATUS.md`, and a recorded decision. |

No "related tools" strip, sticky bar or exit prompt is built on a guess.

### 5E. The posted-price report: one asset nobody else has (RP)

Needs **D3**. The December pilot read the prices that clinics post on their own websites in five states: 523 rows from 67 clinics, of which 355 prices from 65 clinics survived the rules (11 to 16 clinics per state). It produced a finding the site's modelled tables cannot: for spay and neuter surgery, the full-service median is 2.9 to 3.9 times the low-cost median. This workstream extends it to the other 45 states and the District of Columbia.

| ID | Pri | Route | What is wrong | Do this | Done when |
|---|---|---|---|---|---|
| RP1 | P0 | J | The collection rules live in one script's comments. The script is fixed to five states. | Freeze the protocol (Appendix A) as `_research/observed-prices/PROTOCOL.md`. Copy the generator to `scripts/gen-observed-prices.js` with `STATES` read from the files present and state names from `state-multipliers.csv`; the dated script stays as the record of the pilot. Add `scripts/check-observed-raw.js` (Appendix A, "File checks"). | Running the new generator on the five pilot files reproduces `assets/data/csv/observed-clinic-prices.csv` byte for byte. |
| RP2a | P0 | R | Unknown yield and cost per state. | Trial batch of six: two large (IL, PA), two mid-sized (CO, NC), two small (VT, WY). One research agent per state using the brief in Appendix B, run together. Each writes `_research/observed-prices/<ST>.csv`. | Six files pass `check-observed-raw.js`. The dispatcher reports clinics and usable prices per state, tool calls per agent, and whether each state met the minimum (Appendix A: a full-service exam cell with at least 3 clinics), from the generator's per-state printout. **Stop and show the owner before continuing.** |
| RP2b | P0 | R | The other 40 jurisdictions. | Same brief, six agents at a time. A state that cannot reach the minimum is recorded as such, not padded. | 51 files exist or the shortfall list names each missing state and why. |
| RP3 | P0 | J and R | Agent-read prices can be wrong. | For every state (including the five pilot states) a fresh agent reopens five rows chosen by script and confirms each price on the page. A failed row is corrected or flagged. Two or more failures in five: recollect the state. Log to `_research/observed-prices/VERIFY.md`. | Every published state has five confirmed rows dated within the collection window. |
| RP4 | P0 | J | Publishing must not leak clinic identity. | Run the generator. Add an assertion that no clinic name, URL host or `clinic_id` from the raw files appears in the public CSV or any generated HTML. | The assertion runs in the generator and passes; cells with fewer than 3 clinics are absent. |
| RP5 | P0 | J | No page presents the data as a report. | `scripts/gen-vet-price-report.js` builds `/vet-price-report/` from the aggregate CSV. Evergreen URL; the year goes in the title; the title states the number of states that met the minimum (Appendix A), whatever it is. Contents in order: H1 and collection dates; three to five findings computed by the script from the data (none written in advance); a tile-grid map of the states as inline SVG, one square per state with the full-service exam median printed in it, theme tokens for colour, "not enough clinics" where the minimum is not met; a sortable table (state, service, clinic group, median, number of clinics) with the PH2 treatment; full-service against low-cost; method; limits; CSV download; how to cite; a short "for journalists" paragraph with the contact address; `Dataset` and `Article` JSON-LD. Add to `sitemap-core.xml` and bump both `lastmod` values. | The page builds from the CSV with no typed figure; every number on it equals a CSV cell (script check); 390 and 1440 wide, light and dark, pass review; the map is readable without colour. |
| RP6 | P1 | B | The 5-state section on `vet-costs-by-state` and the state hubs do not point at the report. | Replace the section between the `<!-- observed-prices -->` markers with a three-sentence summary and a link, keeping the `#posted-clinic-prices` anchor. Script adds one line of posted-price medians to each of the 25 state hubs whose state met the minimum (idempotent, modelled on `scripts/fix-hub-er-lines-2026-12.js`). Link the report from `/data/`. | `gen-vet-costs-by-state.js --check` passes; hub lines equal CSV cells; no hub for a state under the minimum carries a line. |
| RP7 | P1 | D | Indexing. | After the push: IndexNow ping; in Search Console inspect the report URL and request indexing (the owner's signed-in Chrome). | Both done and noted in `GROWTH-STATUS.md`. |

Limits that go on the page, in plain words: clinics that post prices may not charge what other clinics charge; samples are small; some chain prices are the chain's own estimates; these are posted prices, not quotes.

### 5F. Telling people (OR)

Runs after RP5 is live. The owner sends everything.

| ID | Pri | Route | What is wrong | Do this | Done when |
|---|---|---|---|---|---|
| OR1 | P1 | D | The June shelter embed batch has no recorded outcome. | Read-only check of the site mailbox for those drafts and any replies; update the send log in `_research/outreach-playbook.md`. Drafts still unsent are six months old: list them for the owner to send, rewrite or drop. | The log shows sent, unsent or replied for each of the fifteen. |
| OR2 | P1 | J | No list of people who cover this subject by state. | For each state in the report, find up to three reporters or editors who wrote about vet prices or pet costs in the last 12 months. Record outlet, article URL, date and the contact route the outlet publishes. Store in `_research/press-list.md`. Leave out the five June recipients for the first wave; they have ignored two emails. | A list with a real article URL for every name. |
| OR3 | P1 | J | No pitch built on the new data. | One Gmail **draft** per person: 90 to 120 words, that state's two or three figures taken from the CSV, how it compares with the national figure, the report link, an offer of the state's table on request. No attachments. Nothing is sent. | Drafts exist; each figure in each draft equals a CSV cell (script the check). |
| OR4 | P1 | O | Sending. | Send five to ten a day; log replies in the playbook; answer data requests (the dispatcher can pull cuts). Keep answering Qwoted requests weekly. | Send log current. |

What to expect: unknown. The measure is linking domains with a Domain Rating of 30 or more, and Domain Rating itself (ME2), not email replies.

### 5G. AI answers and Bing (AI)

| ID | Pri | Route | What is wrong | Do this | Done when |
|---|---|---|---|---|---|
| AI1 | P1 | D | The Generative AI report lists 142 cited pages; only the top page's figure has been recorded. | Before PH1 ships, export the page list (clicks and impressions) to `_research/ai-citations-2026-12.csv`. Note the top 20 in `GROWTH-STATUS.md`. | File saved; top 20 recorded. |
| AI2 | P1 | D | Ahrefs shows no mentions in ChatGPT. Bing Webmaster Tools was not opened this session. | In Bing Webmaster Tools: pages indexed against the 195 in the sitemaps, sitemap status, top queries. Submit the sitemap if it is missing. If the owner is not signed in, list this for the owner. | Numbers recorded, or the item handed to the owner. |

### 5H. Measurement (ME)

| ID | Pri | Route | What is wrong | Do this | Done when |
|---|---|---|---|---|---|
| ME1 | P0 | J | `docs/GROWTH-STATUS.md` describes June 2026. | Rewrite the snapshot from section 1 and Appendix C. Keep the dashboard runbook. Correct the sitemap count (5) and page counts. In Ahrefs, record how many referring domains have a Domain Rating of 30 or more. | The file's first screen is true on the day it is committed. |
| ME2 | P1 | J | No routine. | Add `.claude/commands/growth-snapshot.md`: once a week, read the same nine numbers (clicks, impressions, rate, position, AI-answer clicks, pages cited, Domain Rating, linking domains at 30 or more, pages per visit) and append one row to a table in `GROWTH-STATUS.md`. About 15 minutes. | The command exists and the first row is in the table. |
| ME3 | P1 | D | Changes need a verdict. | 28 days after each of phases 2, 4 and 5 ships, compare the affected pages with Appendix C and write the result under the phase's name in `GROWTH-STATUS.md`. Rollback rule for PH1: if AI-answer clicks to `vet-costs-by-state` fall by more than half while the site's total AI-answer clicks do not, restore the old top of the page. | A dated comparison per phase. |

### 5I. Housekeeping (HK)

| ID | Pri | Route | Do this | Done when |
|---|---|---|---|---|
| HK1 | P0 | B | Add `"ea09dc71": null` to `NOTES` in `scripts/add-open-data-pages.js`; run it. | `/changelog/` shows no raw commit subject for that commit. |
| HK2 | P1 | B | `CLAUDE.md`, "When indexing fails": "6 children" becomes 5; the discovered-URL figure becomes 195. | Both lines corrected. |
| HK3 | P2 | B | Remove the dead `isBreedStatePage` code from `assets/js/layout.js` and its dated copy (3 references). Same task as PH2 (one cache bump). | `grep -c isBreedStatePage assets/js/*.js` is 0 everywhere; pages load without console errors. |
| HK4 | P1 | B | Add `.claude/lessons/11-sed-crlf-trap.md`: what happened (34 breed pages showed whole-file diffs), why, and the node pattern to use. | File exists, under 30 lines. |
| HK5 | P2 | B | `scripts/apply-base-audit-2026-12.js` still holds wording later removed from the site. Make it throw "already applied" at the top. | Running it exits with that message and changes nothing. |
| HK6 | P2 | B | Six breed pages said "a 11-year" until hand-fixed. Find any script that writes the breed "Quick answer" sentence (`grep -ln "Quick answer" scripts/`) and make it choose "a" or "an". | The generator is fixed, or the report states that no generator writes that sentence. |

---

## 6. What is deliberately not in the plan

| Not doing | Why |
|---|---|
| More breed pages, the other 25 state hubs, breed-by-state pages | State hubs earn 14 clicks in 28 days. Pages are not the constraint. |
| Supplement or Amazon affiliate articles; insurer applications | Deferred by the owner on 2026-12-07. Payouts at this traffic are tens of dollars. |
| Redesign, motion work, site search, a logo swap, design documents | No evidence any of them moves position or trust. |
| Title rewrites | The top ten titles already lead with the query and fit in 66 characters, and nine of ten carry a figure. Four vet-visit titles were changed on 2026-12-07 and need 28 days before they can be judged. |
| `llms.txt` | No evidence any major engine reads it. |
| A "related tools" strip, sticky bar or exit prompt | Not until NX1 shows where readers go. |
| End-of-life cost guides | Only if Search Console shows the queries; check during ME2. |
| Paid links, link exchanges, guest-post networks | Against the rules in section 2. |
| Display ads | The site's own rule: not before about 10,000 sessions a month. |

---

## 7. Sequencing

Each phase is one commit, passes `npm test`, and is checked on the live site before the next begins.

| Phase | Scope | Items | Needs | Cache bump | Rough size |
|---|---|---|---|---|---|
| **0. Approve** | Owner reviews; commit the plan and agent-file edits | (this file) | Owner's go | no | minutes |
| **1. Claims match data** | Fix what a careful reader can catch | HK1, HK2, HK4, HK5, HK6, TR1, TR2, TR3, TR4, TR5, DS3, DS5, DS6, ME1 | none | no | 1 to 2 sessions |
| **2. Phones** | The answer on the first screen of the top pages | AI1, NX1 (both first, as baselines), DS4 with PH1, PH2 with HK3, PH3, PH4 | none | yes | 1 session |
| **3. Fresh sources** | Replace 2021 and unsourced base costs | DS1, DS2 | none | no | 1 session, mostly research |
| **4. A named publisher** | Who runs the site | TR6, TR7, TR8 | D1, D4 | no | half a session plus owner text |
| **5. The price report** | Collect, verify, publish | RP1, RP2a (stop), RP2b, RP3, RP4, RP5, RP6, RP7 | D3 | yes (table and map CSS) | several sessions; collection can run beside phases 1 to 3 |
| **6. Tell people** | Lists and drafts; the owner sends | OR1, OR2, OR3, OR4, AI2 | D5; phase 5 live | no | 1 session plus owner time |
| **7. Vet review** | Brief, then rollout after sign-off | TR9, TR10 | D2 | no | brief: 1 hour; rollout depends on the reviewer |
| **Continuous** | Weekly numbers; 28-day verdicts; NX2 if warranted | ME2, ME3, NX2 | none | NX2: no | 15 minutes a week |

Order within phase 1: HK items; TR1 with TR4 (both edit `/about/`); TR5; TR3; DS3 (it changes `procedures.csv` sources, which TR2 reads and DS5 checks); TR2; DS5; DS6; ME1.

---

## 8. Decisions needed from the owner

| # | Decision | Recommendation | If yes | If no |
|---|---|---|---|---|
| **D1** | Put the owner's name and credentials on the site as founder and analyst (not as a veterinarian)? This reverses the current rule for this site; the portfolio's default is a named byline. | **Yes.** A site about money and animal health that names nobody reads as a hobby, and a journalist cannot quote "Editorial". An engineer's credentials do not make the medical content expert, which is what D2 is for; the wording must say so. | TR6 and TR8 run with the owner's approved wording. | TR6 runs without a person; TR8 is skipped. |
| **D2** | Pay a licensed veterinarian to review the medical-cost guides? | **Yes, after the report ships.** It is the only honest way to claim medical review. Cost is not known; get two or three quotes against the brief (TR9). | TR9 now, TR10 after sign-off. | Pages keep "no individual veterinarian endorsement". |
| **D3** | Go ahead with the 51-jurisdiction price collection? It is the one expensive step: about 46 research agents plus verification. | **Yes, with the six-state trial first** (RP2a), then decide on the rest with real yield and cost in hand. | Phase 5 runs. | Phases 1 to 4 still stand; the pilot section stays as it is; phase 6 has little to pitch. |
| **D4** | Show the publishing entity's name and city and state on Contact and About? | **Yes.** "Email us for our details" is a tell. | The owner supplies the exact name and location; TR7 runs. | TR7 is skipped. |
| **D5** | Will the owner send five to ten outreach emails a day for two to three weeks after the report is live? | Needed for phase 6 to do anything. If not, skip OR2 and OR3 rather than leave another pile of unsent drafts. | Phase 6 runs. | Phase 6 is reduced to OR1 and AI2. |

Also for the owner, not blocking: this file records traffic figures and will be public on GitHub once pushed, as `docs/GROWTH-STATUS.md` already is. Say so if the baseline should move to the private folder instead.

---

## 9. Money, later

Nothing in this plan adds a partner link. The gates from the earlier research still apply: more insurers at about 3,000 monthly visitors and after a lawyer has checked per-sale fees; product partners at about 5,000 to 10,000; display ads at about 10,000 sessions. The site is near the first gate now (about 2,500 visitors in 30 days), and the owner has chosen to wait. Revisit when the weekly table (ME2) shows 28-day clicks at three times the December figure, or when the report earns its first links from sites with a Domain Rating of 30 or more, whichever comes first.

---

## 10. What this plan did not inspect

- Bing Webmaster Tools and GA4 were not opened on 2026-12-07 (AI2, NX1).
- No real phone was used. Measurements came from a 390 by 844 frame in a desktop browser.
- `/sources/` and the lower half of `/editorial-standards/` were not compared with the CSVs line by line (TR4).
- Whether newer public sources exist for the 13 base cost rows is not known until DS1 and DS2 are done. Some may stay as labelled estimates.
- Whether small states have three clinics that post prices is not known until RP2a.
- The quality of the 751 referring domains was inferred from the Domain Rating, not checked (ME1).
- The rise in daily clicks in the first week of December has no established cause and may not last.
- Competitor pages were not studied beyond who ranks.
- The cost of the agent runs is not estimated; RP2a measures it.
- Field Core Web Vitals were not read.
- No script was found that writes the breed "Quick answer" sentence (HK6).

---

## Appendix A. Clinic price collection protocol

**What counts.** A price a veterinary clinic states on its own website or in a price list it links from that site. Chain price pages count and are marked. Not counted: prices from review sites, directories, news articles, forums or search-result snippets; prices obtained by phone, form or login.

**Services.** `office_exam`, `dog_spay`, `dog_neuter`, `cat_spay`, `cat_neuter`, `dental_cleaning`, `rabies_vaccine`. Nothing else.

**Clinic types.** `private_general`, `corporate_chain`, `low_cost_nonprofit`, `shelter_clinic`, `mobile`. The first two publish as "full-service", the last three as "low-cost".

**Target per state.** At least 12 clinics; at least 5 full-service clinics with a posted exam fee; at least 4 low-cost clinics; at least 5 cities, including the largest metro area and one town under 100,000 people; no more than 3 clinics from one metro area. Stop when the target is met or after about 40 searches and page reads, and report the shortfall. Do not pad with weaker sources.

**Raw file.** `_research/observed-prices/<ST>.csv`, private. Header, exactly:

```
state,clinic_id,city,clinic_type,service,species,weight_band,price_low,price_high,includes_notes,url,page_date_hint,accessed
```

- `clinic_id`: state code plus two digits (`CO01`), one per clinic.
- One row per posted price. A clinic that prices by weight gets one row per band, with the band as the clinic words it in `weight_band`. A "1-year" or "3-year" rabies shot goes in `weight_band` too.
- `price_low` and `price_high`: numbers without symbols, both always filled. A single price fills both with the same value. "From $X" or "starting at $X" fills both with X and puts "starting at" in `includes_notes`.
- `species`: `any`, `dog` or `cat`.
- Tiers: when a page posts more than one tier for the same service and weight band (dental grades, a second price table, "basic" and "comprehensive"), record only the basic tier, meaning the standard version with no add-ons (for dental: grade 1-2, or no extractions). Mention the other tiers in `includes_notes`, not as rows.
- `includes_notes`: what the price includes or excludes, in the clinic's terms; "under 6 mo" for juvenile prices; "surgery only" when a vaccine is sold only with surgery; "paused" or "discontinued" on each row whose service the clinic says is not running (only those rows).
- `page_date_hint`: `none`, a year (`2026`) or a year and month (`2026-03`): the effective or last-updated date the page gives for its prices. A copyright footer is not a price date. `accessed`: the date the page was read, `YYYY-MM-DD`.
- If a price cannot be read plainly from the page, leave the row out.
- The five pilot files also keep some rows for the record, flagged in `includes_notes` with "inferred", "garbled", "snippet", "not on the page" or "higher tier"; the generator drops them. New collection leaves such rows out instead.

**Rules applied by the generator** (`scripts/gen-observed-prices.js`): it refuses to run unless every raw file passes the file checks; one value per clinic per service (the midpoint of `price_low` and `price_high`); dog spay and neuter use the band containing 45 lb, else a band named "medium", else the unbanded price; juvenile prices only when no adult price is posted; the 1-year rabies price is preferred; rows flagged inferred, garbled, snippet, "not on the page" or "higher tier" are dropped; rows noted paused or discontinued are dropped (only those rows, not the clinic's other services); "surgery only" rows are dropped; cells with fewer than 3 clinics are not published. A `corporate_chain` price whose `page_date_hint` year is before the collection year is published as the chain's own estimate, and the note names its date. The collection window (`collected`, and the dates the page states) comes from the earliest and latest `accessed` dates. Output per state, service and group: number of clinics, median, 25th and 75th percentile, minimum, maximum.

**Group override.** `CLINIC_GROUP_OVERRIDE` in the generator moves one `clinic_id` to the other publication group when its `clinic_type` misstates its price tier, for example a private clinic that does only surgery and dental work at low-cost-level prices (CA08 in the pilot). Use it only when the collector's own row notes say so, add it at review time (never by the collecting agent), and give a one-line reason in the code.

**Minimum.** A state meets the minimum when its full-service `office_exam` cell has at least 3 clinics, so its map tile can show a median. The generator prints, per state, the clinics found and used, the cells published, the full-service exam clinics, and whether the minimum is met. A state under the minimum is reported, not padded.

**File checks** (`scripts/check-observed-raw.js`): header matches; `state` equals the file name; `clinic_type` and `service` are from the lists; `species` is `any`, `dog` or `cat`; prices are numbers, both filled, and low is not above high; `url` starts with `http`; `page_date_hint` is `none`, `YYYY` or `YYYY-MM`; `accessed` is a date; `clinic_id` matches the state; no duplicate of clinic, service, band and species among the rows the generator uses. The script cannot check the metro-area limit, the town under 100,000 people or the clinic targets; the agent reports those.

**Verification.** Five rows per state, chosen by `scripts/pick-verify-rows.js` (seeded by the state code, spread across clinics and services), reopened by a different agent. Record pass or fail and the price seen.

**Publication.** Aggregates only. The pilot states are re-verified in the same window so every state carries a check from the same period. The page gives the collection window, the count of clinics and prices, and the limits in section 5E.

**Conduct.** Read public pages at a normal pace. Do not submit forms, call, sign in, or copy page text. Record prices and what they include, nothing else.

---

## Appendix B. Brief for one state's research agent

```
Collect veterinary prices that clinics in <STATE NAME> (<ST>) post on their own websites.

Read first: _research/observed-prices/PROTOCOL.md. Look at _research/observed-prices/TX.csv
as an example of the format. Do not copy its rows.

Write: _research/observed-prices/<ST>.csv with exactly the protocol's header.
Write nothing else and edit no other file. Do not commit.

Target: at least 12 clinics; at least 5 full-service clinics (private_general or
corporate_chain) with a posted exam fee; at least 4 low-cost clinics (low_cost_nonprofit,
shelter_clinic or mobile); at least 5 cities including the largest metro area and one town
under 100,000 people. The state is only usable if at least 3 full-service clinics post an
exam fee, so look for those first.

Metro limit: no more than 3 clinics from one metro area (a city and its suburbs count as one
metro area). The file has no metro column and no script checks this, so keep count yourself.

Services only: office_exam, dog_spay, dog_neuter, cat_spay, cat_neuter, dental_cleaning,
rabies_vaccine.

Rules:
- Only prices you read on the clinic's own site or its own linked price list. Never from
  review sites, directories, articles or search snippets. If you cannot read it plainly on
  the page, leave it out.
- One row per posted price; weight bands and vaccine durations go in weight_band in the
  clinic's own words.
- Fill both price_low and price_high. A single price goes in both; a range goes low/high;
  "from $X" or "starting at $X" puts X in both and "starting at" in includes_notes.
- Tiers: if the page posts more than one tier for the same service and weight band (dental
  grades, a second price table, "basic" and "comprehensive"), record only the basic tier,
  the standard version with no add-ons (for dental: grade 1-2, or no extractions). Mention
  the other tiers in includes_notes, not as rows.
- species: any, dog or cat.
- page_date_hint: none, a year (2026) or a year and month (2026-03), taken from an effective
  or last-updated date the page gives for its prices. A copyright footer is not a price date.
  accessed: today's date as YYYY-MM-DD.
- Note what each price includes, and "starting at" where the clinic says so. Write "paused"
  or "discontinued" on each row whose service the clinic says is not running, and only on
  those rows.
- Do not call, fill in forms, sign in, or accept anything.
- Stop when the target is met or after about 40 searches and page reads.
- Before returning, run: node scripts/check-observed-raw.js <ST>.csv
  Fix every problem it reports. Return only when it prints "ok".

Return: clinics found by type; rows by service; cities covered, with the clinics per metro
area; which targets were missed and why; anything odd about the state (for example a chain
that prices by estimate, or a page with several price tiers).
```

Verification agent, per state: "Open these five URLs from `_research/observed-prices/<ST>.csv` (rows listed). For each, state the price you see for the named service and band, and whether it matches. Edit nothing." The dispatcher passes the rows.

---

## Appendix C. Baselines (2026-12-07)

**Search Console, 28 days, top pages**

| Page | Clicks | Impressions | Position |
|---|---|---|---|
| `/guides/vet-costs-by-state/` | 292 (190 from AI answers) | 59,603 | 6.0 |
| `/breeds/french-bulldog-cost/` | 69 | 23,796 | 7.4 |
| `/guides/pet-surgery-cost/` | 48 | 16,683 | 7.6 |
| `/guides/cat-x-ray-cost/` | 40 | 14,292 | 6.1 |
| `/guides/cat-bloodwork-cost/` | 72 | 12,044 | 5.1 |
| `/breeds/labrador-retriever-cost/` | 34 | 10,329 | 6.3 |
| `/breeds/beagle-cost/` | 14 | 7,871 | 7.8 |
| `/guides/vet-visit-cost-without-insurance/` | 13 | 6,989 | 9.5 |
| `/guides/puppy-first-year-cost/` | 45 | 6,785 | 5.8 |
| `/guides/pet-sedation-anesthesia-cost/` | 26 | 6,660 | 5.9 |

Next by impressions: parvo treatment (5,835), Siberian Husky (5,640), dog vs cat lifetime (5,324; 74 clicks), cat sedation (5,035; 51 clicks; position 3.7), dog sedation and anesthesia (4,599), pet ultrasound (4,191).

**Phone layout, 390 by 844 frame, local server** (pixels from the top of the page)

| Page | Answer paragraph starts / ends | Words in it | First H2 | Price widget | Tables wider than the screen |
|---|---|---|---|---|---|
| `vet-costs-by-state` | 317 / 778 | 117 | 854 | none (a link to the calculator) | 2 (450 and 751 px in 335) |
| `french-bulldog-cost` | 566 / 719 | 29 | 1,050 | 1,025 | none |
| `pet-surgery-cost` | 282 / 589 | 69 | 746 | 710 | 1 (398) |
| `cat-x-ray-cost` | 282 / 435 | 37 | 499 | 463 | none |
| `cat-bloodwork-cost` | 282 / 461 | 37 | 525 | 489 | 1 (420) |
| `labrador-retriever-cost` | 566 / 770 | 46 | 1,101 | 1,076 | none |
| `beagle-cost` | 566 / 796 | 53 | 1,101 | 1,076 | none |
| `vet-visit-cost-without-insurance` | 353 / 583 | 59 | 647 | 611 | none |
| `puppy-first-year-cost` | 317 / 548 | 58 | 601 | 576 | none |
| `pet-sedation-anesthesia-cost` | 282 / 538 | 67 | 602 | 566 | none |

**Sources shown on guides (script count, 75 guides)**

| What the Sources list holds | Guides |
|---|---|
| No Sources section | 4: `average-cost-of-owning-a-cat`, `average-cost-of-owning-a-dog`, `hidden-pet-costs`, `pet-er-vs-wait-decision-guide` |
| Sources named, none linked | 8: `cat-dental-cleaning-cost`, `cat-neuter-cost`, `dog-dental-cleaning-cost`, `dog-spay-cost`, `emergency-vet-visit-cost`, `kitten-first-year-cost`, `pet-insurance-vs-savings`, `puppy-first-year-cost` |
| Links to home pages only | 10: `cat-acl-surgery-cost`, `cat-ear-infection-cost`, `cat-hyperthyroidism-cost`, `dog-allergy-testing-cost`, `dog-ear-infection-cost`, `dog-training-cost`, `dog-tumor-removal-cost`, `dog-uti-cost`, `pet-mri-ct-cost`, `pet-ultrasound-cost` |
| One specific source page | 8: `cat-abscess-cost`, `cat-dental-extraction-cost`, `cat-x-ray-cost`, `dog-acl-surgery-cost`, `dog-boarding-cost`, `dog-grooming-cost`, `dog-x-ray-cost`, `heartworm-treatment-cost` |
| Two or more specific source pages | 45 |

14 of the 75 list CareCredit, the source of 39 of the 60 procedure rows. 47 guides embed a price widget keyed to `procedures.csv`.

`procedures.csv` sources by row: CareCredit 39, Embrace 4, PetMD 3, Merck Veterinary Manual 2, AAHA 2, Cornell 2, and one each from Pets Best, Veterinary Practice News, NAPHIA, Trupanion, Lemonade, Chewy, ACVS; one row with none (`radioiodine`).

`base-costs.csv` sources by row: iii.org (APPA) 6, ASPCA 2021 sheet 7, none 6, NAPHIA 2.
