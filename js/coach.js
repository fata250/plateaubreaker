const PLATEAU_DIAGNOSES = {
  FATIGUE_MASKING_FITNESS: 'Fatigue masking fitness',
  NOT_ENOUGH_VOLUME: 'Not enough weekly volume',
  LOAD_JUMPS_TOO_BIG: 'Load jumps too big / intensity ceiling',
  INCONSISTENT_STIMULUS: 'Inconsistent stimulus',
  ADAPTATION: 'Adaptation — same stimulus too long'
};

function classifyMuscle(lift) {
  const t = lift.title?.toLowerCase() || '';
  if (/romanian|squat|leg press|lunge|calf/.test(t)) return 'legs';
  if (/deadlift|row|pulldown|pull.?up|curl/.test(t)) return 'pull';
  if (/bench|overhead|lateral|triceps|pushdown|dip|fly/.test(t)) return 'push';
  const m = lift.muscle?.toLowerCase() || '';
  if (/chest|tricep|shoulder|upper|front|press|delt|pec|incline|decline|cable|fly|crossover|pump|pushup|overhead/i.test(m)) {
    return 'push';
  }
  if (/back|bicep|lat|trap|rhomboid|rear|deadlift|row|pull|horizontal|pullup|dip|shrug|facepull|curl|reverse/i.test(m)) {
    return 'pull';
  }
  return 'legs';
}

function warmupRamp(loadKg, title='') {
  const machine=/leg press|cable|machine|dumbbell|pulldown|pushdown|curl/i.test(title);
  if (loadKg <= 20) return [{ weight: loadKg, reps: 10, label: machine?'easy':'bar' }];
  if (!loadKg || loadKg < 20) loadKg = 20;
  
  const steps = [
    { pct: 40, reps: 8 },
    { pct: 60, reps: 5 },
    { pct: 75, reps: 3 },
    { pct: 87, reps: 1 }
  ];
  
  const warmup = machine ? [] : [{ weight: 20, reps: 10, label: 'bar' }];
  
  for (const step of steps) {
    const weight = Math.round((loadKg * step.pct / 100) / 2.5) * 2.5;
    if (weight >= loadKg) break;
    if (warmup.length && weight <= warmup[warmup.length - 1].weight) continue;
    warmup.push({ weight, reps: step.reps, label: `${step.pct}%` });
  }
  
  return warmup;
}

function attemptLadder(lift) {
  const last = lift.last || 0;
  if (last <= 0) return { opener: 0, second: 0, third: 0, stretch: 0 };
  
  const calc = (pct) => Math.round((last * pct / 100) / 2.5) * 2.5;
  const opener = calc(92);
  const second = calc(97);
  const third = lift.plateau ? calc(100) : calc(101);
  const stretch = lift.plateau ? third : calc(104);
  
  return { opener, second, third, stretch };
}

