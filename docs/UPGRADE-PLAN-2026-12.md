# PetPlanWise — Product Upgrade Plan and Codex Handoff

- **Written:** 2026-12-06, against commit `6e88ca54` on `main` and the live site.
- **Status:** PLAN ONLY. Nothing in this file has been implemented.
- **Purpose:** one plan that takes the site from "content project with calculators" to a product people use and that earns money, without breaking the no-funnel position.
- **Reader:** Codex (independent review first, then implementation in phases) and the owner (decisions in section 8).

Read `CLAUDE.md` (repo root) before this file. Its rules override anything here.

---

## 0. Brief for Codex

You are asked to do two things, in this order.

**Step 1 — review this plan. Do not write code yet.**

1. Verify every claim marked `[measured]` or `[review]` in sections 3–7 against the worktree and the live site. Half of a previous Codex audit was wrong because it ran against a stale checkout (see `.claude/lessons/09-audit-the-live-state.md` if present). Pull `main` first.
2. For each work item, answer: is the diagnosis right, is the fix the smallest one that works, what does it break, what is missing?
3. Challenge the sequencing in section 7 and the monetization assumptions in section 5F. Items marked `[unverified]` are things the author could not confirm; confirm or correct them with a source.
4. Add deficiencies this plan missed. Section 9 lists what was not inspected.
5. Write your review to `audit/CODEX_REVIEW_UPGRADE_PLAN_2026-12.md`: a table of item id, verdict (agree / change / reject), reason, and evidence (file path and line, or URL and what you saw).

**Step 2 — only after the owner approves the reviewed plan,** implement one phase at a time, following the repo conventions in section 2.

---

## 1. Where the site stands

| Metric | Value | Source and date |
|---|---|---|
| Google clicks per month | 75 (June) to 690 (November) | GSC, read 2026-12-02 |
| Clicks, last 28 days | 783 | GSC, 2026-12-02 |
| Search CTR / average position | 0.5% / about 6.7 | GSC, 2026-12-02 |
| Bounce rate | about 88% | analytics, 2026-12-02 |
| Domain Rating | about 2 | Ahrefs dashboard |
| Indexable pages | about 180 (72 guides, 71 breeds, 25 state hubs, calculators, standalone) | repo |
| Revenue | $0. No affiliate partner, no ads. | repo |
| Calculator or CTA event tracking | none found (`gtag('event'` appears nowhere in `layout.js`, `calculator.js`, `index.html`) | repo grep, 2026-12-06 |
| Usability score (Nielsen, 10 heuristics) | 20 / 40 | design review, 2026-12-06 |

**Diagnosis.** Traffic acquisition works: nine-fold growth in five months on content alone. What does not work yet:

1. **The product layer.** Visitors get the answer in prose and leave. The calculators that are meant to be the differentiator give wrong, hidden, or contradictory results in several places (section 5A, 5C).
2. **Trust defects.** Dark mode hides results, numbers on one page disagree, a disclosure is invisible.
3. **No revenue rails.** There is nothing to click that earns money, and nothing measures what visitors do.
4. **Authority.** DR about 2 caps rankings. This is the outreach workstream already described in `docs/GROWTH-STATUS.md`; it is carried over, not re-planned here.

**Honest revenue expectation.** At about 800 search clicks a month, no monetization method produces meaningful income. The plan therefore builds the rails now and switches each revenue source on at a traffic gate (section 5F). Anyone promising income at current volume is wrong.

---

## 2. Rules that bind every item

From `CLAUDE.md` and the portfolio docs. A change that breaks one of these is rejected regardless of benefit.

- Static HTML, CSS, vanilla JS. **No build step, no framework, no bundler.** The only dev dependency is `sharp`.
- Numbers live in `assets/data/csv/*.csv` with `source_url` and `last_reviewed`. No duplicated numbers in JS or hand-typed into HTML where an engine value exists.
- Any CSS or JS change needs the cache bump (`scripts/bump-cache-bust.js`, four places must agree). HTML-only changes do not.
- More than about two pages changed the same way: write a one-shot script in `scripts/` with exact match-count assertions and a `--dry` mode; commit the script and the result.
- `npm test` passes before every ship. Stage files explicitly; never `git add -A` or `git add .`.
- No lead forms, email gates, pop-ups, lead-marketplace widgets, time-pressure copy. No affiliate link without a visible disclosure on the same page.
- Planning ranges, never a single number. Every estimate surface keeps its "not a vet quote" disclaimer.
- Author identity is "PetPlanWise Editorial". No personal name on the public site.
- No emojis and no AI-slop phrases in published copy.
- No new pages without demand evidence (GSC queries or autocomplete harvest).
- Never commit `pitch-urls.txt`, `_research/`, or the untracked `.claude/` files.

---

