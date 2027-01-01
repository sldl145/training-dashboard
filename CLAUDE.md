# Training Dashboard — Update Contract

Single-file dashboard (`index.html`) for Pawel's training, body composition, and walking data.
Live at: https://sldl145.github.io/training-dashboard/ (GitHub Pages, serves `main`).

This repo is updated **directly by Claude Code sessions** — there is no local working copy
anywhere else. Pushing `main` is publishing.

## When to read which doc

| Trigger | Read first |
|---------|-----------|
| "update dashboard" after a gym session | This file (workflow below) + `docs/DEBRIEF.md` for the debrief |
| Detailed data rules, Hevy name mapping, goals/graveyard mechanics | `docs/GYM_DASHBOARD_INSTRUCTIONS.md` |
| Daily steps / Walking tab changes / monthly step goal | `docs/WALKING_TAB_SPEC.md` |
| New Withings weigh-ins / Withings tab changes | `docs/WITHINGS_SPEC.md` |
| New tape measurements (waist/hip) | `docs/TAPE_SPEC.md` |
| How the 14-day block comparison works | `docs/BLOCK_COMPARISON.md` |
| New InBody scan | `docs/GYM_DASHBOARD_INSTRUCTIONS.md` (InBody section) |
| Publishing questions, live-site issues | `docs/DEPLOYMENT.md` |
| Monthly rollover / first session of a new month | `docs/GYM_DASHBOARD_INSTRUCTIONS.md` (End-of-Month Checklist) |
| Setting goals for a new month | `docs/GYM_DASHBOARD_INSTRUCTIONS.md` (Goal Calibration) |
| How the whole system fits together | `README.md` (diagram) |
| Pawel asks "how do I update X" | `workflows.html` (visual guide, live at /workflows.html on Pages) |

Any workflow change must update BOTH the README diagram and `workflows.html` in the
same session — they are the system's self-description.

## The update workflow (single session, post-gym)

When Pawel opens a session after training ("update dashboard", "gym session done", etc.),
one conversation does the whole pipeline — debrief, Notion journal, dashboard, publish:

1. **Debrief.** Ask the post-session questions (how it went, what the PT said, any pain
   signals, anything unusual) — conversation guide and journal formats in
   `docs/DEBRIEF.md`. **One question per message, always.** Never a numbered list of
   questions, never two bundled into one message. Wait for the answer before asking the
   next. Standing instruction from Pawel (22/08/2026); having to restate it every session
   is the most common friction in this flow. Write the **Notion session page** as a child of
   the current month's Training Log: title `Session #NNN - DD/MM/YYYY` (next number in
   sequence), sections Journal / Flags / Decisions / Context. Journal is written in
   Pawel's voice from what he shared. Decisions are the literal dashboard work orders.
   **Notion Dedup Rule applies** (below).
2. **Collect decisions.** The ones just written, plus any still-unchecked Decisions on
   earlier session pages (e.g. from a Chat-side debrief — Chat remains a valid fallback).
3. **Fetch ground truth from Hevy** (see Hevy API below). Cross-check every number
   against the actual Hevy sets. **Hevy always wins** — the PT logs into Hevy; any
   verbal/PT number that contradicts Hevy sets gets the Hevy value plus a correction
   annotation (format below).
4. **Pull Withings weigh-ins** (see Withings weigh-ins below). Everything since the last
   `weighins[]` row, not just today's reading. Then the daily steps for the Walking tab
   (see Daily steps below). Independent of Hevy: a Hevy problem never
   skips this, and a Withings problem never skips Hevy.
5. **Apply targeted edits to `index.html`.** Never regenerate the file or a whole data
   block wholesale — use surgical edits only. Bump the `TODAY` constant (the ONLY date
   constant to update; everything else derives from it).
6. **Validate:** `node scripts/validate.js` AND `node scripts/smoke.js` must both pass
   (validate: warnings OK, errors are not; smoke: real-browser render check).
7. **Commit and push `main` directly** — this is a data update, see Two-track publishing
   below. Commit message convention: `Deploy YYYY-MM-DD HH:MM` with a body summarizing
   what changed.
8. **Check off the executed Decisions** in the Notion session pages (on the same page
   where each was found).