function plateauAutopsy(r, insights, prescriptionFor=null) {
  const plateaus = r.plateaus || [];
  const lifts = r.lifts || [];
  
  if (plateaus.length === 0 && lifts.length === 0) return [];
  
  const candidates = plateaus.length > 0 ? plateaus : [...lifts]
    .sort((a, b) => (a.gain || 0) - (b.gain || 0))
    .slice(0, 3);
  
  return candidates.map(lift => {
    const muscle = lift.muscle?.toLowerCase() || '';
    const muscleSet = (insights?.muscleSets || []).find(m => (m.muscle||'').toLowerCase() === muscle) || { setsPerWeek: 0 };
    const sessions = lift.sessions || [];
    const lastSession = sessions[sessions.length - 1] || {};
    const prevSession = sessions[sessions.length - 2] || {};
    const rpeTrend = insights?.readiness?.rpeTrend;
    const readinessRisk = insights?.readiness?.risk || 0;
    
    let cause, evidence, fix, timeline;
    
    const isFatigue = readinessRisk === 'high' && (lift.rpeTrend || 0) > 0.05;
    const isLowVolume = (muscleSet.setsPerWeek || 0) < 6;
    const isHighLoadNoGrowth = Math.abs(lift.slope || 0) < 0.35 && (lift.last || 0) > 80;
    const gapDays = prevSession.date && lastSession.date ? (new Date(lastSession.date)-new Date(prevSession.date))/864e5 : 0;
    const isFreqDropped = gapDays > 10;
    const isPlateaued = lift.plateau;
    
    if (isFatigue) {
      cause = PLATEAU_DIAGNOSES.FATIGUE_MASKING_FITNESS;
      evidence = `RPE trend ${rpeTrend}, readiness risk ${readinessRisk}/10, last session RPE ${lastSession.rpe || 'N/A'}, set volume ${lastSession.vol || 0}`;
      fix = 'Reduce training volume 30% for 1 week, focus on RPE 7-8 singles, deload after session in ' + (lastSession.date || 'now');
      timeline = 'Expected movement in 1 week after deload';
    } else if (isLowVolume) {
      cause = PLATEAU_DIAGNOSES.NOT_ENOUGH_VOLUME;
      evidence = `Only ${muscleSet.setsPerWeek.toFixed(1)} working sets/week for ${lift.muscle} (optimal 6-20), e1RM ${lift.last.toFixed(1)}kg, trend ${lift.slope>=0?'+':''}${lift.slope.toFixed(2)}kg/session`;
      fix = `Increase volume to ${(muscleSet.setsPerWeek + 3).toFixed(0)} sets/week for 3 weeks, target 4-6 sets of 3-5 reps at ${Math.round((lift.last * 0.8) / 2.5) * 2.5}kg`;
      timeline = 'Expected movement in 3 weeks';
    } else if (isHighLoadNoGrowth) {
      cause = PLATEAU_DIAGNOSES.LOAD_JUMPS_TOO_BIG;
      evidence = `e1RM trend ${lift.slope>=0?'+':''}${lift.slope.toFixed(2)}kg/session over last 6, e1RM ${lift.last.toFixed(1)}kg, top set ${lastSession.topWeight||'?'}kg × ${lastSession.topReps||'?'}, ${sessions.length} sessions logged`;
      fix = `Add 1-2 sets of 3-5 reps at ${Math.round((lift.last * 0.85) / 2.5) * 2.5}kg per session, reduce load jumps to 5kg`;
      timeline = 'Expected movement in 2 weeks';
    } else if (isFreqDropped) {
      cause = PLATEAU_DIAGNOSES.INCONSISTENT_STIMULUS;
      const daysDiff = Math.round((new Date(lastSession.date) - new Date(prevSession.date)) / (1000 * 60 * 60 * 24));
      evidence = `Last gap between sessions was ${daysDiff} days; only ${sessions.length} sessions logged for this lift while streak is ${insights?.consistency?.streakWeeks || 0} weeks — stimulus too sporadic to adapt to`;
      fix = `Return to original frequency immediately, add 1 extra session of ${lift.title} at ${Math.round((lift.last * 0.7) / 2.5) * 2.5}kg for 2 weeks`;
      timeline = 'Expected movement in 1 week';
    } else {
      cause = PLATEAU_DIAGNOSES.ADAPTATION;
      evidence = `Trend ${lift.slope>=0?'+':''}${lift.slope.toFixed(2)}kg/session, last 3 e1RMs ${sessions.slice(-3).map(s => (s.e1rm||0).toFixed(0)+'kg').join(' → ')}, total gain ${(lift.gain||0).toFixed(1)}%`;
      fix = `Increase intensity by 5% for 1 week, then return to current load, add 1-2 sets of 3-5 reps at 80%`;
      timeline = 'Expected movement in 1 week';
    }
    
    if (prescriptionFor) {
      const rx = prescriptionFor(lift);
      const advice = /fatigue/i.test(cause) ? 'Cut volume this week and keep every set crisp.'
        : /volume/i.test(cause) ? 'Add weekly sets for this muscle over the next 3 weeks.'
        : /load jumps/i.test(cause) ? 'Use smaller load jumps and pause reps until e1RM moves.'
        : /inconsistent/i.test(cause) ? 'Restore a steady weekly frequency for this lift.'
        : 'Change the stimulus: pause reps and back-off sets until e1RM moves.';
      fix = `Next session: ${rx.action} ${rx.load}kg × ${rx.reps} × ${rx.sets} sets. ${advice}`;
    }
    return { title: lift.title, cause, evidence, fix, timeline };
  });
}