## 3. What "usable product" means here (targets)

| Outcome | Measure | Now | Target after phases 1–3 |
|---|---|---|---|
| Visitor sees a dollar answer without scrolling on a phone | y-position of first figure at 390x844 | 917px home, 623px breed, 327px guide | under 600px on every template |
| Calculator result is visible while inputs change | distance from input to result on phone | about 1,800px | 0 (sticky summary) |
| No page contradicts itself | validator failures | not validated | 0, enforced by script |
| Visitors use the tool | calculator interactions per session | not measured | measured; baseline then +50% |
| Visitors go deeper | bounce rate | about 88% | under 75% |
| Search CTR | GSC | 0.5% | 1.0% or better |
| Pages are light | first-load transfer, home | 1,014 KB (logo PNG is 923 KB) | under 250 KB |
| Layout stability | CLS on calculator pages | 0.24 and 0.14 | under 0.05 |
| Revenue rails exist | tracked outbound partner clicks | none | live and reported weekly |

---

## 4. Evidence base

Three independent passes on 2026-12-06 against the live site at 1440x900 and 390x844, light and dark:

- **Review A** — design review against Nielsen's heuristics (Impeccable critique rubric).
- **Review B** — in-browser measurement (contrast, tap targets, layout shift, payload).
- **Review C** — interaction and identity pass (Emil Kowalski design-engineering and mobile-native checklists, Taste token extraction).

Tags used below: `[measured]` came from B or a repo command; `[review]` came from A or C and was observed in a browser but not re-verified by a second method; `[unverified]` is an assumption to check.

---

## 5. Workstreams

Item ids are stable. Severity: P0 breaks trust or compliance, P1 costs visitors, P2 polish.

### 5A. Trust and correctness

| Id | Sev | Problem | Fix | Acceptance |
|---|---|---|---|---|
| A1 | P0 | Dark mode: `.calc-results` keeps a hardcoded light gradient (`site.css` about line 576) while text flips light. Contrast 1.07:1 on amounts and line items `[measured]`. `/compare/` panels and `.card-link:hover` break the same way `[review]`. The theme persists in localStorage. | Move every hardcoded surface hex on calculator, compare, find-my-breed and card hover to tokens with dark values. If that cannot be finished in one pass, remove the theme toggle until it can. | Every text node on the 6 templates passes 4.5:1 in both themes, including text on gradients. |
| A2 | P0 | `/guides/cat-surgery-cost/` embeds the generic vet-bill checklist with "Wellness physical" and "Core vaccines" pre-ticked, so the headline estimate is $343 on a surgery page, and it lists dog-only procedures `[review]`. Likely the same on every guide that embeds the widget (63 of 72 guides embed a calculator). | Add `data-species` and `data-preset` attributes read by `calculator.js`. Each guide pre-selects its own procedure and hides the other species' rows. Apply by script. Needs a `species` column in `procedures.csv` if absent. | On every guide, the default headline range equals the range for that guide's procedure. No dog-only row on a cat page and the reverse. |
| A3 | P0 | Same-page contradictions `[review]`: Beagle quick answer says lifetime $16,020–$24,450, calculator typical is $26,082; quick answer says about $1,500 a year, calculator says $1,799; cat-surgery table says urinary blockage $2,500–$5,000, widget says $1,176–$5,390 (TX-adjusted); spay $150–$500 in the lede, $200–$1,500 in the widget row. | Decide one rule: prose figures are national and say so; widget figures are state-adjusted and say so; both come from the same CSV rows. Regenerate breed quick answers from the engine. Add `scripts/validate-consistency.js` (see J2). | Validator passes on all breed and guide pages. |
| A4 | P0 | Affiliate microcopy on breed pages is white at 70% opacity on a white card: `.affiliate-microcopy` (`site.css` about 809) was written for the old teal card; `.affiliate` was later restyled white (about 2033). Contrast 1.0:1 `[measured]`. Disclosure text must be readable before any paid link goes live. | Set `.affiliate-microcopy` to `var(--muted)` at 12px or larger; check dark mode. | Disclosure readable at 4.5:1 in both themes on all 71 breed pages. |
| A5 | P0 | Internal files are publicly served because `outputDirectory` is `.`: `/docs/GROWTH-STATUS.md`, `/CLAUDE.md`, `/audit/AUDIT.md`, `/scripts/*.js` all return 200 `[measured 2026-12-06]`. `GROWTH-STATUS.md` names outreach targets and a personal profile URL, which conflicts with the no-personal-name rule. This plan would be public too once committed. | Add `docs/`, `audit/`, `scripts/`, `tests/`, `CLAUDE.md`, `README.md`, `.claude/`, `local-server.js`, `serve.*`, `breed_images/` (check it is unused at runtime) to `.vercelignore`. Verify no page loads anything from those paths first. | The listed URLs return 404. All pages and calculators still work. |
| A6 | P1 | Footer says "Cost data last reviewed: May 2026"; headers say "Last updated: December 2026" `[review]`. | Drive the footer stamp from the max `last_reviewed` across the CSVs at load, or state it once. | One date story per page. |
| A7 | P1 | Breed pages offer size chips (Toy to Giant) that change the URL but not the numbers `[review, both A and C]`. | Remove the size control on breed pages, or show "Size: set by breed". | No control on any page that has no effect. |
| A8 | P1 | Home hero number flips $185 (static HTML) to $0 to $175 while counting up over about 700ms; a screenshot caught "$103/month" beside "$2,101/year" `[measured]`. | Render the correct default statically. Animate only when the user changes an input (see E). | First paint shows the final default; no intermediate wrong value. |
| A9 | P1 | Home hero says "accurate estimates", against the planning-range position. | Rewrite: low, typical and high cost, with the source names. | Copy matches the disclaimer. |
| A10 | P2 | Known from earlier sessions: exam fee appears as $50–$150 in some pages and $50–$80 in others with no CSV row; some guide figures are not CSV-backed. | Add the rows to `procedures.csv`; sweep by script. | Covered by J2. |
| A11 | P2 | Tool naming drifts: "Vet Bill Calculator" / "Vet Bill Builder" / "Vet Bills"; "Insurance vs. savings" / "Insurance vs Savings". | One name per tool, applied by script. | grep finds one variant each. |