This workflow assumes an interactive session (the Notion connector is not available in
headless/scheduled runs). If Hevy or Notion is unreachable, say so and fall back to data
pasted into the chat — do not guess numbers. For Hevy specifically, work through
"If a Hevy call fails" below **before** falling back; an unexplained "it's blocked" is not
an acceptable diagnosis.

## Month-end closeout (first session on or after the 1st)

If the session is the first on or after the 1st of a month, the closing month needs
reconciling **before** anything else — run the End-of-Month Checklist in
`docs/GYM_DASHBOARD_INSTRUCTIONS.md`, then continue with the workflow above if there is
also a gym session to log. That one session owns the whole closeout: reconcile goal
statuses with Pawel, write the closing month's Notion summary, create the new month page
(dedup on the month), carry live trackers forward, calibrate and write the new goals, and
flip the Gym Hub index. A month is only `Closed` once its summary is written.

Do not leave the summary for "Chat at month end" — that split is retired, and it is why
July 2026 reached the 1st with an unwritten summary.

## Two-track publishing

`main` is the published artifact — GitHub Pages serves it, so a push is a publish. What
route a change takes depends on whether it can only change what the dashboard *says* or
also how it *behaves*.

**Track 1 — data. Straight to `main`, no branch, no PR.**
Adding rows and values. The page's behaviour is untouched; only its contents move.

