# Gym Dashboard - Full Operating Instructions

Complete operating manual for maintaining and updating Pawel's training dashboard.
Any Claude Code session on this repo can continue the work. Ported from the Cowork
"Exercise Tracker" project on 01/08/2026; the Mac/Cowork deploy pipeline is retired -
this repo IS the system now (see `docs/DEPLOYMENT.md`).

---

## Repo Structure

```
training-dashboard/
  index.html                      <- THE DASHBOARD (Training + InBody + Withings + Running tabs)
  CLAUDE.md                       <- Routing layer + workflow contract for sessions
  README.md                       <- System architecture diagram (keep current on workflow changes)
  assets/
    chart.umd.min.js              <- Chart.js 4.4.1, vendored (page loads no external scripts)
    html2pdf.bundle.min.js        <- html2pdf 0.10.1, vendored
  scripts/
    validate.js                   <- Data consistency + syntax check - must exit 0 before push
    smoke.js                      <- Real-browser render check - must pass before push
  docs/
    GYM_DASHBOARD_INSTRUCTIONS.md <- THIS FILE
    DEBRIEF.md                    <- Post-session debrief conversation + Notion journal formats
    RUNNING_TAB_SPEC.md           <- Running tab design specification
    DEPLOYMENT.md                 <- Hosting (GitHub Pages) + publishing details
```

Historical archives (monthly trackers Nov 2025 - Feb 2026, Hevy JSON backups, InBody
scan images) stayed with Pawel when the Cowork project was retired. Scan images now
attach to their Notion Scan Log rows; they are never committed to this public repo.

---

## Data Source: Hevy API

The primary lifting data source is the Hevy workout tracking app.

