# Walking Tab - Specification

Added 01/01/2027 (Pawel's call). It **replaced the Running tab**: Pawel was no longer
running, and wanted a tab that shows how much he walks and keeps him motivated to hit a
daily step goal. Fourth tab in `index.html`, DOM id `walking`.

## Where the numbers come from

The `withings-mcp` Worker, route `GET /api/activity?start=YYYY-MM-DD&end=YYYY-MM-DD`
(same bearer token and preflight as the weigh-ins - see `docs/WITHINGS_SPEC.md`). One
object per calendar day (Copenhagen), as Withings reports it for the account. History
starts 20/08/2026.

Never hand-type a step count. There is no Notion write for steps.

## Data

```js
const STEP_GOALS = { "2027-01": 15000 };          // month -> daily goal, agreed with Pawel

const steps = [
  { d: "2026-08-20", s: 16734, km: 13.93, act: 89 },   // one row per calendar day
];
```

| Field | Worker field | Meaning |
|-------|--------------|---------|
| `d` | `date` | Day, `YYYY-MM-DD` |
| `s` | `steps` | Steps that day |
| `km` | `distance_km` | Distance Withings derives from the steps |
| `act` | `active_min` | Withings' count of minutes of moderate or intense movement |

The validator checks: dates well-formed, sorted and unique; `s` and `act` whole numbers
>= 0; `km` a number >= 0; a warning above 80,000 steps; `STEP_GOALS` keys `YYYY-MM` with
whole-number values between 1,000 and 60,000.

## Ingestion rule (data track)

Every "update dashboard" session and every weigh-in pull, after the weigh-ins:

1. Fetch `/api/activity` from **7 days before the last `steps[]` row** to today.
2. **Upsert on `d`:** replace the row for a day already on file, append a new day, keep
   the array sorted. Re-pulling the last week is deliberate: Withings' total for a day
   keeps changing until the device has synced, so a row written early can be too low
   (31/12/2026 first arrived as 103 steps).
3. A row dated `TODAY` is a part-day reading. The page shows it as "so far" and keeps it
   out of every average, streak and chart, so it is safe to write.
4. Validate + smoke, push `main` with the session's other data.

A day Withings returns with 0 steps is written as it comes. Do not delete, estimate or
annotate it, and do not flag a low day - same spirit as the weigh-in rule.

## Monthly goal

`STEP_GOALS` is hand-edited data on a monthly cadence, like `GOALS`: at rollover, ask
Pawel for the new month's daily goal and add the key. Earlier months keep their own
value. A month with no key is measured against the most recent goal on file, and the
page says so under the hero card. Adding or changing a month's goal is data track.

## What the tab shows

1. **Week card** - the week goal is the sum of the seven daily goals (Mon-Sun; 7 x 15,000 =
   105,000 in January 2027). The ring is steps so far this week against it, and the
   headline is what is left divided by the days left, today included, rounded up to the
   next 100 ("21,000 a day for the 3 days left"). This is what makes the tab forward-looking
   (Pawel, 01/01/2027): the page only updates when a session pulls, so it cannot say how
   today is going, but it always opens on a target for today, and a short day can be made
   up later in the week. Below it: the seven days as small rings (green = daily goal hit)
   and the latest full day.
2. **Seven stat cards** - current streak, best streak, 7-day average (vs the 7 days
   before), month so far (days at goal), best day, distance walked, active minutes
   (7-day average).
3. **Five charts** - daily steps (last 60 full days, 7-day average, goal line), active
   minutes (same window), weekly average, month by month (with share of days at goal),
   average by weekday over the last 8 weeks.
4. **Calendar heatmap** - one square per day, darker = closer to or past the goal.

Everything is computed from `steps[]` and `STEP_GOALS` by `buildWalk()`. A "streak" is
consecutive calendar days at or above that day's goal; a missing day breaks it.

Changing what a card or chart computes (the week-goal arithmetic, the streak rule, the 7-day window, the
30%-of-goal shading, the fallback goal) is **recalculation**: development track, ask first.

## Why active minutes and not heart rate

Pawel asked for "brisk minutes" (01/01/2027). The Worker also returns minutes per heart
rate zone, and both heart rate cuts were tested on the 117 days that had them:

- minutes above the lowest zone: median 225 a day, correlation with steps 0.36 - ordinary
  daytime heart rate, not walking effort;
- minutes in the two highest zones: median 4 a day, concentrated on gym days.

Withings' own active minutes (median 114, correlation with steps 0.85) was the measure
that followed walking, so Pawel chose it. Gym sessions count towards it. No heart rate
figure is shown on the tab. Withings' official definitions of its zones and of "active"
were not checked (its developer site was not reachable from the session).

## History - the Running tab

The Running tab (run log from Apple Fitness screenshots, 7 runs, last 28/08/2026) and
its `runs[]` array were removed on 01/01/2027; the race machinery had already been
removed on 01/09/2026 when the half marathon was cancelled. The runs remain in the
Notion Running Log (`32bb42b1-9c89-8139-b344-c60aea4ce195`) and in git history:
`git log --diff-filter=D -- docs/RUNNING_TAB_SPEC.md` finds the old spec, and the commit
before this one has the tab. Bringing running back is a development-track change -
recover it from history rather than rewriting it.

The old spec carried open questions; they are kept on the Notion Running Log, not here.
