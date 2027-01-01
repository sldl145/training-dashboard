#!/usr/bin/env node
// Data + syntax validator for index.html. Run before every push: node scripts/validate.js
// Exit 0 = OK (warnings allowed), exit 1 = errors found.
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

// ---- 1. Inline script must parse ----
const scriptStart = src.indexOf('<script>', src.indexOf('</head>'));
const script = src.slice(scriptStart + 8, src.lastIndexOf('</script>'));
try {
  new Function(script);
} catch (e) {
  console.error('ERROR: inline script does not parse: ' + e.message);
  process.exit(1);
}

// ---- 2. Extract the data blobs ----
function extract(name, next) {
  const start = src.indexOf('const ' + name + ' = ');
  const end = src.indexOf(next, start);
  if (start === -1 || end === -1) throw new Error('could not locate const ' + name);
  return src.slice(start, end).replace('const ' + name, 'globalThis.' + name);
}
eval(extract('exercises', '// ========== GRAVEYARD'));
eval(extract('graveyard', '// ========== HELPERS'));
eval(extract('STEP_GOALS', 'const steps = '));
eval(extract('steps', 'function buildWalk'));
eval(extract('tape', '// ========== WITHINGS WEIGH-INS'));
eval(extract('weighins', '// ========== DATA =========='));
eval(extract('scans', 'const labels = scans'));
eval(extract('PT_BANK', 'const PT_BANK_RATE'));
const TODAY = (src.match(/const TODAY = "(\d{4}-\d{2}-\d{2})"/) || [])[1];

const isNum = v => typeof v === 'number' && !Number.isNaN(v);

const errors = [];
const warnings = [];

// Rows where logging a lighter top weight than the heaviest set is documented as deliberate
const DELOAD_EXCEPTIONS = new Set([
  'Bench Press|2026-02-11',
  'Overhead Press|2026-02-23',
  'Overhead Press|2026-03-11',
]);

for (const [name, ex] of Object.entries(exercises)) {
  let prev = '';
  ex.data.forEach((d, i) => {
    if (d.date < prev) errors.push(`${name}: date out of order at index ${i}: ${d.date} after ${prev}`);
    prev = d.date;
    if (d.sets && d.sets.length) {
      if (!d.sets.some(s => s.w === d.weight && s.r === d.bestReps))
        errors.push(`${name} ${d.date}: summary ${d.weight} x ${d.bestReps} matches no logged set: ${JSON.stringify(d.sets)}`);
      const maxW = Math.max(...d.sets.map(s => s.w));
      if (d.weight !== maxW && !DELOAD_EXCEPTIONS.has(`${name}|${d.date}`))
        warnings.push(`${name} ${d.date}: top weight ${d.weight} below heaviest set ${maxW} (heaviest-weight rule - deliberate deload? add to DELOAD_EXCEPTIONS if so)`);
    } else {
      warnings.push(`${name} ${d.date}: no sets recorded (legacy rows only - new rows must have sets)`);
    }
  });
}

for (const [name, ex] of Object.entries(graveyard)) {
  let prev = '';
  ex.data.forEach((d, i) => {
    if (d.date < prev) errors.push(`graveyard ${name}: date out of order at index ${i}: ${d.date} after ${prev}`);
    prev = d.date;
  });
  if (!ex.reason) warnings.push(`graveyard ${name}: missing reason`);
  if (!ex.lastSession) warnings.push(`graveyard ${name}: missing lastSession`);
}

// Walking tab: steps[] comes from the Worker's /api/activity, one row per calendar day.
let prevStep = '';
steps.forEach(r => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.d || '')) { errors.push(`steps: bad date ${JSON.stringify(r.d)}`); return; }
  if (r.d <= prevStep) errors.push(`steps: ${r.d} is out of order or duplicated (after ${prevStep})`);
  prevStep = r.d;
  if (!Number.isInteger(r.s) || r.s < 0) errors.push(`steps ${r.d}: s must be a whole number >= 0, got ${r.s}`);
  if (r.s > 80000) warnings.push(`steps ${r.d}: ${r.s} steps is implausibly high - check the pull`);
  if (typeof r.km !== 'number' || r.km < 0) errors.push(`steps ${r.d}: km must be a number >= 0`);
  if (!Number.isInteger(r.act) || r.act < 0) errors.push(`steps ${r.d}: act (active minutes) must be a whole number >= 0`);
});
Object.entries(STEP_GOALS).forEach(([m, g]) => {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)) errors.push(`STEP_GOALS: key "${m}" is not YYYY-MM`);
  if (!Number.isInteger(g) || g < 1000 || g > 60000) errors.push(`STEP_GOALS ${m}: ${g} is not a plausible daily step goal`);
});

