# /run-phase <N> [upgrade] — run one phase of a plan with routed agents

Executes phase N (section 7) of the active plan. The active plan is `docs/GROWTH-PLAN-2026-12.md`. Pass `upgrade` as the second argument to run a phase of the older `docs/UPGRADE-PLAN-2026-12.md` instead; both files use the same section numbers. Tell every agent you spawn which plan file to read. You are the dispatcher: you route items, you do not implement them yourself. Mechanical items go to the `builder` agent (Sonnet). Judgment items go to the `judge` agent (Opus). Every item, whoever built it, is reviewed by a fresh `judge` before it is committed.

## 0. Gates (stop and ask the user if any fails)

1. `git status` is clean apart from known untracked files; you are up to date with `origin/main`. (Growth plan phase 0 is the exception: its only job is to commit the plan file and the agent-file edits once the owner has approved the plan.)
2. If `audit/CODEX_REVIEW_UPGRADE_PLAN_2026-12.md` exists, read it. Items Codex marked "reject" are skipped; "change" items use Codex's version unless it breaks a section-2 rule.
3. Section 8 decisions that this phase depends on are answered (in the plan or in the conversation). Growth plan: the phase's **Needs** column in section 7 names them (D1 to D5); an item whose decision was answered "no" is skipped as its row says. Upgrade plan: Phase 1 needs decision 1 (dark mode) and 2. Phase 4 needs 4 and 5. Phase 5 needs 3 and 8. Phase 6 needs 6 and 7. If unanswered, ask with AskUserQuestion and stop.

## 1. Route

**Growth plan:** every item row carries a **Route** column. B goes to `builder`. J goes to `judge` (job 1). R goes to a `general-purpose` research agent on Sonnet with the brief in the plan's Appendix B; research agents write one private file each under `_research/` and may run six at a time. D is work you do yourself in the main session: read-only dashboard checks through Chrome, commits, the cache bump. O is for the owner: list it and move on. Respect "stop" markers in the phase's item list (for example after RP2a).

**Upgrade plan:** use this table. If an item is not listed, apply the rule: it is **judgment** if it sets or moves a number, needs a source, places money-related content, decides how the site looks, or writes new published prose; otherwise **mechanical**.

| Route | Items |
|---|---|
| builder (Sonnet) | A1, A4, A5, A6, A7, A8, A9, A11, B1-B10, C1, C2, C3, C4, C6, C8, C9, C10, C11, D3, E1, E3-E5, E7-E14, H1, J3, J4, J5 |
| judge (Opus) implements | A2, A3, A10, G11, J2, C5, C7, D1, D2, D4, D5, D6, E2, E6, F1-F9, G1-G10, H2-H4 |

If the `builder` and `judge` agent types are not registered in this session, spawn `general-purpose` agents instead (`model: sonnet` for builder, `model: opus` for judge) whose prompt starts: "You are the <builder|judge> agent. Read `.claude/agents/<name>.md` and follow it exactly."

Then group the phase's items into tasks: items that edit the same files go in one task (they run in one agent, in sequence). Print the task list with route, files expected, and order before starting.

## 2. Build, review, retry

Run tasks one at a time (they share one working tree). For each task:

1. Spawn the routed agent with: the item ids, "Read the plan rows for these items and follow your agent instructions", and any Codex changes for those items.
2. Spawn a **new** `judge` with job 2 (review), the item ids, and the builder's FILES and HOW TO VERIFY lines. Do not pass the builder's opinions about whether it works.
3. PASS: go to the next task. Do not commit yet.
4. FAIL: send the defects back to the **same** implementing agent (SendMessage) once. Review again with a new judge.
5. Second FAIL on a builder item: re-assign it to a `judge` (job 1) with the defect list. Third FAIL on anything: revert that task's files (`git checkout -- <files>`, delete files it created), record it as blocked, continue with tasks that do not depend on it.

## 3. Phase close

1. If any CSS or JS changed: run the cache bump per `.claude/commands/bump-cache.md`.
2. `npm test` (and the consistency validator if it exists). Must pass.
3. One final `judge` review of the whole phase diff against the phase's rows in section 7: anything missing, conflicting, or regressed across tasks. FAIL here goes back to step 2 for the affected task.
4. Commit per `.claude/commands/ship.md`: stage files explicitly (never `git add -A` or `.`), one commit per phase, body lists items done and items blocked, `Verification:` footer with what passed.
5. **Stop. Ask the user before pushing.** Pushing to `main` deploys to production. Show: items done, items blocked and why, the commit, and anything that needs checking on a real phone.
6. After the user approves and you push: wait for the Vercel status on the commit (`gh api repos/mlanon7/petplanwise/commits/<sha>/statuses`), then re-check the phase's acceptance lines on the live site. Report the results.

## Notes

- Never run two writing agents at once on this working tree. Research agents (route R) are the exception: each writes one file of its own under the gitignored `_research/` folder.
- The dispatcher does not edit site files. If you catch yourself fixing something, route it instead.
- Real-phone checks (sticky hover, iOS input zoom, safe areas) cannot be done by agents. List them for the user every time.
