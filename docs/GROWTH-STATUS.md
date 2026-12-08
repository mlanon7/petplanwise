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

---

## 3. Outreach state

| Channel | Status (2026-12-07) |
|---|---|
| Data-asset emails (5 prospects) | Sent in June 2026 and re-sent once from `martin@petplanwise.com`. No replies. Do not send a third copy. |
| Shelter embed drafts (15) | Prepared in June. Whether they were sent is not recorded; check Gmail Sent before drafting more. |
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