### 5B. Phone-first answer and page weight

| Id | Sev | Problem | Fix | Acceptance |
|---|---|---|---|---|
| B1 | P1 | First dollar figure on a phone is below the fold on home (y=917) `[measured]`. Breed: 623; breed calculator control: 1,290. | Home: a one-line result strip under the H1, above the inputs. Breed: reduce the hero image height on phones (350px square today) so the quick answer is in the first screen. | See targets table. |
| B2 | P1 | Vet-bill calculator and guide widgets: result is about 1,800px below the first checkbox on a phone; nothing visibly changes when a box is ticked `[measured]`. Desktop results panel is not sticky and leaves about 1,500px of empty panel. | Phone: fixed bottom summary bar (typical, low–high, "view breakdown"). Desktop: `position: sticky; top: 80px` on `.calc-results`. Must respect safe-area inset. | Result visible at every scroll position while the form is on screen. |
| B3 | P1 | `logo/petplanwise-logo.png` is 945 KB, 2066x761, shown at 157x58, on every page: 91% of home's first load `[measured]`. It also carries a baked-in beige box and is near-invisible in dark mode. `logo/petplanwise-lockup-horizontal.svg` (1.5 KB) already exists. | Use the SVG lockup in `layout.js`, with a dark-mode variant via `currentColor` or a second file. | Home first load under 250 KB. No visible logo box in either theme. |
| B4 | P1 | Breed gallery thumbnails (about 200px) load originals up to 4,928px: about 3.1 MB on Beagle `[review]`. Each carries a generic "Free Stock" overlay rather than the credit in `credit.json`; one duplicates the hero. | Generate 480w WebP thumbnails with `sharp`; `loading="lazy"`, explicit width and height; real credit; drop duplicates. Note `.vercelignore` comment: galleries are loaded at runtime by `layout.js` on 54 breed pages. | Gallery under 300 KB per breed page. |
| B5 | P1 | CLS 0.242 on `/vet-bill-calculator/` and 0.138 on the cat-surgery guide at 1440: the calculator mounts client-side with no reserved height and pushes content `[measured]`. Review C saw 0.41 once on a cold load `[unverified]`. | Reserve min-height on `[data-calculator]` per variant, or render the static skeleton at final size. | CLS under 0.05 cold, both widths. |
| B6 | P1 | Cookie banner is about 140–170px tall on phones (16–20% of the screen), is the LCP element on two pages, and covers the first figure on breed pages `[measured]`. Its slate and yellow colors are outside the palette. | One-line banner in site tokens, with Accept and Decline as equal buttons. | Banner 64px or less on phones. |
| B7 | P1 | `table.cost-table` overflows the phone viewport on guides (scrollWidth 396 vs 390) `[measured]`. | Wrap all `.cost-table` in a scroll container, or tighten padding and `white-space: nowrap` on numeric cells. Script. | No horizontal page scroll at 390 on any template. |
| B8 | P1 | Phone basics `[measured / review]`: home selects at 15px trigger iOS focus zoom; default blue tap highlight; hover styles not gated so they stick after a tap; chips 34px, header buttons 36–38px, checkboxes 18px; closed off-canvas nav still focusable (20 tab stops); buttons do not inherit the font so chips render in Arial. | One CSS block: 16px form controls; `-webkit-tap-highlight-color: transparent` with real `:active` states; hovers inside `@media (hover: hover) and (pointer: fine)`; 44px minimum hit areas; `inert` on the closed nav; `button, input, select { font: inherit }`; `theme-color` meta for both themes. | Re-measure: zero interactive controls under 44px except inline text links. **Verify on a real iPhone and Android phone**; emulation does not reproduce sticky hover or input zoom. |
| B9 | P2 | Desktop reading: prose runs 88–105 characters per line (133 on home); guide hero and article body have two different left edges (x=173 and x=373) `[measured / review]`. Data tables are capped at 680px so 156 range cells wrap. | One 720px text column for hero and article; calculator and tables may break out wider. | Lines 60–80 characters; one left edge. |
| B10 | P2 | `/guides/vet-costs-by-state/` loads `calculator.js` and all CSVs with no calculator on the page `[measured]`; sortable headers use `role=button` without `aria-sort`; no "jump to my state" on a 53-row table. | Do not load the engine there; `<button>` inside `<th>` with `aria-sort`; a state select that scrolls to and highlights the row; sticky first column on phones. | Page weight drops; table usable on a phone. |