- REST API, base `https://api.hevyapp.com`, header `api-key: $HEVY_API_KEY`.
  **If a call fails, follow the triage in CLAUDE.md (`## Hevy API` → "If a Hevy call
  fails") before doing anything else** — a 401 and an egress denial have different causes
  and different fixes, and neither justifies silently switching to a pasted export.
  CLAUDE.md is the single source of truth for Hevy access; do not duplicate its status
  claims here.
- Equivalent of the old MCP calls: `GET /v1/workouts?page=1&pageSize=10` (newest
  first, max pageSize 10); a workout-count endpoint can detect new sessions.

### Hevy-to-Dashboard Exercise Name Mapping

| Hevy Name | Dashboard Name |
|-----------|---------------|
| Overhead Press (Barbell) | Overhead Press |
| Pull Up (Weighted) | Weighted Pull-ups |
| Seated Row (Machine) | Seated Row (GRAVEYARD from 08/12/2026) |
| Seated Cable Row - V Grip (Cable) | Seated Cable Row (V Grip) (main charts from 10/12/2026, #155 - new program day 2; a different machine from `Seated Row`, do not merge) |
| Straight Leg Deadlift | SLDL (main charts again from 10/12/2026, #155 - new program day 2) |
| Bench Press (Barbell) | Bench Press (GRAVEYARD from 08/12/2026) |
| Squat (Barbell) | Barbell Squat |
| Preacher Curl (Barbell) | Preacher Curl |
| Seated Triceps Press | Triceps Extension |
| Triceps Extension (Cable) | Triceps Extension |
| Lying Leg Curl (Machine) | Lying Leg Curl |
| Hack Squat (Machine) | Hack Squat |
| Leg Press (Machine) | Leg Press (main charts again from 08/12/2026, #154 - permanent in the new program) |
| Triceps Dip (Weighted) | Weighted Dips (GRAVEYARD from 12/09/2026) |
| Lat Pulldown (Cable) | Lat Pulldown |
| Romanian Deadlift (Barbell) | Romanian Deadlift (GRAVEYARD from 08/12/2026) |
| Single Arm Triceps Pushdown (Cable) | Single Arm Triceps Pushdown |
| Leg Extension (Machine) | Leg Extension (GRAVEYARD from 08/12/2026) |
| Reverse Curl (Cable) | Reverse Curl (GRAVEYARD from 08/12/2026) |
| Hammer Curl (Dumbbell) | Hammer Curl (GRAVEYARD) |
| Iso-Lateral Row (Machine) | Iso-Lateral Row (GRAVEYARD) |
| Chin Up (Weighted) | Chin-ups (GRAVEYARD) |
| Pull Up (Band) | Weighted Pull-ups / Band-Assisted Pull-ups (see below) |
| Chest Fly (Machine) | Chest Fly (main charts again from 10/12/2026, #155 - new program day 2) |
| Seated Chest Flys (Cable) | Chest Fly (same series; cable variant, one 2025 session) |
| Back Extension (Weighted Hyperextension) | Back Extension (GRAVEYARD) |
| Chest Dip (Assisted) | Chest Dip (Assisted) (GRAVEYARD) |
| Chest Press (Machine) | Chest Press (Machine) (GRAVEYARD) |
| Bicep Curl (Cable) | Bicep Curl (see note below - NOT the graveyard entry) |
| Seated Shoulder Press (Machine) | Seated Shoulder Press (GRAVEYARD) |
| T Bar Row | T Bar Row (GRAVEYARD - pending classification, promote on 2nd appearance) |
| JM Press (Barbell) | JM Press (Smith machine - Hevy-side mislabel, see the row's notes) |
| Incline Bench Press (Smith Machine) | Incline Bench Press (Smith) (main charts from 08/12/2026 - new program, promoted on first appearance at Pawel's request) |
| Preacher Curl (Dumbbell) | Preacher Curl (Dumbbell) (main charts from 08/12/2026; NOT the barbell `Preacher Curl` - do not merge) |
| GHD Weighted | GHD (main charts from 08/12/2026; 0 kg = bodyweight) |
| Single Leg Extensions | Single Leg Extensions (GRAVEYARD from 08/12/2026) |

Note: **`Bicep Curl (Cable)` maps to the active `Bicep Curl`, not to the graveyard entry of
the same Hevy name.** Hevy has one cable bicep curl (template `ADA8623C`, 8 sessions). Two of
them - 24/12 and 28/12/2025 - were done in Tunis, training alone, on a different machine, and
live in the graveyard as `Bicep Curl (Cable)`; everything from 26/08/2026 is the home-gym lift
and belongs in `Bicep Curl`. **Do not merge the two series.** This table said "GRAVEYARD" until
12/09/2026 while every session since 26/08/2026 was filed to the active entry - table and
practice disagreed for six months and the error was only found when the card showed the wrong
session count.

Note: "Seated Triceps Press" and "Triceps Extension (Cable)" are the same exercise,
different Hevy template IDs. Map both to "Triceps Extension".

**If a Hevy exercise name is not in this table, do NOT skip it.** Flag it to Pawel and
agree a mapping (or a new dashboard/graveyard entry) before continuing. Silently
dropping unmapped names is how the 2025 history went missing - found and fixed 13/07/2026.

Deliberately not tracked (single-session one-offs, decision 13/07/2026): Bench Press
(Dumbbell), Dumbbell Row, Incline Bench Press (Dumbbell), Lateral Raise (Dumbbell),
Pull Up (Assisted), Seated Leg Curl (Machine), Shoulder Press (Dumbbell).

### Assistance-Load Exercises (inverted scale)

Two series record **assistance**, not added load, so **lower is stronger** and the chart
reads downwards:

- **Band-Assisted Pull-ups** (graveyard) - weight = band assistance in kg.
- **Chest Dip (Assisted)** (graveyard) - weight = machine assistance in kg.

Hevy's `Pull Up (Band)` sessions split across two series:
- If the session contains any unassisted (0 kg) set -> the data point goes to
  **Weighted Pull-ups** as `weight: 0, bestReps: <best reps at 0 kg>` (unit "kg added").
- If every set was band-assisted -> the data point goes to **Band-Assisted Pull-ups**
  as `weight: <lightest band used>, bestReps: <best reps at that band>`.

### Data Extraction Rules

For each exercise in a session, extract ONE data point:

1. Pick the set with the **heaviest weight** used in that session.
2. Record the **best reps achieved at that weight** (not across all sets).
3. If the heaviest weight was only touched for 1 rep but there's a meaningfully better
   e1RM at a lower weight, still pick the heaviest weight.

Example: Bench Press 75 x 4, 75 x 4, 70 x 8 -> `{ weight: 75, bestReps: 4 }`.

**Split-arm lifts** (from 14/12/2026 - currently Preacher Curl (Dumbbell)): still ONE data
point per session, summarised across both arms as above, but every set carries
`arm: "L"` or `"R"` (schema in CLAUDE.md). The arm mapping comes from Pawel in the debrief
unless the PT logged each arm as a separate Hevy exercise; never guess it from set order.

Exception: the very first Bench Press session (11/02/2026) has TWO entries (75 x 1 and
60 x 5) documenting both the initial test and the deload decision. One-off - never repeat.

### PT-Logged Entries

A small number of data points exist with **no Hevy record** (Overhead Press, Seated Row,
Hack Squat, Weighted Dips, Preacher Curl on assorted Nov 2025 / Apr 2026 dates) - they
came from the PT's own log and are flagged in their `note` with `[PT-logged - no Hevy
record...]`. Do not delete them as "orphans" during reconciliation, and do not expect
them to match Hevy.

### Judgement-Call Entries

A handful of data points deliberately use a working set rather than the heaviest set
(e.g. OHP 23/02/2026 kept at 45 x 5 despite a 50 x 2 top single). These are allowlisted
in `scripts/validate.js` (`DELOAD_EXCEPTIONS`) and produce warnings, not errors. Only
"correct" an existing entry when its weight x reps pair does **not** appear in any logged
Hevy set for that session - that indicates a transcription error, not a judgement call.
(Four such transcription errors from Nov 2025 were found and corrected on 01/08/2026 -
see the correction annotations in their notes and the git history.)

### Preacher Curl Weight Note

Hevy sometimes shows 37 kg for what is actually 37.5 kg (barbell increments are 2.5 kg).
Use 37.5 if Hevy shows 37.

---

## Dashboard Architecture

Single self-contained HTML file (`index.html`):

- **Chart.js 4.4.1** - vendored at `assets/chart.umd.min.js` (switched from CDN
  01/08/2026 so the page has zero runtime dependencies on external hosts).
- **Vanilla JavaScript**, no framework. **CSS custom properties** for theming.
- **Tabs:** Training, InBody, Withings, Running (Running: `docs/RUNNING_TAB_SPEC.md`;
  Withings: `docs/WITHINGS_SPEC.md`). InBody and Withings were one "Body Composition" tab
  until 10/09/2026; the InBody tab keeps the DOM id `body-comp`.

### HTML Structure

```
<div class="tab-nav">  <- Tab buttons: Training | InBody | Withings | Running

[Training Tab]
<div id="summary">     <- Summary stat cards (auto-calculated)
<div id="goals">       <- Monthly goals: one progress bar per goal from the GOALS constant;
                          status derived from the logged sets (10/09/2026)
<div id="sections">    <- Exercise charts: one per row, all on ONE shared time axis (> 6-week
                          gaps drawn dashed). #range-training above them: 4W/12W/6M/1Y/All,
                          prev/next, From/To, Reset (default 12W); window kept in the URL
                          fragment (#training=12w&withings=4w) - RANGE controller, 10/09/2026
<div id="tables">      <- Collapsible exercise tables with expandable set detail rows
<div id="graveyard-section">  <- Collapsible retired exercises
<div id="injury-log-section"> <- Collapsible injury history, grouped by muscle group

[Running Tab]
<div id="running-countdown"> ... <div id="running-table">  (see RUNNING_TAB_SPEC.md)

[InBody Tab]  id="body-comp"
<div id="dashboard">   <- InBody header, score hero, KPIs, 6 charts, scan table (exported to PDF)

[Withings Tab]  id="withings"
<div id="withings-block">  <- Withings KPIs, 6 charts, segmental card (see WITHINGS_SPEC.md)
```

### JavaScript Structure

```javascript
const exercises = { ... }   // Active exercise data (Training tab)
const graveyard = { ... }   // Retired exercise data (preserved, not charted)
const injuryLog = [ ... ]   // Injury history
const runs = [ ... ]        // Running data
// const scans = [ ... ]    // InBody data - lives INSIDE initInBodyCharts(), not top level

// THE ONLY constant to update each session:
const TODAY = "YYYY-MM-DD"
// Derived automatically - never edit: SEVEN_DAYS_AGO, fourWeeksAgo (isNew), subtitle, time span
// Fixed race constants:
const RACE_DATE = "2026-09-20"
const TRAINING_START = "2026-01-11"
const TARGET_FINISH_MIN/MAX = 120/130  // finish-time goal (min); pace bands derive from these
```

Rendering is fully automatic from the data arrays. Two hand-edited constants steer it:
`GOALS` (the month's targets - `renderGoals()` draws the progress bars and derives DONE /
Pending from the logged sets) and `EXERCISE_ORDER` (chart order; lifts absent from it get a
NEW badge).

### Exercise Data Format

```javascript
"Exercise Name": {
  muscle: "Chest / Triceps",
  unit: "kg",                  // or "kg added" (weighted bodyweight), "kg assist" (inverted)
  type: "compound",            // or "isolation"
  data: [
    { date: "YYYY-MM-DD", weight: 75, bestReps: 6, note: "...",
      sets: [{"w":75,"r":4},{"w":75,"r":4},{"w":70,"r":8}] },
    // chronological; sets = all working sets in order performed
    // weight/bestReps follow the extraction rule (heaviest weight, best reps at it)
    // a few legacy Nov 2025 rows lack sets - never add new rows without sets
  ]
}
```

Graveyard exercises add: `reason: "why retired"`, `lastSession: "DD/MM/YYYY"`.

### Injury Log Format

```javascript
{
  name: "Injury name (Grade)",
  muscleGroup: "Posterior Chain",       // grouping header
  onset: "YYYY-MM-DD", resolved: "YYYY-MM-DD" | null,
  status: "recovered" | "rehab" | "active",
  cause: "...", affected: ["Exercise (what changed)"],
  timeline: [ { date: "DD/MM", note: "..." } ],
  recoveryDays: number | null,
  lesson: "One-liner takeaway"
}
```

Add a new injury when one is documented in a session debrief; update `status`,
`resolved`, `recoveryDays`, and timeline entries as recovery progresses.

### Charts / Badges

Per-exercise chart: Weight (solid, colored, filled) + Est. 1RM (dashed grey,
`weight * 36/(37-reps)`) + Best Reps (light grey, right axis 0-12).
- **Current PR** badge: latest e1RM equals all-time best (±0.5 kg).
- **NEW** badge: exercise not in `EXERCISE_ORDER` - add it there once established.
- **Injured** badge: currently hardcoded off (`hasInjury = false`).

---

## What to Update Each Session

See CLAUDE.md for the full single-session workflow (debrief -> Notion -> data -> checks
-> push). The dashboard-side mechanics:

1. **Get the workout** (Hevy API or pasted export). Compare dates with existing data
   to identify new sessions.
2. For each exercise: map the name (table above), extract the data point + all sets,
   append chronologically with a meaningful note (PR, target hit, technique, RPE).
3. Update `TODAY` - the only date constant to edit.
4. Goal statuses update themselves from the new sets (a set with weight >= target and
   reps >= target marks the goal DONE); nothing to edit unless a target itself changes.
5. Run both checks: `node scripts/validate.js` and `node scripts/smoke.js`.
6. Commit + push `main` (see `docs/DEPLOYMENT.md`).

---

## Monthly Goal Management

### Setting Goals (start of month)
Agreed with Pawel: Body Composition (PBF/SMM targets), Primary lifts (~4, weight x reps),
Secondary lifts (2-3), Nice-to-have (tracked, no formal target), Cardio (running plan).

### Updating Goals
Goals live in the `GOALS` constant: `month` (`YYYY-MM`) and groups (`tag`, `label`, `title`,
`goals: [{lift, target: {w, r}, from: {w, r}}]`). `renderGoals()` draws one progress row per
goal - bar from the starting set's e1RM to the target's, filled to the best e1RM of any
logged set in the month - and derives the status: DONE (green, full bar, the set and date that hit it) the
first time a logged set in the goal month meets weight AND reps, else Pending. Edit only
the data; never the status. No in-file archive of superseded months.

---

## Graveyard Rules

**If an exercise has no data for 2 consecutive weeks, ASK Pawel whether to keep or
drop it. Never auto-remove.** (Explicit PT/Pawel decisions bypass the ask.)

To retire: cut from `exercises`, paste into `graveyard` with `reason` + `lastSession`,
mark as Paused/removed in goals if applicable.

New movement seen once -> graveyard with a reason (precedents: Single Leg Extensions
#117, T Bar Row #119); promote to `exercises` on second occurrence.

---

## InBody Scans (InBody tab)

Notion Scan Log: page `b3212cc0-f266-4059-bf8d-098ac2369ebc`, data source
`ea0a85b3-a860-45b9-af4e-212d76773a19`. Properties: Scan Date (title, DD/MM/YYYY),
Date, Score, Weight (kg), SMM (kg), BFM (kg), PBF (%), BMI, VFL, WHR.

- Pawel pastes the scan photo into the session.
- Extract all metrics (VFL/WHR may be missing -> `null`; the UI falls back to the
  last scan that has a reading).
- **ASK Pawel what he wants done** before proceeding (update dashboard now, just log
  to Notion, skip, or discuss the numbers first).
- Apply the Notion Dedup Rule (match on Scan Date) before writing the row.
- **Attach the scan image to the Notion row** - images live in Notion, never in
  this public repo.
- Append to `scans[]` (inside `initInBodyCharts()`); everything renders from it.
- Body composition carries no dashboard goal (its own tab is the record).

---

## End-of-Month Checklist

Month-end reconciliation and closeout runs as **one Claude Code session, the first
session on or after the 1st of the new month**. That session owns it end to end. It is
not split between Chat and Code, and it is not left implicit - before Aug 2026 the
month summary was nominally Chat's and in practice nobody's, which is how July 2026
reached the 1st with an unwritten summary.

Interactive session required: steps 1 and 4 need Pawel, and the Notion connector is
unavailable in headless/scheduled runs.

**Reconcile the closing month**

1. **Confirm every goal status with Pawel** - hit, missed, or superseded. Check each
   target against the logged sets first so the conversation starts from data, not memory.
2. **Write the month summary** on the closing month's Notion page, replacing the
   placeholder. Narrative and evaluative, in the style of the June and July 2026
   summaries: session count and consistency, headline wins, what did **not** happen,
   goals hit vs set, and the watch-points carried forward. Name process failures
   plainly - a month that ran without goals or without a planned training block should
   say so.
3. **Check all exercises against the 2-week inactivity rule** (ask before removing).

**Open the new month**

4. **Agree the new month's goals.** Calibrate from the logged sets, not memory - see
   Goal Calibration below. Goals cover current exercises only.
5. **Create the new month's Notion page** as a child of the Gym Hub, using the Month
   Page Template on that page. **Dedup on the month first** - never create a second
   page for a month that already has one.
6. **Carry forward live trackers** (e.g. the Bench 100 kg Watch) to the new month page.
   Leave the closing month's full evaluation log where it is.
7. **Update `GOALS`** with the new month and targets (`month`, and each group's `goals`);
   the section label and statuses follow. No in-file archive - git history and the Notion
   month pages are the record. If no goals are agreed, leave every group's `goals` empty
   and the empty state renders.
8. **Update the Gym Hub index table:** new month `Active`, closing month `Closed`. A
   month is only `Closed` once its summary is written.

(The subtitle/time-span update themselves from TODAY - no manual step.)

### Goal Calibration

Goals are calibrated statistically from the logged sets, not set by feel. Method as run
for August 2026:

- **Per-session top e1RM** - max e1RM across all sets in a session, using the dashboard's
  own `e1rm()` (Brzycki form, `w * 36 / (37 - r)`). Note May-July 2026 used Epley
  (`w * (1 + r/30)`); Session #117 documented Epley overestimating Pawel's true max by
  4-5 kg, so the dashboard form is preferred. Figures are not comparable across the two.
- **Log-linear fit** of `log(e1RM) ~ days` over a ~120-day window; slope gives monthly
  growth, residual SD gives session noise.
- **Shrink and cap the slope** - multiply by `n/(n+6)`, cap at +5%/month, or +3%/month
  for a lift still finding its working load. Un-shrunk fits on new lifts produce absurd
  extrapolations (Reverse Curl fitted +43%/month in Aug 2026 off a load-finding ramp).
- **Exclude the rows the notes already flag** - `NOT trend-valid`, volume days, jet lag.
  In Aug 2026 an unexcluded volume day flipped the RDL trend to -6%/month and would have
  proposed a target below the current lift.
- **Simulate the month that actually exists** - subtract travel and known absences from
  the trainable weeks, and treat sessions within a month as correlated (rho ~0.5), not
  as independent coin flips.
- **The target must be a genuinely new achievement** - reject any candidate where a past
  set had both weight >= and reps >= the candidate. Without this the model will happily
  propose something already lifted.
- **Aim for P(hit) ~40-55%** - "try hard, not an easy win". Use the probability to *choose*
  the target, then stop. **Do not publish it on the dashboard** (retired 13/08/2026, Pawel's
  call) - keep the working figure in the Notion month page alongside the basis, where it
  belongs to the calibration record rather than to the live page.
- **Why the percentages were retired.** They were a start-of-month snapshot that nothing in
  the repo could refresh, so they went stale the moment a session was logged. Scored against
  the three August 2026 goals that were actually hit, the published figures gave a Brier of
  0.247 and a faithful re-implementation of this method gave 0.305 - both **worse than the
  0.235 you get by assigning a flat 40% to every goal.** A number that loses to a constant is
  decoration. Say where a lift stands instead: what was lifted, when, and how far off the
  target it is in e1RM. Do not rebuild the calibrator to "make the percentages live" without
  reading this paragraph first - that was tried on 13/08/2026 and the model was abandoned.
- **Respect the equipment.** Check the target weight exists on that machine; where a
  stack is maxed out, the target is a rep, not a plate.
- **Pawel's calls override the calibration** - record them as deliberate, with the
  calibrated figure noted alongside.

---

Active exercises, current goals, injury status, and body composition are live state.
Read them from `index.html` (`exercises`, `GOALS`, `injuryLog`) and Notion
(InBody Scan Log; Gym Hub -> current month's Training Log for context and decisions).
Do not hardcode snapshots of live state in instruction files.
