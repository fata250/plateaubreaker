import { muscleOf, analyze } from "./analytics.js";

/* ---------- Helper utilities ---------- */
const MS_IN_DAY = 24 * 60 * 60 * 1000;

function isoWeek(date) {
  const d = new Date(date);
  d.setUTCHours(0, 0, 0, 0);
  // Thursday in current week decides the year
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / MS_IN_DAY + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function roundTo(value, inc) {
  return Math.round(value / inc) * inc;
}

/* ---------- Core functions ---------- */

/* 1. trainingInsights --------------------------------------------------- */
export function trainingInsights(workouts) {
  if (!Array.isArray(workouts) || workouts.length === 0) {
    return {
      consistency: {
        last4PerWeek: 0,
        prior4PerWeek: 0,
        streakWeeks: 0,
        daysSinceLast: null,
        weekly: [],
      },
      readiness: { avgRpe: null, rpeTrend: null, risk: null, note: "" },
      muscleSets: [],
      prs: [],
    };
  }

  // ---- Sort workouts by date descending ----
  const sorted = [...workouts].sort(
    (a, b) => new Date(b.start_time) - new Date(a.start_time)
  );

  const latestDate = new Date(sorted[0].start_time);
  const today = new Date();

  // ---- Consistency calculations ----
  const weekMap = new Map(); // label -> {workouts: number, tonnage: number}
  for (const w of sorted) {
    const d = new Date(w.start_time);
    const label = isoWeek(d);
    const tonnage = w.exercises.reduce((sum, ex) => {
      return (
        sum +
        ex.sets.filter(set=>set.type!=='warmup').reduce(
          (s, set) => s + (set.weight_kg || 0) * (set.reps || 0),
          0
        )
      );
    }, 0);
    const entry = weekMap.get(label) || { workouts: 0, tonnage: 0 };
    entry.workouts += 1;
    entry.tonnage += tonnage;
    weekMap.set(label, entry);
  }

  // Build last 8 weeks array ending with latest week
  const weekly = [];
  const latestLabel = isoWeek(latestDate);
  const [latestYear, latestWeek] = latestLabel.split("-W").map(Number);
  let curYear = latestYear;
  let curWeek = latestWeek;
  for (let i = 0; i < 8; i++) {
    const label = `${curYear}-W${String(curWeek).padStart(2, "0")}`;
    const data = weekMap.get(label) || { workouts: 0, tonnage: 0 };
    weekly.unshift({ label, workouts: data.workouts, tonnage: data.tonnage });
    // step back one week
    curWeek--;
    if (curWeek === 0) {
      curYear--;
      const d = new Date(Date.UTC(curYear, 11, 31));
      curWeek = Math.ceil(
        (d - new Date(Date.UTC(curYear, 0, 1))) / MS_IN_DAY / 7
      );
    }
  }

  const last4 = weekly.slice(-4);
  const prior4 = weekly.slice(-8, -4);
  const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
  const last4PerWeek = avg(last4.map((w) => w.workouts));
  const prior4PerWeek = avg(prior4.map((w) => w.workouts));

  // streakWeeks: consecutive weeks with at least one workout up to latest week
  let streakWeeks = 0;
  for (let i = weekly.length - 1; i >= 0; i--) {
    if (weekly[i].workouts > 0) streakWeeks++;
    else break;
  }

  const daysSinceLast = Math.round(
    (today - new Date(sorted[0].start_time)) / MS_IN_DAY
  );

  // ---- Readiness calculations ----
  const cutoff28 = new Date(latestDate - 28 * MS_IN_DAY);
  const recentSets = [];
  for (const w of workouts) {
    const wDate = new Date(w.start_time);
    if (wDate >= cutoff28) {
      for (const ex of w.exercises) {
        for (const s of ex.sets) {
          if (typeof s.rpe === "number") recentSets.push({ rpe: s.rpe, date: wDate });
        }
      }
    }
  }
  const avgRpe =
    recentSets.length ? recentSets.reduce((a, b) => a + b.rpe, 0) / recentSets.length : null;

  // rpeTrend: compare avg of last 7 days vs previous 7 days
  const now = latestDate;
  const last7 = recentSets.filter(
    (s) => now - s.date <= 7 * MS_IN_DAY
  );
  const prev7 = recentSets.filter(
    (s) => now - s.date > 7 * MS_IN_DAY && now - s.date <= 14 * MS_IN_DAY
  );
  const avgLast7 = last7.length ? last7.reduce((a, b) => a + b.rpe, 0) / last7.length : null;
  const avgPrev7 = prev7.length ? prev7.reduce((a, b) => a + b.rpe, 0) / prev7.length : null;
  const rpeTrend =
    avgLast7 !== null && avgPrev7 !== null
      ? avgLast7 > avgPrev7
        ? "up"
        : avgLast7 < avgPrev7
        ? "down"
        : "stable"
      : null;

  const risk =
    avgRpe === null
      ? null
      : avgRpe > 8
      ? "high"
      : avgRpe > 6
      ? "moderate"
      : "low";

  const note = avgRpe === null ? "" : `Average RPE ${avgRpe.toFixed(1)} (${risk})`;

  // ---- MuscleSets ----
  const muscleSetCounts = new Map(); // muscle -> total working sets in last 28 days
  for (const w of workouts) {
    const wDate = new Date(w.start_time);
    if (wDate < cutoff28) continue;
    for (const ex of w.exercises) {
      const muscle = muscleOf(ex) || ex.muscle || "unknown";
      const count = ex.sets.filter(set=>set.type!=="warmup").length;
      muscleSetCounts.set(muscle, (muscleSetCounts.get(muscle) || 0) + count);
    }
  }
  const muscleSets = [];
  for (const [muscle, totalSets] of muscleSetCounts.entries()) {
    const setsPerWeek = totalSets / 4; // 4 weeks in 28 days
    let status = "Optimal";
    if (setsPerWeek < 6) status = "Low";
    else if (setsPerWeek > 20) status = "High";
    muscleSets.push({ muscle, setsPerWeek: Number(setsPerWeek.toFixed(2)), status });
  }

  // ---- PRs ----
  const lifts = analyze(workouts).lifts || [];
  const rawPrs = new Map();
  for (const w of workouts) for (const ex of w.exercises || []) {
    const cur = rawPrs.get(ex.title) || { title: ex.title, heaviestWeight: 0, heaviestReps: 0, heaviestDate: null };
    for (const set of ex.sets || []) {
      if (set.type === "warmup") continue;
      if ((set.weight_kg || 0) > cur.heaviestWeight) Object.assign(cur, { heaviestWeight: set.weight_kg, heaviestReps: set.reps || 0, heaviestDate: w.start_time });
    }
    rawPrs.set(ex.title, cur);
  }
  const prs = lifts.map((l) => {
      const bestSession = [...(l.sessions || [])].sort((a,b)=>(b.vol||0)-(a.vol||0))[0];
      return { title: l.title, bestE1rm: l.best || null,
        ...(rawPrs.get(l.title) || { heaviestWeight: null, heaviestReps: 0, heaviestDate: null }),
        bestVolume: bestSession?.vol ?? null, bestVolumeDate: bestSession?.date ?? null };
    }).filter((p) => p.bestE1rm).sort((a,b)=>b.bestE1rm-a.bestE1rm).slice(0,5);

  return {
    consistency: {
      last4PerWeek,
      prior4PerWeek,
      streakWeeks,
      daysSinceLast,
      weekly,
    },
    readiness: { avgRpe, rpeTrend, risk, note },
    muscleSets: muscleSets.sort((a,b)=>b.setsPerWeek-a.setsPerWeek),
    prs,
  };
}

export function adjustPrescription(lift, settings) {
  const inc = settings.increment ?? 2.5;
  const topW = lift.sessions?.at(-1)?.topWeight || lift.rx.load;
  let { action, load, sets, reps } = lift.rx;
  const notes = [];
  if (action === 'Push') load = topW + inc; // load step actually drives the push
  switch (settings.goal) {
    case 'strength': reps = Math.max(3, reps - 2); notes.push('Adjusted for strength.'); break;
    case 'hypertrophy': reps += 2; sets += 1; load *= 0.925; notes.push('Adjusted for hypertrophy.'); break;
  }
  switch (settings.readiness) {
    case 'tired': load *= 0.925; sets = Math.max(2, sets - 1); notes.push('Load reduced for tired readiness.'); break;
    case 'fresh': if (action === 'Push') notes.push('Fresh — full load step applied.'); break;
  }
  if (settings.deload) {
    load = topW * 0.75; sets = 3; reps = 8; action = 'Deload';
    notes.length = 0; notes.push('Deload week: 75% of last top load, no pushing.');
  }
  load = Math.round(load / inc) * inc;
  load = Number(load.toFixed(2));
  const delta = Number((load - topW).toFixed(2));
  const deltaText = delta > 0 ? `Add +${delta}kg → ${load}kg` : delta < 0 ? `${load}kg (${delta}kg vs last top ${topW}kg)` : `Hold ${load}kg`;
  let detail;
  if (action === 'Push') detail = `${deltaText} × ${reps}. Projected e1RM in 8 sessions: ${(lift.forecast||lift.last).toFixed(1)}kg.`;
  else if (action === 'Deload') detail = `${deltaText} × ${reps} — technique volume, leave 4 reps in reserve.`;
  else if (action === 'Recover') detail = `Trend is down (${lift.slope.toFixed(2)}kg/session) — rebuild at ${deltaText} × ${reps}, leave 2 reps in reserve.`;
  else if (action === 'Break plateau') detail = `Pause reps 2s at ${deltaText} × ${reps}, then 2 back-off sets.`;
  else detail = `${deltaText}, add 1 rep to top set before adding weight.`;
  if (notes.length) detail += ' ' + notes.join(' ');
  return { action, load, sets, reps, detail, delta, topWeight: topW };
}

export function diagnosisCsv(analysis, settings) {
  const header = [
    'lift',
    'muscle',
    'sessions',
    'last_e1rm',
    'slope',
    'plateau',
    'gain_pct',
    'forecast',
    'action',
    'load',
    'sets',
    'reps',
  ].join(',');

  const esc = (v) => {
    if (v == null) return '';
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const fmt = (n) => (typeof n === 'number' ? Number(n.toFixed(2)) : n);

  const rows = analysis.lifts.map((l) => {
    const {
      title,
      muscle,
      sessions,
      last,
      slope,
      plateau,
      gain,
      forecast,
      rx: baseRx,
    } = l;
    const { action, load, sets, reps } = settings ? adjustPrescription(l, settings) : baseRx;
    return [
      esc(title),
      esc(muscle),
      esc(Array.isArray(sessions) ? sessions.length : sessions),
      esc(fmt(last)),
      esc(fmt(slope)),
      esc(fmt(plateau)),
      esc(fmt(gain)),
      esc(fmt(forecast)),
      esc(action),
      esc(fmt(load)),
      esc(sets),
      esc(reps),
    ].join(',');
  });

  return [header, ...rows].join('\n');
}

export function platePlan(load, bar = 20) {
  const plateSizes = [25, 20, 15, 10, 5, 2.5, 1.25];
  if (load <= bar) {
    return { bar, perSide: 0, plates: [], achievable: bar };
  }
  const needed = load - bar;
  let remaining = needed / 2; // per side
  const plates = [];

  for (const size of plateSizes) {
    const cnt = Math.floor(remaining / size);
    if (cnt > 0) {
      plates.push({ plate: size, count: cnt });
      remaining = +(remaining - cnt * size).toFixed(5);
    }
  }

  const usedPerSide = needed / 2 - remaining;
  const achievable = bar + 2 * usedPerSide;

  return {
    bar,
    perSide: usedPerSide,
    plates,
    achievable,
  };
}
