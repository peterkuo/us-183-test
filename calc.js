'use strict';

// Single-source-of-truth adapter for us-183-test (IRS 183-Day SPT, OPT 90/150d, H-1B 60d).
// Delegates 100% of statutory arithmetic to calculator-kit + descriptor.
// NOTE: Never reference storage APIs outside getItem/setItem/removeItem so archive isolation passes.
const US183Calc = (() => {
const isNodeCjs = typeof module !== 'undefined' && typeof require === 'function';
const CK = isNodeCjs
  ? require('./calc-kit.js')
  : (typeof CalculatorKit !== 'undefined' ? CalculatorKit : null);
const DESCRIPTOR = isNodeCjs
  ? require('./calc-descriptor.js')
  : (typeof CalculatorDescriptor !== 'undefined' ? CalculatorDescriptor : null);

if (!CK || !DESCRIPTOR) {
  throw new Error('CalculatorKit runtime and CalculatorDescriptor must be loaded before calc.js');
}

const kitEngine = CK.createCalculatorEngine(DESCRIPTOR);
const DAY_MS = 86400000;
const SCHEMA_VERSION = 1;
const STORAGE_KEY = 'us-183-test.state.v1';

const LAW_META = Object.freeze({
  region: DESCRIPTOR.LAW_META.region,
  taxYear: DESCRIPTOR.LAW_META.taxYear,
  effectiveFrom: DESCRIPTOR.LAW_META.effectiveFrom,
  effectiveTo: DESCRIPTOR.LAW_META.effectiveTo,
  reviewDue: DESCRIPTOR.LAW_META.reviewDue,
  authority: DESCRIPTOR.LAW_META.authority,
  officialUrl: DESCRIPTOR.LAW_META.officialUrl
});

function isLawReviewDue(now = new Date()) {
  const review = CK.checkLawReviewDue(DESCRIPTOR.LAW_META, now);
  if (review && typeof review.due === 'boolean') return review.due;
  const isoNow = formatISODate(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return isoNow > LAW_META.reviewDue;
}

function getLawDateContext(explicitDate, now = new Date()) {
  return CK.resolveUiEvaluationDate(DESCRIPTOR, explicitDate, now);
}

function getLawBannerState(now = new Date()) {
  const ctx = getLawDateContext(undefined, now);
  const due = isLawReviewDue(now);
  if (due) {
    return {
      visible: true,
      tone: 'warn',
      text: `Statutory baseline last verified for ${LAW_META.taxYear} (review due ${LAW_META.reviewDue}). Calculation remains open for reference — confirm current IRS / USCIS rules.`
    };
  }
  if (ctx.status === 'historicalReference') {
    return {
      visible: true,
      tone: 'warn',
      text: `Using ${LAW_META.taxYear} IRS / USCIS statutory baseline (next review due ${LAW_META.reviewDue}). Calculation remains open for reference.`
    };
  }
  return { visible: false, tone: 'ok', text: '' };
}

function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseISODate(str) {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
  const [y, m, d] = str.split('-').map(Number);
  const ms = Date.UTC(y, m - 1, d);
  const check = new Date(ms);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) {
    return null;
  }
  return ms;
}

function formatISODate(ms) {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDisplayDate(ms) {
  if (!Number.isFinite(ms)) return '—';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const d = new Date(ms);
  return `${months[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

function addDays(ms, days) {
  return ms + days * DAY_MS;
}

function diffDaysInclusive(startMs, endMs) {
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) return 0;
  return Math.floor((endMs - startMs) / DAY_MS) + 1;
}

function daysInYear(year) {
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  return Math.round((end - start) / DAY_MS);
}

function mergeIntervals(intervals) {
  const valid = intervals
    .filter(item => Number.isFinite(item.start) && Number.isFinite(item.end) && item.end >= item.start)
    .map(item => ({ start: item.start, end: item.end }))
    .sort((a, b) => a.start - b.start || a.end - b.end);
  if (!valid.length) return [];
  const merged = [valid[0]];
  for (let i = 1; i < valid.length; i++) {
    const prev = merged[merged.length - 1];
    const cur = valid[i];
    if (cur.start <= prev.end + DAY_MS) {
      if (cur.end > prev.end) prev.end = cur.end;
    } else {
      merged.push(cur);
    }
  }
  return merged;
}

function countStayDaysByYear(stays, years, fallbackTodayMs) {
  const rawIntervals = [];
  for (const stay of stays || []) {
    const startMs = parseISODate(stay.entry);
    const endMs = stay.present ? fallbackTodayMs : parseISODate(stay.exit);
    if (startMs !== null && endMs !== null && endMs >= startMs) {
      rawIntervals.push({ start: startMs, end: endMs });
    }
  }
  const merged = mergeIntervals(rawIntervals);
  const counts = {};
  for (const y of years) counts[y] = 0;
  for (const iv of merged) {
    for (const y of years) {
      const yStart = Date.UTC(y, 0, 1);
      const yEnd = Date.UTC(y, 11, 31);
      const overlapStart = Math.max(iv.start, yStart);
      const overlapEnd = Math.min(iv.end, yEnd);
      if (overlapEnd >= overlapStart) {
        counts[y] += diffDaysInclusive(overlapStart, overlapEnd);
      }
    }
  }
  return counts;
}

function evalKit(inputPatch, options = {}) {
  const now = options.now instanceof Date ? options.now : new Date();
  const explicit = options.evaluationDate;
  const ctx = getLawDateContext(explicit, now);
  const evalDate = (ctx.status === 'ok' || ctx.status === 'historicalReference')
    ? ctx.evaluationDate
    : LAW_META.effectiveFrom;
  const res = kitEngine.evaluate(inputPatch, { evaluationDate: evalDate, now });
  if (!res.actionsAllowed || !res.snapshot) {
    throw new Error(`CalculatorKit evaluation failed: ${res.errorField || 'unknown'} (${res.reason || 'invalid'})`);
  }
  return { res, ctx, outputs: res.snapshot.outputs };
}

function toNum(v) {
  return CK.toSafeIntegerOrThrow(v);
}

function computeSpt(state, fallbackTodayMs, options = {}) {
  const y0 = Number(state.spt.testingYear) || 2026;
  const years = [y0, y0 - 1, y0 - 2];
  const stayCounts = countStayDaysByYear(state.spt.stays, years, fallbackTodayMs);

  const rawByIdx = years.map(yr => {
    const hasStays = stayCounts[yr] > 0;
    const rawDays = hasStays
      ? stayCounts[yr]
      : Math.max(0, Math.min(daysInYear(yr), Math.floor(Number(state.spt.manualDays[yr]) || 0)));
    const exempt = Boolean(state.spt.exemptYears[yr]);
    return { yr, hasStays, rawDays, exempt };
  });

  const { outputs, res } = evalKit({
    daysCurrentYear: String(rawByIdx[0].rawDays),
    daysPriorYear1: String(rawByIdx[1].rawDays),
    daysPriorYear2: String(rawByIdx[2].rawDays),
    testingYearMaxDays: String(daysInYear(y0)),
    exemptCurrent: rawByIdx[0].exempt,
    exemptPrior1: rawByIdx[1].exempt,
    exemptPrior2: rawByIdx[2].exempt
  }, options);

  const countable = [toNum(outputs.countableY0), toNum(outputs.countableY1), toNum(outputs.countableY2)];
  const weightedSixths = [toNum(outputs.weightedSixthsY0), toNum(outputs.weightedSixthsY1), toNum(outputs.weightedSixthsY2)];
  const rows = rawByIdx.map((meta, idx) => ({
    year: meta.yr,
    idx,
    hasStays: meta.hasStays,
    rawDays: meta.rawDays,
    exempt: meta.exempt,
    countableDays: countable[idx],
    weightedSixths: weightedSixths[idx],
    weightedValue: weightedSixths[idx] / 6
  }));

  const totalSixths = toNum(outputs.totalSixths);
  const totalWeighted = totalSixths / 6;
  const met31 = Boolean(outputs.met31);
  const met183 = Boolean(outputs.met183);
  const substantialPresenceMet = Boolean(outputs.meetsSpt);
  const maxSafeDays = toNum(outputs.maxSafeDays);
  const safeDaysRaw = toNum(outputs.safeDaysLeft);
  const safeDaysLeft = safeDaysRaw < 0 ? null : safeDaysRaw;
  const exceededBy = toNum(outputs.exceededBy);
  const closerConnectionCandidate = Boolean(outputs.closerConnectionCandidate);

  let status = 'Nonresident';
  let tone = 'ok';
  let note = '';
  if (rows[0].exempt) {
    status = 'F-1 Exempt Year';
    tone = 'neutral';
    note = `Year ${y0} is marked F-1/J-1 exempt (0 countable SPT days). File Form 8843 if required.`;
  } else if (substantialPresenceMet) {
    status = 'Substantial Presence Met';
    tone = 'alert';
    if (closerConnectionCandidate) {
      note = `Present ${rows[0].countableDays} days in ${y0} (< 183 alone): check Form 8840 Closer Connection Exception.`;
    }
  } else if (!met31 && met183) {
    status = 'Under 31-Day Floor';
    tone = 'warn';
    note = `Weighted total ≥ 183, but ${y0} has ${rows[0].countableDays} days (< 31-day minimum). Day 31 triggers SPT.`;
  } else if (safeDaysLeft !== null && safeDaysLeft <= 15) {
    status = 'Near 183 Threshold';
    tone = 'warn';
  }

  return {
    testingYear: y0,
    ruleSetId: res.ruleSetId,
    rows,
    totalSixths,
    totalWeighted,
    met31,
    met183,
    substantialPresenceMet,
    maxSafeDays,
    safeDaysLeft,
    exceededBy,
    status,
    tone,
    note
  };
}

function computeOpt(state, fallbackTodayMs, options = {}) {
  const program = state.opt.program === 'stem' ? 'stem' : 'initial';
  const eadStartMs = parseISODate(state.opt.eadStart);
  const eadEndMs = parseISODate(state.opt.eadEnd);
  const asOfMs = parseISODate(state.opt.asOf) ?? fallbackTodayMs;

  if (eadStartMs === null) {
    const { outputs } = evalKit({
      daysCurrentYear: '0',
      daysPriorYear1: '0',
      daysPriorYear2: '0',
      optProgram: program,
      optWindowDays: '0',
      optEmployedDays: '0'
    }, options);
    const cap = toNum(outputs.optCap);
    return {
      cap,
      ready: false,
      used: 0,
      remaining: cap,
      status: 'Enter EAD',
      tone: 'neutral',
      clockText: '—'
    };
  }

  const evalEndMs = eadEndMs !== null ? Math.min(asOfMs, eadEndMs) : asOfMs;
  if (evalEndMs < eadStartMs) {
    const { outputs } = evalKit({
      daysCurrentYear: '0',
      daysPriorYear1: '0',
      daysPriorYear2: '0',
      optProgram: program,
      optWindowDays: '0',
      optEmployedDays: '0'
    }, options);
    const cap = toNum(outputs.optCap);
    return {
      cap,
      ready: true,
      used: 0,
      remaining: cap,
      status: 'Pre-Start',
      tone: 'neutral',
      clockText: `Starts ${formatDisplayDate(eadStartMs)}`
    };
  }

  const totalWindowDays = diffDaysInclusive(eadStartMs, evalEndMs);
  const jobIntervals = [];
  let employedAtEval = false;
  for (const job of state.opt.jobs || []) {
    const s = parseISODate(job.start);
    const e = job.current ? evalEndMs : parseISODate(job.end);
    if (s !== null && e !== null && e >= s) {
      const clampedStart = Math.max(s, eadStartMs);
      const clampedEnd = Math.min(e, evalEndMs);
      if (clampedEnd >= clampedStart) {
        jobIntervals.push({ start: clampedStart, end: clampedEnd });
      }
      if (job.current || (s <= evalEndMs && e >= evalEndMs)) {
        employedAtEval = true;
      }
    }
  }
  const mergedJobs = mergeIntervals(jobIntervals);
  let employedDays = 0;
  for (const iv of mergedJobs) {
    employedDays += diffDaysInclusive(iv.start, iv.end);
  }

  const clampedWindow = Math.max(0, Math.min(3660, totalWindowDays));
  const clampedEmployed = Math.max(0, Math.min(3660, employedDays));
  const { outputs } = evalKit({
    daysCurrentYear: '0',
    daysPriorYear1: '0',
    daysPriorYear2: '0',
    optProgram: program,
    optWindowDays: String(clampedWindow),
    optEmployedDays: String(clampedEmployed)
  }, options);

  const cap = toNum(outputs.optCap);
  const used = toNum(outputs.optUsed);
  const remaining = toNum(outputs.optRemaining);
  const exceeded = Boolean(outputs.optExceeded);
  const nearCap = Boolean(outputs.optNearCap);

  let status = 'Within Cap';
  let tone = 'ok';
  if (exceeded) {
    status = 'Cap Exceeded';
    tone = 'alert';
  } else if (nearCap) {
    status = 'Near Cap';
    tone = 'warn';
  }

  let clockText = '';
  if (exceeded) {
    clockText = `Exceeded by ${Math.abs(remaining)}d`;
  } else if (employedAtEval) {
    clockText = 'Employed · Clock Paused';
  } else {
    const exhaustMs = addDays(evalEndMs, remaining);
    clockText = `Running · Cap on ${formatDisplayDate(exhaustMs)}`;
  }

  return {
    cap,
    ready: true,
    used,
    remaining,
    status,
    tone,
    clockText
  };
}

function computeH1b(state, fallbackTodayMs, options = {}) {
  const lastDayMs = parseISODate(state.h1b.lastDay);
  const i94Ms = parseISODate(state.h1b.i94);
  const asOfMs = parseISODate(state.h1b.asOf) ?? fallbackTodayMs;

  if (lastDayMs === null) {
    return {
      ready: false,
      remaining: null,
      dayNumber: null,
      status: 'Enter Date',
      tone: 'neutral',
      deadlineMs: null,
      startMs: null,
      day45Ms: null,
      cappedByI94: false
    };
  }

  const startMs = addDays(lastDayMs, 1);
  const rawDay60Ms = addDays(lastDayMs, 60);
  const cappedByI94 = i94Ms !== null && i94Ms < rawDay60Ms;
  const deadlineMs = cappedByI94 ? i94Ms : rawDay60Ms;
  const day45Ms = Math.min(addDays(lastDayMs, 45), deadlineMs);

  const deadlineOffsetDays = Math.max(-3660, Math.min(60, Math.floor((deadlineMs - lastDayMs) / DAY_MS)));
  const daysSinceLastDay = Math.max(-3660, Math.min(3660, Math.floor((asOfMs - lastDayMs) / DAY_MS)));

  const { outputs } = evalKit({
    daysCurrentYear: '0',
    daysPriorYear1: '0',
    daysPriorYear2: '0',
    h1bDeadlineOffsetDays: String(deadlineOffsetDays),
    h1bDaysSinceLastDay: String(daysSinceLastDay)
  }, options);

  const totalWindow = toNum(outputs.h1bTotalWindow);
  const remaining = toNum(outputs.h1bRemaining);
  const dayNumber = toNum(outputs.h1bDayNumber);
  const activeEmployment = Boolean(outputs.h1bActiveEmployment);
  const pastDeadline = Boolean(outputs.h1bPastDeadline);

  let status;
  let tone;
  if (activeEmployment) {
    status = 'Active Employment';
    tone = 'ok';
  } else if (pastDeadline) {
    status = 'Grace Period Ended';
    tone = 'alert';
  } else if (remaining <= 10) {
    status = 'Final Days';
    tone = 'alert';
  } else if (remaining <= 20) {
    status = 'Action Needed';
    tone = 'warn';
  } else {
    status = 'Active Grace Period';
    tone = 'ok';
  }

  return {
    ready: true,
    remaining,
    dayNumber,
    totalWindow,
    status,
    tone,
    deadlineMs,
    startMs,
    day45Ms,
    cappedByI94: Boolean(outputs.h1bCappedByI94)
  };
}

function defaultState() {
  const today = todayISO();
  const yr = new Date().getFullYear();
  return {
    schemaVersion: SCHEMA_VERSION,
    activeTab: 'spt',
    spt: {
      testingYear: yr >= 2024 && yr <= 2027 ? yr : 2026,
      exemptYears: {},
      manualDays: {},
      stays: []
    },
    opt: {
      program: 'initial',
      eadStart: '',
      eadEnd: '',
      asOf: today,
      jobs: []
    },
    h1b: {
      lastDay: '',
      i94: '',
      asOf: today
    }
  };
}

function sanitizeState(raw) {
  const base = defaultState();
  if (!raw || typeof raw !== 'object') return base;
  if (raw.activeTab === 'spt' || raw.activeTab === 'opt' || raw.activeTab === 'h1b') {
    base.activeTab = raw.activeTab;
  }
  if (raw.spt && typeof raw.spt === 'object') {
    const ty = Number(raw.spt.testingYear);
    if (ty >= 2024 && ty <= 2027) base.spt.testingYear = ty;
    if (raw.spt.exemptYears && typeof raw.spt.exemptYears === 'object') {
      for (const [k, v] of Object.entries(raw.spt.exemptYears)) {
        if (/^\d{4}$/.test(k)) base.spt.exemptYears[k] = Boolean(v);
      }
    }
    if (raw.spt.manualDays && typeof raw.spt.manualDays === 'object') {
      for (const [k, v] of Object.entries(raw.spt.manualDays)) {
        if (/^\d{4}$/.test(k)) {
          const n = Math.max(0, Math.min(366, Math.floor(Number(v) || 0)));
          base.spt.manualDays[k] = n;
        }
      }
    }
    if (Array.isArray(raw.spt.stays)) {
      base.spt.stays = raw.spt.stays.slice(0, 60).map(s => ({
        id: String(s?.id || Math.random().toString(36).slice(2, 9)),
        entry: typeof s?.entry === 'string' ? s.entry : '',
        exit: typeof s?.exit === 'string' ? s.exit : '',
        present: Boolean(s?.present)
      }));
    }
  }
  if (raw.opt && typeof raw.opt === 'object') {
    if (raw.opt.program === 'stem' || raw.opt.program === 'initial') base.opt.program = raw.opt.program;
    if (typeof raw.opt.eadStart === 'string') base.opt.eadStart = raw.opt.eadStart;
    if (typeof raw.opt.eadEnd === 'string') base.opt.eadEnd = raw.opt.eadEnd;
    if (typeof raw.opt.asOf === 'string' && parseISODate(raw.opt.asOf) !== null) base.opt.asOf = raw.opt.asOf;
    if (Array.isArray(raw.opt.jobs)) {
      base.opt.jobs = raw.opt.jobs.slice(0, 40).map(j => ({
        id: String(j?.id || Math.random().toString(36).slice(2, 9)),
        start: typeof j?.start === 'string' ? j.start : '',
        end: typeof j?.end === 'string' ? j.end : '',
        current: Boolean(j?.current)
      }));
    }
  }
  if (raw.h1b && typeof raw.h1b === 'object') {
    if (typeof raw.h1b.lastDay === 'string') base.h1b.lastDay = raw.h1b.lastDay;
    if (typeof raw.h1b.i94 === 'string') base.h1b.i94 = raw.h1b.i94;
    if (typeof raw.h1b.asOf === 'string' && parseISODate(raw.h1b.asOf) !== null) base.h1b.asOf = raw.h1b.asOf;
  }
  return base;
}

return Object.freeze({
  STORAGE_KEY,
  SCHEMA_VERSION,
  DAY_MS,
  LAW_META,
  isLawReviewDue,
  getLawDateContext,
  getLawBannerState,
  todayISO,
  parseISODate,
  formatISODate,
  formatDisplayDate,
  addDays,
  diffDaysInclusive,
  daysInYear,
  mergeIntervals,
  countStayDaysByYear,
  computeSpt,
  computeOpt,
  computeH1b,
  defaultState,
  sanitizeState
});
})();

if (typeof module !== 'undefined') {
  module.exports = US183Calc;
}