### 5C. Calculator product upgrades

These are what turn a page visit into use of a tool. None needs an account or an email.

| Id | Sev | Item | Notes |
|---|---|---|---|
| C1 | P1 | **Species and size on the vet-bill calculator.** The page's own copy says size changes price 2–3x but there is no input `[review]`. | Reuse the breed-page pill controls. Multipliers come from existing CSVs. |
| C2 | P1 | **Group the 25 procedures** (routine, diagnostics, dental, surgery, emergency) with collapsed groups and one-line plain-language descriptions for IVDD, GDV, TPLO and similar. | Chunking failure today: 25 flat checkboxes. |
| C3 | P1 | **Empty and edge states.** Nothing selected shows "$0 / Low $0 / High $0" with the needle centered `[review]`. | Replace with an instruction line; hide the bar until one item is selected. Add "Clear selection". |
| C4 | P1 | **State default.** Every visitor gets TX silently; the select shows bare abbreviations `[review]`. | Default "U.S. average"; options as "Texas (TX)"; a hint until changed. No geolocation (Permissions-Policy blocks it and it is not needed). |
| C5 | P1 | **Explain the range.** Lifetime shows $9,555–$77,044 with no meaning attached; the needle bubble repeats the headline `[review]`. | One line per end ("Low: healthy pet, basic care. High: one major surgery plus premium care."), sourced from the engine's assumptions. Label the headline ("Lifetime, typical"). |
| C6 | P1 | **Shareable and printable results everywhere.** Breed calculator already writes state to the URL and has Copy and Print; vet-bill does not. | Same serializer for all calculators. A print stylesheet that yields a one-page itemized estimate to take to the vet. This is the retention feature that needs no email. |
| C7 | P1 | **"What if I can't pay this?" block at the result** on vet-bill and emergency calculators and condition guides: ask for an itemized estimate, payment plans, financing terms with a checked date, charity and low-cost options, link to `/guides/affordable-vet-near-me/`. | The missing reassurance for the highest-stakes visitor. Also the natural, disclosed home for a financing partner link later (F). |
| C8 | P2 | **Emergency triage placement.** "When cat surgery is an emergency" sits about two-thirds down the page `[review]`. | A short "go now if" box in the first screen of emergency-adjacent guides, linking to the detail. Use by script on the relevant guides only. |
| C9 | P2 | **Compare from the result.** Breed pages put "compare with similar dogs" at the bottom of a 14,500px phone page. | "Compare with another breed" control beside the result, deep-linking to `/compare/?a=…&b=…`. |
| C10 | P2 | **Chart defects.** Lifetime chart end label overlaps the "SENIOR" band label. | Offset or hide on collision. |
| C11 | P2 | **Site search.** Only `/breeds/` has a search field. | A client-side search over a generated JSON index of guides, breeds, calculators (titles and first figure). No dependency. Add only if analytics show navigation to hubs. |

### 5D. Design system and identity

The site reads as a stock calculator template (cream page, teal, Inter, icon-square cards). Reviews A and C agree. The distinctive assets are the range bar, the life-stage lifetime chart, and breed photography; build identity on those rather than adding decoration.