const parseScan = s => { const [dd, mm, yy] = s.date.split('/'); return `${yy}-${mm}-${dd}`; };
let prevScan = '';
scans.forEach(s => {
  const iso = parseScan(s);
  if (iso < prevScan) errors.push(`scans: date out of order: ${s.date}`);
  prevScan = iso;
  if (s.bfm != null && s.pbf != null && Math.abs(s.bfm / s.weight * 100 - s.pbf) > 0.35)
    warnings.push(`scan ${s.date}: pbf ${s.pbf}% inconsistent with bfm/weight = ${(s.bfm / s.weight * 100).toFixed(1)}%`);
});

// ---- Withings weigh-ins (docs/WITHINGS_SPEC.md -> Validator additions) ----
// weighins[] is a different instrument from scans[] and is never cross-checked against it.
{
  const ISO_DT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/;
  const SEG_KEYS = ['trunk', 'lLeg', 'rLeg', 'lArm', 'rArm'];
  const SEG_TOTALS = { ffm: 'ffmKg', fat: 'fatKg', muscle: 'muscleKg' };
  let prevDt = '';
  weighins.forEach((w, i) => {
    if (!ISO_DT.test(w.dt || ''))
      errors.push(`weighin index ${i}: dt "${w.dt}" is not ISO local YYYY-MM-DDTHH:MM:SS`);
    if (prevDt && w.dt < prevDt) errors.push(`weighins: out of order at index ${i}: ${w.dt} after ${prevDt}`);
    if (prevDt && w.dt === prevDt) errors.push(`weighins: duplicate dt ${w.dt}`);
    prevDt = w.dt;

    ['kg', 'fatPct', 'fatKg', 'ffmKg'].forEach(k => {
      if (!isNum(w[k])) errors.push(`weighin ${w.dt}: ${k} missing or non-numeric`);
    });
    if (isNum(w.kg) && isNum(w.fatKg) && isNum(w.ffmKg) && Math.abs(w.fatKg + w.ffmKg - w.kg) > 0.1)
      errors.push(`weighin ${w.dt}: fatKg ${w.fatKg} + ffmKg ${w.ffmKg} = ${(w.fatKg + w.ffmKg).toFixed(2)}, but kg is ${w.kg}`);

    // Pulse wave velocity and vascular age (added 21/09/2026). The scale reports them as a
    // pair or not at all, so both keys must exist on every row (null when not reported) and
    // one cannot be present without the other. Ranges are plausibility guards on a
    // hand-editable file, not physiology.
    ['pwv', 'vascAge'].forEach(k => {
      if (!(k in w)) errors.push(`weighin ${w.dt}: ${k} key missing (use null when the scale did not report it)`);
      else if (w[k] != null && !isNum(w[k])) errors.push(`weighin ${w.dt}: ${k} must be numeric or null`);
    });
    if ((w.pwv == null) !== (w.vascAge == null))
      errors.push(`weighin ${w.dt}: pwv and vascAge are reported together - one is null and the other is not`);
    if (isNum(w.pwv) && (w.pwv < 4 || w.pwv > 20))
      errors.push(`weighin ${w.dt}: pwv ${w.pwv} m/s is outside the plausible 4-20 range`);
    if (isNum(w.vascAge) && (w.vascAge < 18 || w.vascAge > 100))
      errors.push(`weighin ${w.dt}: vascAge ${w.vascAge} is outside the plausible 18-100 range`);

    if (w.seg == null) return;
    for (const [metric, totalKey] of Object.entries(SEG_TOTALS)) {
      const seg = w.seg[metric];
      if (!seg) { errors.push(`weighin ${w.dt}: seg present but seg.${metric} is missing`); continue; }
      const keys = Object.keys(seg);
      if (keys.length !== 5 || !SEG_KEYS.every(k => isNum(seg[k])))
        errors.push(`weighin ${w.dt}: seg.${metric} must carry five numeric keys ${SEG_KEYS.join('/')}, got ${keys.join('/')}`);
      else if (isNum(w[totalKey])) {
        const sum = SEG_KEYS.reduce((a, k) => a + seg[k], 0);
        if (Math.abs(sum - w[totalKey]) > 0.2)
          errors.push(`weighin ${w.dt}: seg.${metric} sums to ${sum.toFixed(2)} but ${totalKey} is ${w[totalKey]}`);
      }
    }
  });
}

