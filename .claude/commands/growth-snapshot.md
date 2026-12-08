# /growth-snapshot — weekly numbers for PetPlanWise

Once a week, read the same nine numbers and append one row to the "Weekly numbers" table in `docs/GROWTH-STATUS.md`. About 15 minutes. Read-only: never log in, never change dashboard settings.

The Ahrefs API returns "Insufficient plan", so read every dashboard in the owner's logged-in Chrome (Claude in Chrome tools). Dashboard URLs and traps are in `docs/GROWTH-STATUS.md` section "Dashboards".

## The nine numbers

| # | Number | Where | How |
|---|---|---|---|
| 1 | Clicks, 28 days | Search Console, `sc-domain:petplanwise.com`, Performance, Search results | "28 days" range; Total clicks |
| 2 | Impressions, 28 days | same | Total impressions |
| 3 | Click-through rate | same | Average CTR |
| 4 | Average position | same | Average position |
| 5 | AI-answer clicks, 28 days | Performance, Generative AI features ("Open report" link) | "28 days"; Total clicks |
| 6 | Pages cited in AI answers | same report, Pages tab | Rows per page 500; count the rows |
| 7 | Domain Rating | Ahrefs Site Explorer, target `petplanwise.com/` | DR on the overview |
| 8 | Linking domains at DR 30 or more, not flagged spam | Ahrefs Site Explorer, Referring domains, sorted by DR, 100 rows a page | Page through until DR < 30; count rows whose domain cell lacks the SPAM tag. Also note the total at DR 30+ |
| 9 | Pages per visit, 30 days | Ahrefs Web Analytics, project 9858036 (not the bare URL, which opens another site) | "Views / visit" on the overview |

## Steps

1. Read the nine numbers in the order above. If a dashboard fails to load or a number is not shown, write "not read" in that cell; never estimate.
2. Append one row to the table under "Weekly numbers" in `docs/GROWTH-STATUS.md`. Date it with today's date (YYYY-MM-DD). Keep the column order.
3. If a number moved by more than a quarter against the previous row, add one sentence under the table naming it and the most likely cause you can point to (a shipped change, a date range quirk). Do not speculate past the evidence.
4. Commit only `docs/GROWTH-STATUS.md`: `Add weekly growth numbers YYYY-MM-DD`, with a `Verification:` line naming the dashboards read.