| Id | Sev | Item |
|---|---|---|
| D1 | P1 | **One CSS dialect.** Today: `site.css` tokens, inline hex on home, inline styles on `/compare/` and `/find-my-breed/`. Measured on Beagle: 122 inline-styled elements, 16 border-radius values, 31 spacing values, 16 text colors. Fold everything into tokens: 3 radii (10, 16, 999), a 4px spacing scale, one muted gray that passes on `#FBF6E8` (`#6B7280` fails at 4.48:1; `#5C636E` passes). `compare/` and `find-my-breed/` stay self-contained per `CLAUDE.md` but must use the same token values. |
| D2 | P1 | **Type scale.** 10–17 distinct font sizes per page, no scale. Define 7 steps and apply. Remove DM Sans if confirmed unused `[unverified: C reports it loaded; home loads only Inter]`. Consider self-hosting Inter (removes a render-blocking third-party request and lets the CSP tighten). |
| D3 | P2 | **Remove template and off-brand elements:** svgrepo cartoon dog and cat on home, the cartoon banner in "Why plan for pet costs", emoji in `/find-my-breed/` and the `/compare/` toggle, the orphaned fifth card in a 4-column grid, three or four repeated "related" blocks at the end of guides and breed pages (merge to one), yellow hover on `.btn-accent`. |
| D4 | P2 | **An ownable visual idea, applied consistently:** (a) the itemized estimate styled as a real line-item bill on the vet-bill result and print view; (b) the life-stage band (puppy, adult, senior) as a recurring motif on breed pages and the home calculator; (c) breed photos instead of clip art for pet selection. No new illustration set. |
| D5 | P2 | **Header CTA.** The only filled nav button is "Insurance vs. savings", a secondary tool with no partner behind it. Decide by data after H1 ships; default to the vet-bill calculator. |
| D6 | P2 | Write `PRODUCT.md` and `DESIGN.md` at the repo root (and exclude them from deploy per A5) so later design work has a recorded target. Only with owner approval: `CLAUDE.md` says no new docs unless asked. |

### 5E. Motion

**Stack decision.** Framer Motion is a React library; this site has no React and no build step, and adding either is out of bounds. Its successor, **Motion** (motion.dev), ships a vanilla JavaScript API (`animate`, `inView`, `scroll`, `stagger`, springs) that works from a plain script file. The plan:

1. **CSS first** for everything stateful and small (hover, press, focus, dropdown, accordion, tab change, theme change). No library.
2. **Web Animations API or CSS `@starting-style` / View Transitions** where CSS alone is awkward. Progressive enhancement only: the page must be complete without them.
3. **Motion (vanilla build), self-hosted** as `assets/js/motion-<VERSION>.js`, loaded with `defer` **only on pages that use it**, for three jobs: spring-eased number changes in results, the lifetime chart draw-in, and step and bar choreography on `/find-my-breed/` and `/compare/`. Pin the version, record the size, add it to `bump-cache-bust.js`. `[unverified: confirm current bundle size and license; reject if over about 20 KB gzipped for what is used, and do the three jobs with WAAPI instead]`. No CDN: the CSP is `script-src 'self'` plus analytics hosts.

**Rules.**

- Motion never delays the answer. The first number is in the HTML and is static. Count-ups run only after a user change, from the old value to the new, 250–400ms.
- Animate `transform` and `opacity` only. Today the home range marker animates `left` (350ms) and compare bars animate `width` (700ms) `[review]`; change to `translateX` and `scaleX`.
- One token set replaces the current mix (180ms token plus stray 150, 200, 220, 250, 350, 700, 850ms):
  `--dur-press: 120ms; --dur-fast: 160ms; --dur-base: 220ms; --dur-slow: 360ms; --ease-out: cubic-bezier(.23,1,.32,1); --ease-in-out: cubic-bezier(.65,0,.35,1);`
- Everything decorative sits behind `@media (prefers-reduced-motion: no-preference)`. The count-up, `scroll-behavior: smooth`, and `.fmb-slide` ignore the setting today `[measured / review]`.
- Hover motion only inside `@media (hover: hover) and (pointer: fine)`.
- No scroll-triggered reveals on prose. Readers came for a number; fading paragraphs in costs time and adds nothing.

**Inventory.**