// ---- Tape measurements (docs/TAPE_SPEC.md) ----
// Hand-entered, so the validator is the only guard there is: no API cross-check exists for
// a tape measure. tape[].whr is NOT comparable to scans[].whr (measured vs impedance-model)
// and the two are deliberately never checked against each other.
{
  const ISO_D = /^\d{4}-\d{2}-\d{2}$/;
  let prevDate = '';
  tape.forEach((t, i) => {
    if (!ISO_D.test(t.date || ''))
      errors.push(`tape index ${i}: date "${t.date}" is not ISO YYYY-MM-DD`);
    if (prevDate && t.date < prevDate) errors.push(`tape: out of order at index ${i}: ${t.date} after ${prevDate}`);
    if (prevDate && t.date === prevDate) errors.push(`tape: duplicate date ${t.date}`);
    prevDate = t.date;

    if (!isNum(t.waist)) errors.push(`tape ${t.date}: waist missing or non-numeric (it is the required field)`);
    else if (t.waist < 50 || t.waist > 200) errors.push(`tape ${t.date}: waist ${t.waist} cm is outside 50-200 - cm, not inches?`);

    if (t.hip != null) {
      if (!isNum(t.hip)) errors.push(`tape ${t.date}: hip present but non-numeric`);
      else if (t.hip < 50 || t.hip > 200) errors.push(`tape ${t.date}: hip ${t.hip} cm is outside 50-200 - cm, not inches?`);
      else if (isNum(t.waist) && t.waist / t.hip > 1.3)
        warnings.push(`tape ${t.date}: waist/hip = ${(t.waist / t.hip).toFixed(2)} - check the two are not swapped`);
    } else {
      warnings.push(`tape ${t.date}: no hip measurement - WHR cannot be computed for this row`);
    }

    // A jump this size between consecutive measurements is a typo or a protocol slip, not a body.
    const prev = tape[i - 1];
    if (prev && isNum(t.waist) && isNum(prev.waist) && Math.abs(t.waist - prev.waist) > 5)
      warnings.push(`tape ${t.date}: waist moved ${(t.waist - prev.waist).toFixed(1)} cm since ${prev.date} - re-measure or annotate`);
  });
}

// ---- PT session bank: dates in order, after the anchor, not in the future; balance >= 0 ----
{
  const iso = d => /^\d{4}-\d{2}-\d{2}$/.test(d);
  const a = PT_BANK.anchor;
  if (!a || !iso(a.date)) errors.push('PT_BANK: anchor.date missing or not ISO YYYY-MM-DD');
  if (!a || !Number.isInteger(a.left) || a.left < 0) errors.push('PT_BANK: anchor.left must be a whole number >= 0');
  let prev = null;
  PT_BANK.sessions.forEach((d, i) => {
    if (!iso(d)) errors.push(`PT_BANK.sessions[${i}]: "${d}" is not ISO YYYY-MM-DD`);
    else if (a && d <= a.date) errors.push(`PT_BANK.sessions: ${d} is on or before the anchor ${a.date}, which already counts it`);
    if (TODAY && d > TODAY) errors.push(`PT_BANK.sessions: ${d} is after TODAY ${TODAY}`);
    if (prev && d <= prev) errors.push(`PT_BANK.sessions: ${d} out of order or duplicated after ${prev}`);
    prev = d;
  });
  PT_BANK.topUps.forEach((u, i) => {
    if (!u || !iso(u.date) || !Number.isInteger(u.added) || u.added <= 0) errors.push(`PT_BANK.topUps[${i}]: needs { date: ISO, added: whole number > 0 }`);
  });
  const left = a.left - PT_BANK.sessions.length + PT_BANK.topUps.reduce((t, u) => t + (u.added || 0), 0);
  if (left < 0) errors.push(`PT_BANK: balance is ${left} - more sessions logged than paid for; check sessions/topUps with Pawel`);
  if (left >= 0 && left < 20) warnings.push(`PT_BANK: ${left} sessions left (amber below 20, red below 5) - tell Pawel`);
}