function coachBriefing(r, insights) {
  const score = r.score || 0;
  const plateaus = r.plateaus?.length || 0;
  const lifts = r.lifts || [];
  const muscleSets = insights?.muscleSets || {};
  const consistency = insights?.consistency || {};
  const readiness = insights?.readiness || {};
  const pushPull = r.pushPull || { push: 0, pull: 0, legs: 0 };
  const prs = insights?.prs || [];
  
  const daysSince = consistency.daysSinceLast || 0;
  const priorFreq = consistency.prior4PerWeek || 0;
  const lastFreq = consistency.last4PerWeek || 0;
  const freqChange = priorFreq > 0 ? ((lastFreq - priorFreq) / priorFreq * 100).toFixed(0) : 0;
  const streak = consistency.streakWeeks || 0;
  const avgRpe = readiness.avgRpe || 0;
  const risk = readiness.risk || 0;
  const topLift = [...lifts].sort((a, b) => (b.gain || 0) - (a.gain || 0))[0];
  const topGain = topLift?.gain || 0;
  const tonnage = r.tonnage || 0;
  
  let headline;
  if (score > 80) {
    headline = 'Strong week — pushing toward new PR territory';
  } else if (score > 60) {
    headline = 'Good progress — keep the momentum rolling';
  } else if (score > 40) {
    headline = 'Plateau bump ahead — adjust volume for breakthrough';
  } else if (score > 20) {
    headline = 'Recovery required — cut back and reset for growth';
  } else {
    headline = 'Major setback detected — prioritize consistency over intensity';
  }
  
  const bullets = [
    `Coach score ${score}/100 — ${plateaus} lift${plateaus===1?'':'s'} plateaued; best mover ${topLift?.title || 'N/A'} ${topGain>=0?'+':''}${topGain.toFixed(1)}% e1RM`,
    `Training ${lastFreq.toFixed(1)} sessions/week (${freqChange > 0 ? '+' : ''}${freqChange}% vs prior 4 weeks at ${priorFreq.toFixed(1)}/week) — ${streak}-week streak, last session ${daysSince} day${daysSince===1?'':'s'} ago`,
    `Avg RPE ${avgRpe.toFixed(1)}/10, fatigue risk ${risk} — ${risk==='high' ? 'deload before you dig a hole' : 'room to push'}; ${(tonnage/1000).toFixed(1)}t moved across ${r.workouts||0} workouts, push:pull ${(r.pushPull||0).toFixed(2)}:1`,
    `Push ${pushPull.push} sets, Pull ${pushPull.pull} sets, Legs ${pushPull.legs} sets — ${prs.length} PRs logged`
  ];
  
  return { headline, bullets: bullets.slice(0, 3) };
}

function sessionSplit(r) {
  const lifts = r.lifts || [];
  const sorted = [...lifts].sort((a, b) => (b.volume || 0) - (a.volume || 0));
  
  const pushLifts = [];
  const pullLifts = [];
  const legLifts = [];
  
  for (const lift of sorted) {
    const type = classifyMuscle(lift);
    if (type === 'push') pushLifts.push(lift);
    else if (type === 'pull') pullLifts.push(lift);
    else legLifts.push(lift);
  }
  
  const day1 = {
    day: 'Day 1',
    focus: pushLifts.length > 0 ? 'Push / Chest / Shoulders' : 'Full Body',
    lifts: pushLifts.map(l => l.title)
  };
  
  const day2 = {
    day: 'Day 2',
    focus: pullLifts.length > 0 ? 'Pull / Back / Arms' : 'Full Body',
    lifts: pullLifts.map(l => l.title)
  };
  
  const day3 = {
    day: 'Day 3',
    focus: legLifts.length > 0 ? 'Legs + Core' : 'Active Recovery',
    lifts: [...legLifts.map(l => l.title), 'Core finisher — 3 × 12 cable crunch / dead bug']
  };
  
  return [day1, day2, day3];
}
export { plateauAutopsy, warmupRamp, attemptLadder, coachBriefing, sessionSplit };