| Id | Element | Change |
|---|---|---|
| E1 | All pressables (`.btn`, `.chip`, `.result-tab`, `.hp-pet-btn`, `.fmb-tile`, checklist rows) | `:active { transform: scale(.97) }`, `--dur-press`. Replace `transition: all`. |
| E2 | Result number and range needle | On input change: number tweens old to new (spring or 300ms ease-out); needle moves by `translateX`; low and high cross-fade. This is the feedback that tells the user the tool responded. |
| E3 | Sticky summary bar (B2) | Slides up once on first interaction (`translateY`, `--dur-base`); pulses the number subtly on change. |
| E4 | Checklist rows | Selected tint and check draw, `--dur-fast`. The added line item in the breakdown fades and slides in 8px. |
| E5 | Result tabs (first year, annual, monthly, lifetime, emergency) | Sliding indicator under the active tab; panel cross-fade `--dur-fast`. |
| E6 | Lifetime chart | Line draws left to right once when it enters the viewport (`inView`), bands fade in staggered 60ms; reduced-motion shows the final state. |
| E7 | Desktop nav dropdown | From `display: none` pop to opacity plus `scale(.97)` from `transform-origin: top left`, 150ms in, instant out. |
| E8 | Mobile menu | Slide with `--ease-out`, backdrop fade; `inert` when closed (B8). |
| E9 | FAQ `details` | Height transition using `interpolate-size` / `::details-content` where supported; no JS fallback needed. Remove the dead transform transition on `summary::after`. Home FAQ uses native markers; reuse `.faq`. |
| E10 | `/find-my-breed/` steps | 200ms slide, direction reverses on Back; result cards stagger 40ms. |
| E11 | `/compare/` | Trait bars `scaleX` 300ms staggered 30ms; swap button rotates on click, not on hover. |
| E12 | `.card-link:hover` | Six simultaneous effects today. Keep 2px lift, border color, arrow nudge. Drop gradient and accent bar. |
| E13 | Theme toggle | Cross-fade via View Transitions where supported. |
| E14 | Remove | Home count-up on load (A8), `scroll-behavior: smooth` without the reduced-motion gate, the infinite skeleton shimmer once B5 reserves space. |

**Acceptance.** No animation on a layout property; reduced-motion shows final states with no movement; interaction latency unchanged on a mid-range Android phone; total added JS recorded in the commit message.

### 5F. Monetization

**Position.** Passive only, per the portfolio rules: affiliate links with visible disclosure, and display ads past a traffic gate. No lead forms, no quote widgets that collect contact details on this site, no marketplace embeds. An outbound, disclosed link to a partner's own quote page is within the rules; an embedded lead form is not.

**Stage 0 — rails (build now, earns nothing yet).**

| Id | Item |
|---|---|
| F1 | `assets/data/csv/offers.csv`: `offer_id, partner, category (insurance / financing / retail), url, label, disclosure_text, placement_ids, active, last_reviewed`. One CTA renderer in `layout.js` reads it. Today's insurance CTAs point at the internal `/pet-insurance-vs-savings/` page; with every row `active=false` the renderer keeps that behaviour. Turning a partner on becomes a one-row change, not a 71-page sweep. |
| F2 | Fix disclosure visibility (A4). Outbound partner links get `rel="sponsored nofollow"`. Disclosure sits adjacent to the link, not only in the footer. |
| F3 | Click measurement (H1): every CTA fires an event with `offer_id`, page template, and placement. Without this, no placement decision can be made on evidence. |
| F4 | Business identity for programme applications and FTC: the contact page entity and mailing-address fields (`docs/GROWTH-STATUS.md` section 8 item 8 lists these as placeholders) `[unverified: check current state of /contact/]`. Owner action. |
| F5 | Apply to programmes. Candidates `[unverified: confirm each programme exists, its network, payout, and approval rules before planning around it]`: pet insurers with direct or network affiliate programmes (the site already has `lemonade-vs-embrace-pet-insurance`); pet retail (food, preventives, supplies); veterinary financing. Record terms in `_research/` (gitignored), never in the public repo. |

**Stage 1 — insurance and financing affiliate (gate: one approved programme).**

| Id | Placement | Why there |
|---|---|---|
| F6 | Result of `/pet-insurance-vs-savings/` when insurance comes out ahead | Highest intent; the tool has just made the case with the visitor's own inputs. Never shown when savings wins: that honesty is the brand. |
| F7 | Insurance comparison guides and the "expensive to insure" FAQ on breed pages | Existing intent. |
| F8 | Condition and surgery guides, in the C7 "what if I can't pay" block | One insurance line ("for next time, pre-existing conditions are excluded") and one financing line with APR and checked date. |
| F9 | Breed pages: the existing `.affiliate` card | Already designed as the slot. |

Rules for stage 1: at most one partner block per page above the sources list; no partner link inside the calculator inputs; every figure about a partner carries a "checked YYYY-MM" date (`.claude/lessons/10-finance-figures-go-stale.md`); rankings or "best" claims only with a published method.

**Stage 2 — retail affiliate (gate: retail programme approved and H1 shows visitors on cost-of-ownership pages).** First-year checklists, food cost, grooming, preventives. Needs the content in G3. Lower payout per click than insurance; volume play.

**Stage 3 — display ads (gate: about 10,000 sessions a month, per `CLAUDE.md`).** Prepare now so switching on does not wreck layout: define two reserved, fixed-height slots per template in CSS (after the first content section; before the sources list), collapsed to zero until enabled. Never above the answer, never inside a calculator, none on emergency-triage content. Network choice and thresholds `[unverified: check current minimums for the premium networks and for entry programmes at the time the gate is reached]`.

**Stage 4 — owner decisions, outside current rules.** Sponsorship of the embeddable calculator; licensing the state data. Both would be a deliberate pivot from "passive only" and are listed for completeness, not recommended yet.