// ---- Numeric sanity: NaN/non-numeric values would silently break charts ----
for (const [name, ex] of Object.entries(exercises)) {
  ex.data.forEach(d => {
    if (!isNum(d.weight) || !isNum(d.bestReps)) errors.push(`${name} ${d.date}: non-numeric weight/bestReps`);
    (d.sets || []).forEach((s, i) => { if (!isNum(s.w) || !isNum(s.r)) errors.push(`${name} ${d.date}: non-numeric set ${i + 1}`); });
    // Per-arm split (14/12/2026): arm is 'L' or 'R', and a row is either fully tagged or not at all -
    // a half-tagged row would silently drop its untagged sets from both arm lines.
    const sets = d.sets || [];
    const tagged = sets.filter(s => s.arm !== undefined);
    tagged.forEach((s, i) => { if (s.arm !== 'L' && s.arm !== 'R') errors.push(`${name} ${d.date}: set arm must be "L" or "R", got ${JSON.stringify(s.arm)}`); });
    sets.forEach((s, i) => { if (s.failed !== undefined && s.failed !== true) errors.push(`${name} ${d.date}: set ${i + 1} failed must be true or absent, got ${JSON.stringify(s.failed)}`); });
    if (tagged.length && tagged.length !== sets.length) errors.push(`${name} ${d.date}: ${tagged.length} of ${sets.length} sets carry an arm - tag every set or none`);
  });
}
scans.forEach(s => { ['score', 'weight', 'smm', 'bfm', 'pbf', 'bmi'].forEach(k => { if (!isNum(s[k])) errors.push(`scan ${s.date}: non-numeric ${k}`); }); });

// ---- e1RM figures quoted in notes must match the dashboard's own formula ----
// The page computes Brzycki, w * 36/(37 - r). Epley, w * (1 + r/30), was retired on
// 01/08/2026 after Session #117 found it overestimating by 4-5 kg. Epley figures had
// nevertheless survived in note prose, where they contradicted the Est. 1RM column on
// the very same row - corrected on one RDL row 13/08/2026 and across 11 rows 15/08/2026.
// This check is what stops it coming back a third time.
//
// Bracketed spans are skipped on purpose: [Corrected ...] annotations quote the old
// figures by design, and so does any note discussing a formula artifact.
const brzycki = (w, r) => (r <= 1 ? w : w * 36 / (37 - r));
const epley = (w, r) => w * (1 + r / 30);
const nearTo = (a, b) => Math.abs(a - b) < 0.15;
for (const [label, group] of [['', exercises], ['graveyard ', graveyard]]) {
  for (const [name, ex] of Object.entries(group)) {
    (ex.data || []).forEach(d => {
      if (!d.note || !d.sets || !d.sets.length) return;
      const prose = d.note.replace(/\[[^\]]*\]/g, ' ');
      [...prose.matchAll(/e1RM\s+~?(\d+\.\d)/g)].map(m => +m[1]).forEach(q => {
        if (d.sets.some(s => nearTo(brzycki(s.w, s.r), q))) return;
        if (d.sets.some(s => nearTo(epley(s.w, s.r), q))) {
          errors.push(`${label}${name} ${d.date}: note quotes e1RM ${q}, which is Epley for a set on this row - the dashboard uses Brzycki, w*36/(37-r)`);
        } else {
          warnings.push(`${label}${name} ${d.date}: note quotes e1RM ${q}, not derivable from this row's sets (fine when it cites another session or a target - check it)`);
        }
      });
    });
  }
}

// ---- Button wiring: every onclick must reach a real global function ----
// (ported from the legacy validator - this is the check that would have caught a broken PDF export)
const onclickFns = [...new Set([...src.matchAll(/onclick="([a-zA-Z_$][\w$]*)\s*\(/g)].map(m => m[1]))];
onclickFns.forEach(fn => {
  const topLevel = new RegExp('^function ' + fn + '\\b', 'm').test(script);
  const onWindow = new RegExp('window\\.' + fn + '\\s*=').test(script);
  if (!topLevel && !onWindow) errors.push(`button "${fn}" points at a function the page cannot reach`);
});

// TODAY must not be stale vs the newest data point (lifts or steps)
const today = (src.match(/const TODAY = "(\d{4}-\d{2}-\d{2})"/) || [])[1];
const newest = [
  ...Object.values(exercises).flatMap(e => e.data.map(d => d.date)),
  ...steps.map(r => r.d),
].sort().pop();
if (today && newest > today) errors.push(`TODAY (${today}) is older than the newest data point (${newest}) - bump it`);

warnings.forEach(w => console.log('warn: ' + w));
errors.forEach(e => console.error('ERROR: ' + e));
console.log(`\n${Object.keys(exercises).length} exercises, ${Object.keys(graveyard).length} graveyard, ${steps.length} step days, ${scans.length} scans, ${weighins.length} weigh-ins, ${tape.length} tape - ${errors.length} error(s), ${warnings.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