- session rows in `exercises` / `graveyard` `data` arrays, and their `sets`
- `steps[]` rows (and the month's `STEP_GOALS` entry), `scans[]` entries, `weighins[]` entries, `tape[]` entries
- `PT_BANK.sessions` dates and `PT_BANK.topUps` entries (PT session bank, below)
- the `TODAY` constant
- note text, correction annotations, `**NOT trend-valid**` markers
- monthly hand-edits that follow directly from new data: the `GOALS` constant on rollover,
  adding a lift to `EXERCISE_ORDER`, moving a lift to the graveyard with its `reason`

**Track 2 — development. Branch + PR, Pawel merges.**
Anything that changes how the page works, or how this system works.

- renderers, chart config, tab structure, layout, CSS, event handlers
- new features, new data fields, new sections
- `scripts/` (validator, smoke, preflight), `package.json`, `.claude/`
- `CLAUDE.md`, `docs/`, `README.md`, `workflows.html` — including this file

Branch from current `main`, push the branch, open the PR with a summary of the diff, and
**stop there**. Pawel merges. Do not merge on his behalf, and do not merge because checks
are green — validate + smoke passing is the entry condition for a PR, not approval.

**The test, when a change sits between the two:** if the only thing a reader would notice
is different numbers or words, it is data. If a renderer, a script, or a doc changed, it is
development — even a one-line fix, even an obvious one. When genuinely unsure, ask Pawel
rather than guessing; a wrong call in the data direction publishes unreviewed code.

**Hevy data goes straight to `main`.** Session rows and their sets, the `TODAY` bump, notes,
correction annotations. (Goal statuses derive from the sets automatically since 10/09/2026.) No branch,
no asking, no waiting — a gym session is never held up by a review.

**Recalculation is never data.** Anything that changes how a number is *derived* — adding or
removing a computed field, changing a formula, changing what a chart plots or how it is
structured — is not a data update, even when the only visible difference is different digits.
Say plainly that this is not a data change, explain the options and what each costs, and ask.
Never publish it to `main` on your own judgement.

Worked example (13/08/2026): removing the P(hit) percentages from the Goals cards changed
only text inside `renderGoals`, which passes the letter of the data test — but it was a
decision about what the section *shows*, reached by recalculation, and it belonged in a PR.
The digits-only test is necessary, not sufficient; apply the recalculation rule first.

A single session may do both. Land the data on `main` first so the dashboard is current,
then branch for the structural part — never hold a gym session's data hostage to a PR.

**Branch hygiene.** The harness assigns each session a working branch. On the data track
that branch is bookkeeping only: commit on it, `git merge --ff-only` into `main`, push
**`main` alone**. Never push the working branch on a data update — a pushed branch that
fast-forwarded into `main` is dead the moment it lands, and one per gym session accumulates
(five had by 02/08/2026). Fast-forward means `main`'s history is identical to committing
there directly. On the development track the branch is the deliverable, so it does get
pushed — and is deleted when the PR merges.

Note: a cloud session **cannot delete remote branches** — the git proxy returns HTTP 403
on a ref delete (pushing `main` is unaffected). Cleanup of a stale branch is Pawel's, from
GitHub's branches page. Hence: don't create the litter.

## Explaining the work

**Explain as if Pawel is new to the tooling — he is, and learning it is part of the point.**
He knows his training inside out; git, repos, branches, PRs and the modelling are what he is
picking up as this system runs. Name the concepts rather than assuming them. Say what each
step does and why, *before* doing it, not as a summary afterwards.

When a decision is his, state explicitly what he is deciding and what each option costs.
"Which of these do you want" beats a paragraph he has to reverse-engineer a question out of.

**Tell him what he can usefully check.** He is the human in the loop, and a checkpoint only
works if the person at it can see what is passing through. Be concrete: what to look at, what
would count as wrong, and what you could not verify yourself. The live render is the standing
example — a session can confirm that the published file is the one it pushed (see
Verification), but how the page looks and feels on his phone is something only he can judge.

Being a teacher here is not decoration. It is what makes the recalculation rule above
function: he cannot approve what he cannot follow.

## House rules

- **Notion Dedup Rule.** Before ANY Notion write (session page, Scan Log row), check for an existing entry keyed on the date. Identical → skip.
  Different values → flag to Pawel, do not overwrite. Never silently duplicate or clobber.
- **2-week inactivity rule.** If an exercise has no data for 2 consecutive weeks, never
  remove it on your own — ask Pawel first. Exception: an explicit PT/Pawel decision
  (recorded in a session page) bypasses the ask.
- **Preacher curl quirk.** Hevy shows 37 kg for what is physically 37.5 kg — always log 37.5.
- **Bench 11/02/2026 dual entry** (two rows, same date) is a confirmed one-off historical
  artifact — do not "fix" it, and do not repeat the pattern.
- **Push via git CLI only.** Never move `index.html` content through MCP file-push tools —
  large files get silently truncated in transit.

## PT session bank (Training tab, counter line at the top)

Added 08/12/2026 at Pawel's request. `PT_BANK` in `index.html` holds an anchor
(`{date, left}` - the balance Pawel gave, **after** every session on that date), the dates of
PT sessions since, and any top-ups. The balance is derived, never typed:
`anchor.left - sessions.length + sum(topUps.added)`.

**Every gym session is a PT session and uses one from the bank, unless Pawel explicitly
says "solo session"** (Pawel's rule, 08/12/2026). Do not ask, and do not infer solo from the
Hevy title or anything else - only his words "solo session" exempt it. Each "update
dashboard" session appends the date of every non-solo gym session to `PT_BANK.sessions`. Purchases: append `{date, added}` to
`topUps`. If Pawel gives a recount that disagrees with the card, move the anchor to his
number and date and empty `sessions` up to it - never fudge the derivation. The validator
errors on a negative balance or a date on/before the anchor. The counter shows a run-out date at
3/week, turns **amber below 20** and **red below 5** (Pawel, 08/12/2026); the validator warns below 20 -
tell Pawel when it fires.
Data track. The run-out projection (3/week, `PT_BANK_RATE`) is a derived figure: changing
it is recalculation.

## Daily steps (Walking tab)

Spec: `docs/WALKING_TAB_SPEC.md`. The Walking tab replaced the Running tab on 01/01/2027
(Pawel's call - he is not running; he wants to see how much he walks and be motivated to
hit a daily step goal). `runs[]` and the run workflow are gone; the old runs stay in the
Notion Running Log and in git history. Do not ask for run screenshots.

Source: the same Worker as the weigh-ins, `/api/activity`. Every "update dashboard"
session and every weigh-in pull, right after the weigh-ins: fetch from **7 days before the
last `steps[]` row** to today and **upsert on `d`** (replace a day already on file, append a
new one, keep sorted). The week of overlap is deliberate - Withings' total for a day keeps
changing until the device syncs. Row shape `{d, s, km, act}`; mapping in the spec. Data
track, no Notion write, never hand-typed.

A row dated `TODAY` is a part-day reading; the page shows it as "so far" and leaves it out
of averages, streaks and charts. Low or zero days are written as Withings returns them -
never flag, annotate or delete one.

`STEP_GOALS` holds the daily goal per month (January 2027: 15,000 - Pawel). At rollover,
ask Pawel for the new month's goal and add the key; a month without one is measured against
the latest goal on file. Data track. Changing how a streak, average or shading is computed
is recalculation.

## InBody scans (InBody tab)

Scan photo pasted into the session →
1. Extract: Scan Date, Score, Weight, SMM, BFM, PBF, BMI, VFL, WHR (VFL/WHR may be absent → `null`).
2. Write the Notion Scan Log row (**dedup on Scan Date**; properties listed in Notion IDs below).
3. **Attach the scan image to that Notion row** — images live in Notion, NEVER in this
   public repo.
4. Append to `scans[]` in `index.html` (date format `DD/MM/YYYY`). Header, hero, KPIs,
   charts, and table all derive from the array.

## Withings weigh-ins (Withings tab, daily)

Source: Cloudflare Worker `withings-mcp` (spec: `docs/WITHINGS_SPEC.md`). Env var
`WITHINGS_TOKEN`; host `withings-mcp.paul-rucki.workers.dev` must be on the egress
allowlist. `scripts/withings-preflight.sh` runs at SessionStart; its verdict is in your
context - never call Withings "blocked" without it.

Every "update dashboard" session, after Hevy: fetch
`/api/measures?start=<last weighins[].dt date>&end=<today>`, drop `complete:false`, dedup on
`dt`, append to `weighins[]` (schema in the spec), keep sorted. Data track: straight to
`main` with the session's other data. No Notion write. Never hand-type a weigh-in from the
phone app.

`weighins[]` (Withings, daily, home) and `scans[]` (InBody, monthly, SATS) are different
instruments and stay separate series. `muscle_mass` is not SMM. Do not merge, calibrate or
compare them as if they were one. Since 10/09/2026 they are separate tabs as well (Pawel's
call); the InBody tab keeps the DOM id `body-comp`.

**Weigh-ins are always valid** (Pawel, 14/10 and 19/10/2026). Never mark a `weighins[]` row
`**NOT trend-valid**`, and never flag a single-day jump - not for travel, illness, a late meal
or a big drop overnight. Daily fluctuation is the reason the tab reads trends and the block
comparison rather than single readings; the noise is already priced in there.

`algo` changes between rows are scale-side model updates; the charts mark them. Do not
write a note interpreting a step that coincides with one.

Rarely: Withings issues a fresh one-year refresh token at every refresh, so in regular use
the countdown never runs down. It only comes due after about a year with no pull at all, or
if the tokens are lost. When preflight says the refresh token is < 30 days from expiry or the
Worker is not authorised, tell Pawel to open
`https://withings-mcp.paul-rucki.workers.dev/auth` in a browser once, paste the shared
secret (the `WITHINGS_TOKEN` value) into the form, and approve on the Withings page.

## Tape measurements (Withings tab, weekly)

Spec: `docs/TAPE_SPEC.md`. Added 16/09/2026 after the SATS InBody broke with no repair date,
which removed the only instrument that could cross-check the scale. Every other composition
number on the dashboard comes from bioelectrical impedance, whose systematic error tracks
hydration; a tape measures a length and fails independently, so the two agreeing means
something.

**The only hand-typed series in the repo** - there is no API for a tape measure, so the
validator is the only guard. Never invent, interpolate or round a missed measurement.

Pawel says or pastes the numbers → dedup on `date` → append to `tape[]` → validate + smoke →
push with the session's other data. Data track. No Notion write.

Cadence: weekly, on Thursday (Pawel, 14/10/2026: "it is a Thursday job").

**Paused since 01/01/2027** (Pawel: the tape is lost; last reading 17/12/2026). Do not ask
for a measurement or remind him until he says there is a new tape. The series, charts and
rules stay as they are; the 28-day tape block will simply run out of readings.

Protocol (reproduced in the page's empty state, and worth restating if he asks): same
morning slot as the weigh-in, fasted, before drinking; standing relaxed at the end of a
normal exhale; waist at the navel, hip at the widest point of the glutes; three passes each,
record the **median**. An off-protocol reading gets a `note` saying so, not a deletion.

`tape[]` WHR (measured) and `scans[].whr` (the InBody's impedance-derived **model output**)
are different instruments. Never merge, calibrate or plot them on one axis - same rule as
`weighins[]` vs `scans[]`.

## Block comparison (how the Withings tab is meant to be read)

Spec: `docs/BLOCK_COMPARISON.md`. The card at the top of the Withings tab compares the
trailing 14-day block of readings against the 14 before it (tape: 28-day blocks, since a
weekly series puts only 2 readings in a fortnight), and calls a change real only when it
clears a noise threshold computed from the series' own scatter.

It exists because per-reading noise on this scale is about the size of a fortnight's real
change (0.29 kg on weight, 0.42 on fat mass, 0.58 on muscle - measured 16/09/2026), so a
day-to-day reading is a reading of noise. **When Pawel asks what the scale is showing, answer
from the block comparison, not from the latest reading.**

`BLOCK_DAYS`, the minimum readings per block, and the threshold formula change how a number
is *derived*: that is **recalculation, not data** - development track, ask first.

## Notion page IDs

- Gym Hub (index of everything): `349b42b1-9c89-81f6-9a18-c723b2273f98`
- Running Log (cumulative page, historical - no new entries since the Running tab was
  removed 01/01/2027): `32bb42b1-9c89-8139-b344-c60aea4ce195`
- InBody Scan Log: page `b3212cc0-f266-4059-bf8d-098ac2369ebc`,
  data source `ea0a85b3-a860-45b9-af4e-212d76773a19`
- Session pages are children of the current month's Training Log, titled
  `Session #XX - DD/MM/YYYY`, with sections Journal / Flags / Decisions / Context.

## Hevy API

- Env var `HEVY_API_KEY` is set in the Claude Code environment (Hevy Pro key from
  hevy.com → Settings → Developer).
- Base URL `https://api.hevyapp.com`, auth header `api-key: $HEVY_API_KEY`.
- Confirmed endpoints (verified live 01/08/2026):
  - `GET /v1/workouts?page=1&pageSize=10` — newest first, paginated. Returns
    `{page, page_count, workouts: [...]}`. Each workout: `id`, `title`,
    `start_time`/`end_time` (ISO 8601), `exercises[]` with `title`,
    `exercise_template_id`, and `sets[]` of `{index, type, weight_kg, reps, rpe, ...}`.
  - `GET /v1/workouts/events?since=<ISO datetime>&page=1&pageSize=10` — changes since
    a date. Returns `{page, page_count, events: [{type: "updated"|..., workout: {...}}]}`.
  - `GET /v1/workouts/count` — returns `{workout_count}`.
- **Environment requirement.** Hevy works only in a cloud environment that both defines
  `HEVY_API_KEY` and allowlists `api.hevyapp.com` for egress. That is a property of the
  environment, not of this repo or of the system — do not assume it holds in the session
  you are in, and do not record "it works" as a general fact.

### If a Hevy call fails — diagnose, never guess

A SessionStart hook (`scripts/hevy-preflight.sh`) probes Hevy at session start and its
verdict is already in your context. Re-run it any time with `npm run preflight`.

**Never call Hevy "blocked", "denied by network policy" or "unreachable" without a probe
result behind it, and never fall back to a pasted export before telling Pawel which row
below applies.** These three failures look nothing alike:

| Symptom | Meaning | Fix |
|---|---|---|
| HTTP `401`, body `InvalidApiKey` | Host reached fine; key missing/expired/revoked. **Not a network problem** — a 401 *proves* the host is allowlisted | Pawel: regenerate at hevy.com → Settings → Developer, set `HEVY_API_KEY` in the environment, start a **new** session |
| curl exit `56`, `CONNECT tunnel failed, response 403`, `%{http_code}` = `000` | Egress proxy refused the connection. **Not a key problem** | Pawel: claude.ai/code → environment selector → Custom network access → add `api.hevyapp.com` → **new** session. You cannot fix or route around this |
| any other curl exit (6/7/28/35) | Inconclusive / transient | Re-run `npm run preflight` and retry. Do **not** call it a policy block |

An egress denial never produces an HTTP 403 — the "403" appears only in curl's stderr.
Confirm with the proxy's own record before using the "blocked" wording:

    curl -sS "http://127.0.0.1:${HTTPS_PROXY##*:}/__agentproxy/status" | jq '.recentRelayFailures'

An entry with `"host": "api.hevyapp.com:443"` and `"kind": "connect_rejected"` is the only
evidence that justifies it — and even then the proxy classes that as *"policy denial **or
upstream failure**"*, so never claim it is permanent. Do not retry a denial in a loop;
report it (`/root/.ccr/README.md`).

**The failure mode that has actually happened** (02/08/2026): the environment selector is
per-surface, and on the phone it was left on `Default`, which has neither the key nor the
allowlist entry. Both symptoms appeared at once and looked like one mysterious outage.
Check the selector at the top of the app before concluding anything is broken.

A pasted export remains a legitimate fallback — but only **after** the matching row above
has been said out loud to Pawel, and every number written from it must be flagged as not
API-verified.

## Data conventions (the important part)

### Heaviest-weight rule
A session row's `weight` = the heaviest set of that session; `bestReps` = the best reps
**at that weight**. This holds even when a lighter set had a better e1RM (e.g. 85×1 single
logged over 82.5×4). Exception: a deliberate deload can be logged at the working weight
with the heavier single still in `sets` — only when the session note explicitly says so
(precedents: Bench 11/02/2026, OHP 23/02/2026 & 11/03/2026).

### Row schema (exercises & graveyard)
```json
{"date":"YYYY-MM-DD","weight":80,"bestReps":5,"note":"...","sets":[{"w":80,"r":5},{"w":75,"r":6}]}
```
- `data` arrays are chronologically sorted; every row should have `sets` (a few legacy
  PT-only rows don't — never add new ones without).
- The summary MUST match a real set (validator enforces this).
- **Per-arm sets** (added 14/12/2026, Pawel): on a lift whose arms are tracked separately,
  each set carries `"arm":"L"` or `"arm":"R"`, e.g. `{"w":12,"r":10,"arm":"R"}`. Tag every set
  in the row or none (validator enforces both). The row summary still follows the
  heaviest-weight rule across both arms; the chart then draws Left and Right **weight lifted**
  as two lines on one axis (not e1RM - Pawel, 14/12/2026: plot the numbers he lifted), each
  arm's point the heaviest weight that arm completed, reps in the tooltip. A missed attempt
  Hevy logged gets `"failed":true` on the set: it stays in `sets` and the set list but never
  sets an arm's point (precedent: left 12 x 1, 14/12/2026).
  Rows before the split stay untagged and plot as one "Both arms" line - never back-fill
  arms from memory. Current split lifts: **Preacher Curl (Dumbbell)** from 14/12/2026
  (Session #157). Hevy records both arms under one exercise, so unless the PT logs each
  arm as its own Hevy exercise, ask Pawel in the debrief which set was which arm.

### Notes style
- Narrative, information-dense; session number as `Session #NNN`; RPE where known.
- `**bold**` for PRs and headline findings.
- `**NOT trend-valid**` marker for readings contaminated by travel/illness/post-fail
  fatigue — plotted but excluded from trend interpretation.
- **e1RM figures are always Brzycki, `w x 36/(37-r)`** — the formula the page's own
  `e1rm()` and Est. 1RM column use. Epley (`w x (1 + r/30)`) was retired 01/08/2026 after
  Session #117 found it overestimating by 4-5 kg. The validator errors on any `e1RM N.N`
  in a note that matches Epley for a set on that row, and warns on one it cannot derive
  from the row's sets at all (legitimate for cross-references and targets — check, don't
  ignore). Figures inside `[...]` are skipped, so correction annotations may quote the
  old numbers.
- Corrections: never silently rewrite history. Append
  `[Corrected DD/MM/YYYY from Hevy sets: was X x Y - value not found in any logged set. Heaviest-weight rule applied.]`
  A formula correction takes the same form but says what was restated and, if a claim
  rested on the wrong figure, **retires the claim explicitly rather than renumbering it**
  (precedents: RDL 10/08 fixed 13/08; the 14-row pass of 15/08/2026).

### Exercise lifecycle
- New movement appears once → **graveyard** with a `reason`, not the main charts
  (precedent: Single Leg Extensions #117, T Bar Row #119). Promote on second occurrence.
- Retired movements move from `exercises` to `graveyard` with `reason` + `lastSession`.
- `EXERCISE_ORDER` (in the script) controls chart order; lifts absent from it get a NEW
  badge. When a lift stops being new, add it to `EXERCISE_ORDER`.

### Goals cards
- **The Goals section shows goals and nothing else** (Pawel's call, 01/08). A card earns
  its place only by carrying a target with a live status. Program descriptions, open
  questions, PT decisions, probability watches, philosophy and month narrative do **not**
  go here — they live in Notion.
- **A card carries lift, target, starting point and status. Nothing else** (Pawel's call,
  01/09). **Per-target status prose is not a status** - "Pending" and "DONE" are, plus the
  set that hit it. Do not write the evidence, the gap in e1RM, the equipment caveat or the
  reason a lift has no target into the card; all of that belongs on the Notion month page,
  and writing it twice puts it on a public page as well. This rule exists because the
  September 2026 rollover shipped exactly that and had to be stripped the same evening -
  the original exclusion list above named the categories but not the per-target commentary,
  which is the form the mistake actually takes.
- Rows explaining why a lift has **no** target are commentary, not goals. Record the reason
  on the month page and leave the lift off the cards entirely.
- Do not restate another tab. The daily step goal lives on the Walking tab
  (`STEP_GOALS`); body composition lives on its own tab; injury state is the Injury
  Log section further down the Training tab.
- When no goals are agreed for the current month, `renderGoals` renders the empty state
  (`Currently no goals are set up.`) — do not backfill it with context to look full.
- Goals are the `GOALS` constant (`month` + groups of `{lift, target: {w, r}, from: {w, r}}`),
  hand-edited data on a monthly cadence; `renderGoals` draws one progress row per goal
  (since 10/09/2026): the bar runs from the starting set's e1RM to the target's and fills
  to the best e1RM of any logged set in the month. **Status is derived, never typed**: DONE the first time a
  logged set in the goal month has weight >= target and reps >= target, with that set and
  date shown; otherwise Pending. On rollover: replace `month` and the groups' `goals`; the
  section label follows `month`. Superseded months are **not** archived in `index.html` —
  git history and the Notion session pages are the record. (Step/scan data conventions:
  see their sections above.)

## Verification

- `node scripts/validate.js` — data consistency + inline-script syntax. Must pass (exit 0).
- `node scripts/smoke.js` — renders the page in headless Chromium, clicks all four tabs,
  fails on any console/page error or undrawn chart. Must pass. (First run in a fresh
  container: `npm install` to get playwright-core; browsers are pre-installed at
  `/opt/pw-browsers` — never run `playwright install`.)
- **GitHub runs both checks again by itself** (`.github/workflows/checks.yml`, since 01/2027) on
  every push to `main` and every pull request. It is a safety net, not a gate: a push still
  publishes immediately, and the session still runs both checks *before* pushing. A red cross
  on a commit or PR means a check failed on GitHub's machine - investigate, never ignore.
- `GOALS`, `EXERCISE_ORDER`, and other hand-edited data: eyeball the rendered page.
- After pushing, the live page updates within ~a minute:
  https://sldl145.github.io/training-dashboard/ — spot-check the tab you touched.
  Since 01/01/2027 `sldl145.github.io` is on the `training-dashboard` environment's egress
  allowlist, so the session does this itself: wait ~60s, then
  `curl -sS https://sldl145.github.io/training-dashboard/ | sha256sum` and compare with
  `git show origin/main:index.html | sha256sum`. Equal = the pushed file is what is being
  served; say so. Different after a few minutes = report it, with both hashes. If the fetch
  itself is refused (curl exit 56), the session is in an environment without the allowlist
  entry: say the push is verified and the live page is not, and do not read the refusal as
  the site being down. This proves the file, not the look - smoke.js covers rendering, and
  Pawel's own eyes on his phone remain the final check.
- **Both pages carry `<meta name="robots" content="noindex, nofollow, noarchive">`** (Pawel's
  call, 01/01/2027): the repo and page are public, and this asks search engines not to list
  them. Do not remove it. It is a request, not a lock - anyone with the link still sees the page.

## History / provenance

- Until Aug 2026 this repo was updated by Cowork on a local machine and pushed manually;
  the Gym Hub page in Notion documents the system. Session journals remain in Notion —
  this repo is the rendered dashboard, Notion is the narrative record.