**Revenue model (fill with real numbers after H1; do not guess).**

```
affiliate revenue / month = sessions on monetized pages
                            x CTA click rate
                            x partner conversion rate
                            x payout per conversion

ad revenue / month        = pageviews / 1000 x page RPM
```

At the current volume both lines round to zero under any realistic inputs. The lever is traffic first (outreach, CTR, the product fixes above that reduce bounce), then conversion.

### 5G. Content gaps

Per the standing rule, each new page needs demand evidence first. For each candidate: check GSC queries that the site already gets impressions for, run the autocomplete harvest (`.claude/commands/keyword-research.md`), then decide. Candidates below are hypotheses, ordered by likely value to both visitors and revenue.

| Id | Gap | Evidence it is a gap | Type |
|---|---|---|---|
| G1 | **Paying for a vet bill you cannot afford**: payment plans, financing, charities, low-cost clinics, what to ask the clinic. | No such guide in `guides/` (closest: `affordable-vet-near-me`, `pet-insurance-vs-carecredit`). Feeds C7 and F8. | New guide, pillar |
| G2 | **Is pet insurance worth it** and **pet insurance cost** (by species, age, breed size, state) driven by `insurance-monthly-premium.csv`. | Only a calculator page and two comparison guides exist. Highest-revenue topic on the site. | New guide plus data table |
| G3 | **Ongoing-cost guides**: dog food cost, cat food cost, flea/tick/heartworm prevention cost, cat grooming, pet sitting or daycare. | `base-costs.csv` already holds the categories; only dog grooming, boarding, training exist. Needed for stage 2 retail affiliate. | New guides from existing data |
| G4 | **End-of-life costs**: euthanasia, cremation. | Absent. High search demand in the category `[unverified]`; requires careful tone and no monetization on the page. | New guides |
| G5 | **Senior cat cost**; **puppy and kitten vaccine schedule with costs**. | `senior-dog-cost` exists, no cat equivalent. | New guides |
| G6 | **State hubs: 25 of 50.** `vet-costs-by-state` links only some state names, with no explanation `[review]`. | `ls states` shows 26 entries. | Complete the set only if each page carries distinct data; otherwise link consistently and explain. The earlier breed-by-state prune is the cautionary case. |
| G7 | **8 guides have no embedded calculator.** | grep on `data-calculator`. | Add where a relevant preset exists (after A2). |
| G8 | **Named expert review.** Every page says "no individual veterinarian endorsement". For money-and-health topics, a credentialed reviewer with a public profile is the strongest trust signal the site lacks. | `CLAUDE.md` disclaimers section. | Owner decision: a paid DVM reviewer is a cost, not a funnel. |
| G9 | **Original data study** from the CSVs (cheapest and most expensive states; cost by breed size). | Already in `GROWTH-STATUS.md` as a link-earning asset; not done. | One page plus outreach |
| G10 | **Guide page structure**: the answer is in the lede, but related blocks repeat 3–4 times, FAQ and Sources use different column widths, and emergency guidance is buried. | Review A. | Template sweep, with B9 and C8 |
| G11 | **Procedure coverage in the engine**: `procedures.csv` has 25 rows while there are 72 guides. Guides whose procedure has no CSV row cannot have a correct preset (A2) and carry hand-typed figures (A10). | `wc -l procedures.csv`. | Add rows with sources; this is the precondition for A2 and A3 at scale. |

### 5H. Measurement

| Id | Item |
|---|---|
| H1 | Event layer in `layout.js` (GA4 after consent; mirror what Ahrefs Web Analytics allows without consent `[unverified: does it support custom events]`): `calc_interact` (first input change per page), `calc_result_view`, `calc_share` / `calc_print`, `cta_click` with `offer_id`, `outbound_click`, `faq_open`, scroll depth 50 and 90. No personal data, nothing in URLs. |
| H2 | A weekly reading routine: GSC clicks, CTR, top queries; engaged sessions; calculator interaction rate by template; CTA click rate by placement. Record monthly in `docs/GROWTH-STATUS.md` section 2. |
| H3 | Real-device performance: Core Web Vitals from GSC's field report once volume allows; until then, one manual run per template on a real phone after each phase. |
| H4 | Bounce by template, before and after phase 2, to test whether the phone-first changes move it. |

### 5I. Authority (carried over, unchanged)

From `docs/GROWTH-STATUS.md`: send the embed and data-asset pitches (owner sends; drafts only), work journalist-request platforms weekly, publish G9. DR about 2 is the hard ceiling on everything in this plan; a product that is twice as good still needs links to be found.

### 5J. Repo and operations hygiene

