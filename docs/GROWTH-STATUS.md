# PetPlanWise: Growth and SEO Status

Where growth stands, measured, and where the work is planned. Read this first when picking up growth or SEO work.

- **Snapshot date:** 2026-12-07 (domain launched May 2026, about seven months old)
- **The plan:** [`GROWTH-PLAN-2026-12.md`](GROWTH-PLAN-2026-12.md) holds the workstreams, phases and owner decisions. This file is the snapshot; the plan is the to-do list.
- **Companion docs:** [`CONTENT-PLAN.md`](CONTENT-PLAN.md) · [`email-and-dns.md`](email-and-dns.md) · `_research/outreach-playbook.md` (gitignored, local: contacts, templates, send logs; the only place prospect lists live)
- **Previous snapshot:** June 2026, in git history (`git log -p docs/GROWTH-STATUS.md`).

---

## 1. Diagnosis

Google already shows the site: 244,000 impressions in 28 days at an average position of 6.7. Few people click. The click-through rate is 0.5%, and most impressions sit at positions 5 to 10, where the rate is 0.12% to 0.24%. Page one for the same searches belongs to sites with far more authority (Bankrate, Yahoo Finance, Lemonade, Rover, Dogster). PetPlanWise has a Domain Rating of 2.

The 751 referring domains do not supply authority. Of them, 440 have a Domain Rating of 30 or more, and Ahrefs flags 436 of those 440 as spam. Four domains at DR 30 or more are not flagged: co.com (91), dogster.com (78), unanswered.io (45) and animalso.com (44). Whether each is a real editorial link has not been checked.

About half of Google clicks already come through AI answers (580 of 1,150). The 50-state vet-cost table, `/guides/vet-costs-by-state/`, earns the largest share (190 of 580).

Growth therefore depends on three things:
1. Pages whose claims a careful reader can verify (plan phase 1).
2. The answer on the first phone screen, since 77% of impressions are on phones (phase 2).
3. Genuine links earned by data nobody else has (phases 5 and 6).

---

## 2. Snapshot (2026-12-07)

**Search Console, 28 days**

| Measure | Value |
|---|---|
| Clicks | 1,150 |
| Impressions | 244,000 |
| Click-through rate | 0.5% |
| Average position | 6.7 |
| Share of impressions on phones | 77% |
| Clicks through AI answers (Generative AI report) | 580, from 64,100 impressions; 142 pages cited |

**Ahrefs**

| Measure | Value |
|---|---|
| Domain Rating | 2 |
| Referring domains | 751 |
| Referring domains at DR 30 or more | 440, of which 436 flagged spam; 4 not flagged (listed in section 1) |
| Organic keywords | 739 |
| Visitors, 30 days (Web Analytics) | about 2,500 |
| One-page visits | 87.4% (1.2 pages per visit) |
| Traffic mix | 57.4% organic, 40.6% direct; 70.4% U.S. |

**By section (Search Console, 28 days):** guides 177,560 impressions and 892 clicks; breed pages 61,363 and 169; state hubs 1,947 and 14.

**Top page:** `/guides/vet-costs-by-state/`: 292 clicks (190 from AI answers), 59,603 impressions, position 6.0. Per-page baselines are in Appendix C of the plan.

**The repo:** 195 URLs in five child sitemaps under `/sitemap.xml`: 19 core pages, 5 calculators, 71 breed pages, 25 state hubs and 75 guides. The 150 breed-by-state pages were retired on 2026-12-06 and now 301 to their breed pages. `npm test` runs the calculator tests, the consistency check (which now also fails on an unsourced or stale cost row) and the guide-sources check.

**Where readers go after the answer (NX1, read 2026-12-07)**

GA4 loads only after a visitor accepts the consent banner, so it sees a small, self-selected part of the audience. Over the last 28 days (Nov 9 to Dec 6) it recorded 197 users, while Ahrefs Web Analytics (cookieless) counted about 2,500 visitors in 30 days. Treat GA4 counts as a floor, not a rate.

| GA4, last 28 days | Value |
|---|---|
| Users / sessions / page views | 197 / 276 / 490 |
| Calculator interaction events (`calc_interact`) | 2, from 1 user |
| Other tracked events | `estimate_copied` 2, `cant_pay_open` 1 |
| Top page by views | `/guides/vet-costs-by-state/` (78 views, 60 users) |

| Ahrefs Web Analytics, 30 days | Exit visitors | Exit rate |
|---|---|---|
| `/guides/vet-costs-by-state/` | 312 | 74.3% |
| `/guides/cat-bloodwork-cost/` | 112 | 87.0% |
| `/breeds/french-bulldog-cost/` | 96 | 89.1% |
| `/guides/pet-sedation-anesthesia-cost/` | 75 | 88.6% |
| `/guides/pet-surgery-cost/` | 73 | 87.6% |
| `/breeds/labrador-retriever-cost/` | 77 | 91.9% |
| `/guides/puppy-first-year-cost/` | 67 | 79.6% |
| `/guides/cat-x-ray-cost/` | 65 | 86.3% |

Most readers get the number and leave. Among the visitors GA4 can see, almost none used a calculator. Beagle and vet-visit-without-insurance were not in the top 15 exit pages, and per-page pages-per-visit was not read.

**Pages cited in Google's AI answers (AI1, read 2026-12-07, 28 days)**

142 pages, 580 clicks, 65,054 impressions. Full list in `_research/ai-citations-2026-12.csv` (local, gitignored). Top 20 by clicks:

| Page | Clicks | Impressions |
|---|---|---|
| `/guides/vet-costs-by-state/` | 196 | 22,213 |
| `/guides/cat-bloodwork-cost/` | 47 | 4,814 |
| `/guides/dog-vs-cat-lifetime-cost/` | 38 | 1,680 |
| `/guides/puppy-first-year-cost/` | 33 | 2,507 |
| `/guides/cat-sedation-cost/` | 28 | 2,611 |
| `/guides/pet-surgery-cost/` | 26 | 4,467 |
| `/guides/cat-abscess-cost/` | 20 | 1,575 |
| `/breeds/french-bulldog-cost/` | 19 | 3,139 |
| `/guides/dog-sedation-anesthesia-cost/` | 18 | 1,741 |
| `/guides/cat-x-ray-cost/` | 17 | 3,101 |
| `/breeds/labrador-retriever-cost/` | 13 | 1,964 |
| `/guides/pet-sedation-anesthesia-cost/` | 13 | 1,878 |
| `/guides/parvo-treatment-cost/` | 11 | 997 |
| `/guides/pet-ultrasound-cost/` | 11 | 839 |
| `/guides/dog-ear-infection-cost/` | 10 | 782 |
| `/guides/why-are-vet-bills-so-expensive-in-2026/` | 9 | 579 |
| `/cat-cost-calculator/` | 8 | 390 |
| `/emergency-vet-cost-calculator/` | 5 | 414 |
| `/` | 5 | 290 |
| `/guides/vet-visit-cost-without-insurance/` | 4 | 1,090 |

**Weekly numbers** (appended by `/growth-snapshot`, `.claude/commands/growth-snapshot.md`)

| Date | Clicks 28d | Impressions 28d | CTR | Avg position | AI-answer clicks 28d | Pages cited in AI | DR | DR 30+ domains, not spam (all) | Pages per visit 30d |
|---|---|---|---|---|---|---|---|---|---|
| 2026-12-07 | 1,150 | 244,000 | 0.5% | 6.7 | 580 | 142 | 2 | 4 (440) | 1.2 |

**Bing (AI2, read 2026-12-08, Bing Webmaster Tools, 3 months to Dec 5)**

| Measure | Value |
|---|---|
| Clicks / impressions | 285 / 26,100 |
| Sitemap index | Success; 150 URLs discovered of 196 listed; last crawled 2026-12-06 |
| AI citations (Copilot and partners) | 50,000 total; 52 pages cited per day on average |
| Trend | Daily citations fell from about 600 to 1,100 in September to about 150 to 450 in late November; cited pages per day fell from about 75 to about 30 |
| Top grounding queries | cavalier king charles spaniel price (710), how much is a dog (496), professional dog teeth cleaning cost (402), how much to microchip a dog (232; 49% citation share), how much does it cost to spay a dog (175; 44% share) |

Bing's top recommendation is the same as Google's diagnosis: too few inbound links from high-quality domains. The citation decline is not explained yet; check whether it lines up with the 2026-12-06 breed-by-state retirement (it started earlier, in mid-October) or with Bing-wide changes before acting.

**Vet price report (phase 5, shipped 2026-12-08):** `/vet-price-report/` publishes posted clinic prices for the 40 of 51 jurisdictions that met the minimum (VERIFY: 200 of 200 sampled rows confirmed). IndexNow pinged (196 URLs, HTTP 200) and indexing requested in Search Console the same day; at that point the URL was "not on Google".

---

## 3. Outreach state

| Channel | Status (2026-12-08) |
|---|---|
| Data-asset emails (5 prospects) | Sent in June 2026 and re-sent once from `martin@petplanwise.com`. No replies. Do not send a third copy. |
| Shelter embed drafts (15) | Prepared 2026-06-14. Checked 2026-12-08: all 15 still unsent drafts, no replies. The owner decides whether to send them. |
| Vet price report pitches (4) | Drafted in Gmail 2026-12-08 (CA, NE, NC, NY local reporters who covered vet costs). Unsent; the owner sends. |
| Qwoted | Source profile live. Logs out each session. |
| Connectively, SOS, Featured | Not active. |

New outreach drafts come from plan phase 6 (OR1 to OR3). The owner sends them; nothing is sent automatically.

---

## 4. Dashboards: how to check

The connected **Ahrefs MCP returns "Insufficient plan"** on every call, so its tools are unusable. Read the dashboards in the owner's logged-in Chrome through the Chrome extension instead.

| Dashboard | URL | Notes |
|---|---|---|
| Ahrefs Site Audit | `app.ahrefs.com/site-audit/9858036/overview` and `/issues` | Project id **9858036**. "Run crawl" to refresh after fixes. |
| Ahrefs Dashboard | `app.ahrefs.com/dashboard` | DR, referring domains, Web Analytics visitors, organic keywords. Defaults to another project; pick petplanwise.com. |
| Ahrefs referring domains | Site Explorer, target `petplanwise.com/`, Backlink profile, Referring domains | Sort by DR, 100 rows a page; the SPAM tag is in the domain cell. |
| Ahrefs GSC Insights | `app.ahrefs.com/gsc/project/9858036/overview` | Locked on the current plan; use Search Console directly. |
| Google Search Console | `search.google.com/search-console`, property `sc-domain:petplanwise.com` | Performance (add the Generative AI search appearance filter for AI clicks) and Pages (indexing). |
| Qwoted | `app.qwoted.com/source_requests` | Requires login each session. |

Guardrail: **never enter passwords or log in on the owner's behalf**, and **never submit a public pitch, answer or post** without the owner's explicit per-item OK. The process is: draft, the owner reviews, the owner submits.

---

## 5. What "working" looks like, in order

1. Click-through rate rises at unchanged positions. This comes from the answer on the first screen and from titles that match the query.
2. More pages are cited in AI answers, with AI-answer clicks growing as fast as total clicks.
3. Non-spam referring domains at DR 30 or more grow beyond the four listed above.
4. Average position moves from about 7 into the top 5 for the breed-price and vet-visit query groups.