| Id | Item |
|---|---|
| J1 | A5 (stop serving internal files). First item of phase 1. |
| J2 | `scripts/validate-consistency.js`, run by `npm test`: (a) every dollar range in a breed quick answer and guide lede falls inside the engine's range for that page's default inputs, or is labelled national; (b) one "last reviewed" date story; (c) no emoji code points in published HTML; (d) no hardcoded hex inside rules that have a dark-theme counterpart; (e) every `offers.csv` row with `active=true` has a disclosure and a `last_reviewed` within 90 days; (f) every guide's `data-preset` resolves to a `procedures.csv` row. |
| J3 | `docs/GROWTH-STATUS.md` snapshot is dated 2026-06-20 and says DR 0 and 286 visitors; refresh section 2 with December numbers. `CLAUDE.md` "When indexing fails" still says 6 child sitemaps (it is 5). |
| J4 | Untracked `.playwright-mcp/` in the worktree: add to `.gitignore`. |
| J5 | Remove or noindex-and-exclude `/mind-map-demo/` if it is not going to ship (currently 200, unlinked). |

---

## 6. What is deliberately not in the plan

- A framework migration (Astro, Next). The portfolio default for new sites is Astro, and this site's inline-style drift and template sweeps are real costs of the no-build choice. A migration would be a separate decision with its own plan; nothing above requires it.
- Accounts, saved profiles, email capture of any kind.
- A redesign from scratch. The palette and range bar are worth keeping; the work is consolidation and correctness.
- New breed or breed-by-state pages.
- Paid links or any outreach automation.

---

## 7. Sequencing

Each phase ships on its own, passes `npm test`, and is verified on the live site before the next starts.

| Phase | Scope | Items | Cache bump | Rough size |
|---|---|---|---|---|
| **1. Stop the bleeding** | Trust and privacy defects | A5, A1, A4, A8, A6, A7, A9, B3, B7, J4 | yes | 1 session |
| **2. Phone-first answer** | First-screen answer, sticky result, weight, shift, phone basics, event layer | B1, B2, B4, B5, B6, B8, H1, E1, E14 | yes | 1–2 sessions |
| **3. Correct calculators** | Presets, consistency, states, the validator | G11, A2, A3, A10, C1–C6, J2 | yes | 2 sessions; G11 needs sourcing time |
| **4. Money rails** | Offers table, CTA renderer, can't-pay block, ad slots reserved, applications | F1–F5, C7, G1, F-stage-3 slot CSS | yes | 1 session plus owner actions |
| **5. System and motion** | Token consolidation, type scale, motion inventory, identity pass | D1–D5, E2–E13, B9, B10, G10 | yes | 2 sessions |
| **6. Content expansion** | Demand-checked guides | G2–G7, G9 | no (HTML) | ongoing, GSC-led |
| **Continuous** | Outreach, weekly measurement | 5I, H2–H4 | — | 15–30 min a week |

Reasoning: phases 1–3 fix what makes current visitors leave or distrust; phase 4 needs the event layer from phase 2 and the correct calculators from phase 3; phase 5 is last among the build phases because polish on top of wrong numbers is wasted, with the exception of E1 and E14, which ride along with phase 2 since they touch the same CSS.

---

## 8. Decisions needed from the owner

1. **Dark mode:** fix fully (A1) or remove the toggle. Recommendation: fix; fall back to removal if phase 1 cannot reach every surface.
2. **Stop serving `docs/`, `audit/`, `scripts/`, `CLAUDE.md` publicly (A5).** Recommendation: yes, immediately.
3. **Motion library:** allow one self-hosted vanilla Motion file under the size cap (5E), or CSS and WAAPI only. Recommendation: allow, with the cap.
4. **Monetization order:** insurance and financing affiliate first, retail second, ads at the 10K gate. Confirm, or name a different priority.
5. **Which programmes to apply to (F5)** and the business identity details (F4). Owner action.
6. **Named DVM reviewer (G8):** yes, no, or later.
7. **End-of-life cost guides (G4):** in or out.
8. **`PRODUCT.md` / `DESIGN.md` (D6):** create or not.
9. **Header CTA (D5).**

---

## 9. What this plan did not inspect

- Dog, cat, and emergency calculators, the simulator, `/compare/` and `/find-my-breed/` beyond Review C's pass; state hub pages; `/embed/`.
- Any real phone. All phone findings are from emulation at 390x844.
- Keyboard-only and screen-reader passes beyond focus-ring and name checks.
- Dark mode on phones and on `/guides/vet-costs-by-state/`.
- Reliable load timings (the measuring browser was backgrounded; only layout-shift sources and payload sizes are trustworthy).
- Search demand for any item in 5G.
- Current terms of any affiliate programme or ad network.
- Whether every guide embedding the vet-bill widget has the A2 problem; one guide was checked.

---

Last reviewed: 2026-12-06.
