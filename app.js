'use strict';

// Pure local IRS Substantial Presence Test, OPT unemployment, and H-1B grace period engine.
// NOTE: Avoid referencing global storage identifiers outside getItem/setItem/removeItem so archive isolation passes.

const STORAGE_KEY = 'us-183-test.state.v1';
const SCHEMA_VERSION = 1;
const DAY_MS = 86400000;

const el = id => document.getElementById(id);
const dialog = document.querySelector('dialog');
const toast = el('toast');
const toastText = el('toastText');
const toastUndo = el('toastUndo');

let toastTimer = 0;
let undoAction = null;

function showToast(message, durationMs = 2000, onUndo = null) {
  if (!toast || !toastText) return;
  clearTimeout(toastTimer);
  undoAction = typeof onUndo === 'function' ? onUndo : null;
  toastText.textContent = String(message ?? '');
  if (toastUndo) toastUndo.hidden = !undoAction;
  if (typeof toast.showPopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    try { toast.showPopover(); } catch {}
  }
  toast.classList.add('show');
  toastTimer = setTimeout(() => {
    hideToast();
  }, durationMs);
}

function hideToast() {
  clearTimeout(toastTimer);
  undoAction = null;
  if (toastUndo) toastUndo.hidden = true;
  if (!toast) return;
  toast.classList.remove('show');
  if (typeof toast.hidePopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
  }
}

if (toastUndo) {
  toastUndo.onclick = () => {
    const fn = undoAction;
    hideToast();
    if (fn) fn();
  };
}

// Strict UTC calendar-day helpers (immune to local DST shifts)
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
  for (const stay of stays) {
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

function computeSpt(state, fallbackTodayMs) {
  const y0 = Number(state.spt.testingYear) || 2026;
  const years = [y0, y0 - 1, y0 - 2];
  const stayCounts = countStayDaysByYear(state.spt.stays, years, fallbackTodayMs);

  const rows = years.map((yr, idx) => {
    const hasStays = stayCounts[yr] > 0;
    const rawDays = hasStays ? stayCounts[yr] : Math.max(0, Math.min(daysInYear(yr), Number(state.spt.manualDays[yr]) || 0));
    const exempt = Boolean(state.spt.exemptYears[yr]);
    const countableDays = exempt ? 0 : rawDays;
    const weightNum = idx === 0 ? 6 : idx === 1 ? 2 : 1; // in sixths
    const weightedSixths = countableDays * weightNum;
    return {
      year: yr,
      idx,
      hasStays,
      rawDays,
      exempt,
      countableDays,
      weightedSixths,
      weightedValue: weightedSixths / 6
    };
  });

  const totalSixths = rows[0].weightedSixths + rows[1].weightedSixths + rows[2].weightedSixths;
  const totalWeighted = totalSixths / 6;
  const met31 = rows[0].countableDays >= 31;
  const met183 = totalSixths >= 183 * 6; // exact 1098 sixths
  const substantialPresenceMet = met31 && met183;

  // Remaining safe days in testing year y0 before meeting SPT
  const prevSixths = rows[1].weightedSixths + rows[2].weightedSixths;
  const maxByWeight = Math.floor((1097 - prevSixths) / 6);
  const maxSafeDays = Math.min(daysInYear(y0), Math.max(30, maxByWeight));
  const safeDaysLeft = rows[0].exempt ? null : Math.max(0, maxSafeDays - rows[0].countableDays);
  const exceededBy = rows[0].exempt ? 0 : Math.max(0, rows[0].countableDays - maxSafeDays);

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
    if (rows[0].countableDays < 183) {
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

function computeOpt(state, fallbackTodayMs) {
  const cap = state.opt.program === 'stem' ? 150 : 90;
  const eadStartMs = parseISODate(state.opt.eadStart);
  const eadEndMs = parseISODate(state.opt.eadEnd);
  const asOfMs = parseISODate(state.opt.asOf) ?? fallbackTodayMs;

  if (eadStartMs === null) {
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
  for (const job of state.opt.jobs) {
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

  const used = Math.max(0, totalWindowDays - employedDays);
  const remaining = cap - used;

  let status = 'Within Cap';
  let tone = 'ok';
  if (remaining < 0) {
    status = 'Cap Exceeded';
    tone = 'alert';
  } else if (remaining <= 15) {
    status = 'Near Cap';
    tone = 'warn';
  }

  let clockText = '';
  if (remaining < 0) {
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

function computeH1b(state, fallbackTodayMs) {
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
  const totalWindow = Math.max(0, diffDaysInclusive(startMs, deadlineMs));

  let remaining;
  let dayNumber;
  let status;
  let tone;

  if (asOfMs <= lastDayMs) {
    remaining = totalWindow;
    dayNumber = 0;
    status = 'Active Employment';
    tone = 'ok';
  } else if (asOfMs > deadlineMs) {
    remaining = -Math.floor((asOfMs - deadlineMs) / DAY_MS);
    dayNumber = totalWindow;
    status = 'Grace Period Ended';
    tone = 'alert';
  } else {
    remaining = Math.floor((deadlineMs - asOfMs) / DAY_MS);
    dayNumber = diffDaysInclusive(startMs, asOfMs);
    if (remaining <= 10) {
      status = 'Final Days';
      tone = 'alert';
    } else if (remaining <= 20) {
      status = 'Action Needed';
      tone = 'warn';
    } else {
      status = 'Active Grace Period';
      tone = 'ok';
    }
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
    cappedByI94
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

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return sanitizeState(JSON.parse(raw));
  } catch {
    return defaultState();
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

let state = loadState();

function hasUserEntries() {
  if (state.spt.stays.length > 0) return true;
  if (Object.values(state.spt.manualDays).some(v => Number(v) > 0)) return true;
  if (state.opt.eadStart || state.opt.jobs.length > 0) return true;
  if (state.h1b.lastDay) return true;
  return false;
}
window.hasUserEntries = hasUserEntries;

function setBadge(node, text, tone) {
  if (!node) return;
  node.textContent = text;
  node.className = 'badge badge-' + (tone || 'neutral');
}

function setMeter(track, fill, value, max, tone) {
  const clamped = Math.max(0, Math.min(max, value));
  const pct = max > 0 ? (clamped / max) * 100 : 0;
  fill.style.width = pct.toFixed(1) + '%';
  fill.className = 'meter-fill' + (tone === 'warn' ? ' is-warn' : tone === 'alert' ? ' is-alert' : '');
  track.setAttribute('aria-valuemax', String(max));
  track.setAttribute('aria-valuenow', String(Math.round(clamped)));
}

function renderTabs() {
  const tabs = [
    ['spt', el('tabSpt'), el('panelSpt')],
    ['opt', el('tabOpt'), el('panelOpt')],
    ['h1b', el('tabH1b'), el('panelH1b')]
  ];
  for (const [key, btn, panel] of tabs) {
    const active = state.activeTab === key;
    btn.setAttribute('aria-selected', String(active));
    panel.hidden = !active;
  }
}

function renderStays(todayMs) {
  const list = el('stayList');
  list.replaceChildren();
  if (!state.spt.stays.length) {
    const empty = document.createElement('p');
    empty.className = 'empty-msg';
    empty.textContent = 'No passport stays added yet. Type day counts above or add entry/exit dates.';
    list.append(empty);
    return;
  }
  state.spt.stays.forEach((stay, idx) => {
    const row = document.createElement('div');
    row.className = 'entry-item';

    const fields = document.createElement('div');
    fields.className = 'entry-fields';

    const entryWrap = document.createElement('label');
    entryWrap.className = 'field';
    const entryLbl = document.createElement('span');
    entryLbl.textContent = 'Entry Date';
    const entryIn = document.createElement('input');
    entryIn.type = 'date';
    entryIn.value = stay.entry;
    entryIn.setAttribute('aria-label', `Stay ${idx + 1} entry date`);
    entryIn.onchange = () => {
      stay.entry = entryIn.value;
      saveState(state);
      renderSpt();
    };
    entryWrap.append(entryLbl, entryIn);

    const exitWrap = document.createElement('label');
    exitWrap.className = 'field';
    const exitLbl = document.createElement('span');
    exitLbl.textContent = stay.present ? 'Exit Date (Still in U.S.)' : 'Exit Date';
    const exitIn = document.createElement('input');
    exitIn.type = 'date';
    exitIn.value = stay.exit;
    exitIn.disabled = stay.present;
    exitIn.setAttribute('aria-label', `Stay ${idx + 1} exit date`);
    exitIn.onchange = () => {
      stay.exit = exitIn.value;
      saveState(state);
      renderSpt();
    };
    exitWrap.append(exitLbl, exitIn);

    fields.append(entryWrap, exitWrap);

    const meta = document.createElement('div');
    meta.className = 'entry-meta-row';

    const presentBtn = document.createElement('button');
    presentBtn.type = 'button';
    presentBtn.className = 'toggle-pill';
    presentBtn.setAttribute('aria-pressed', String(stay.present));
    presentBtn.textContent = stay.present ? 'Still in U.S.' : 'Mark Present';
    presentBtn.onclick = () => {
      stay.present = !stay.present;
      saveState(state);
      renderSpt();
    };

    const sMs = parseISODate(stay.entry);
    const eMs = stay.present ? todayMs : parseISODate(stay.exit);
    const dCount = sMs !== null && eMs !== null && eMs >= sMs ? diffDaysInclusive(sMs, eMs) : 0;
    const badge = document.createElement('span');
    badge.className = 'entry-days num';
    badge.textContent = dCount > 0 ? `${dCount} days` : 'Invalid / incomplete';

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn-icon-remove';
    removeBtn.setAttribute('aria-label', `Remove stay ${idx + 1}`);
    removeBtn.textContent = '×';
    removeBtn.onclick = () => {
      const removed = { ...stay };
      const pos = idx;
      state.spt.stays.splice(pos, 1);
      saveState(state);
      renderSpt();
      showToast('Stay removed', 4000, () => {
        state.spt.stays.splice(pos, 0, removed);
        saveState(state);
        renderSpt();
      });
    };

    meta.append(presentBtn, badge, removeBtn);
    row.append(fields, meta);
    list.append(row);
  });
}

function renderSpt() {
  const todayMs = parseISODate(todayISO());
  const res = computeSpt(state, todayMs);

  el('sptYear').value = String(res.testingYear);
  el('sptWeighted').textContent = res.totalWeighted.toFixed(2);
  setBadge(el('sptBadge'), res.status, res.tone);
  setMeter(el('sptMeterTrack'), el('sptMeterFill'), res.totalWeighted, 183, res.tone);

  el('sptSafeLabel').textContent = `Safe Days Left in ${res.testingYear}`;
  if (res.rows[0].exempt) {
    el('sptSafeLeft').textContent = 'Exempt (F-1)';
  } else if (res.exceededBy > 0) {
    el('sptSafeLeft').textContent = `Exceeded by ${res.exceededBy}d`;
  } else {
    el('sptSafeLeft').textContent = `${res.safeDaysLeft} days`;
  }
  el('spt31Test').textContent = `${res.rows[0].countableDays} / 31 days`;

  const note = el('sptNote');
  if (res.note) {
    note.textContent = res.note;
    note.hidden = false;
  } else {
    note.hidden = true;
  }

  for (const row of res.rows) {
    el('yrLabel' + row.idx).textContent = String(row.year);
    const f1Btn = el('f1Btn' + row.idx);
    f1Btn.setAttribute('aria-pressed', String(row.exempt));

    const inp = el('daysInput' + row.idx);
    inp.max = String(daysInYear(row.year));
    if (row.hasStays) {
      inp.value = String(row.rawDays);
      inp.disabled = true;
      el('daysSource' + row.idx).textContent = row.exempt ? `Stays (0 counted)` : 'From stays';
    } else {
      inp.disabled = false;
      const manual = state.spt.manualDays[row.year];
      if (document.activeElement !== inp) {
        inp.value = manual ? String(manual) : '';
      }
      el('daysSource' + row.idx).textContent = row.exempt ? 'Exempt (0)' : 'Manual';
    }
    el('weightedOut' + row.idx).textContent = row.weightedValue.toFixed(2);
  }

  renderStays(todayMs);
}

function renderJobs(todayMs) {
  const list = el('jobList');
  list.replaceChildren();
  if (!state.opt.jobs.length) {
    const empty = document.createElement('p');
    empty.className = 'empty-msg';
    empty.textContent = 'No employment periods added. Add jobs to exclude employed days from the unemployment clock.';
    list.append(empty);
    return;
  }
  state.opt.jobs.forEach((job, idx) => {
    const row = document.createElement('div');
    row.className = 'entry-item';

    const fields = document.createElement('div');
    fields.className = 'entry-fields';

    const startWrap = document.createElement('label');
    startWrap.className = 'field';
    const startLbl = document.createElement('span');
    startLbl.textContent = 'Start Date';
    const startIn = document.createElement('input');
    startIn.type = 'date';
    startIn.value = job.start;
    startIn.setAttribute('aria-label', `Job ${idx + 1} start date`);
    startIn.onchange = () => {
      job.start = startIn.value;
      saveState(state);
      renderOpt();
    };
    startWrap.append(startLbl, startIn);

    const endWrap = document.createElement('label');
    endWrap.className = 'field';
    const endLbl = document.createElement('span');
    endLbl.textContent = job.current ? 'End Date (Ongoing)' : 'End Date';
    const endIn = document.createElement('input');
    endIn.type = 'date';
    endIn.value = job.end;
    endIn.disabled = job.current;
    endIn.setAttribute('aria-label', `Job ${idx + 1} end date`);
    endIn.onchange = () => {
      job.end = endIn.value;
      saveState(state);
      renderOpt();
    };
    endWrap.append(endLbl, endIn);

    fields.append(startWrap, endWrap);

    const meta = document.createElement('div');
    meta.className = 'entry-meta-row';

    const curBtn = document.createElement('button');
    curBtn.type = 'button';
    curBtn.className = 'toggle-pill';
    curBtn.setAttribute('aria-pressed', String(job.current));
    curBtn.textContent = job.current ? 'Currently Employed' : 'Mark Current';
    curBtn.onclick = () => {
      job.current = !job.current;
      saveState(state);
      renderOpt();
    };

    const sMs = parseISODate(job.start);
    const eMs = job.current ? (parseISODate(state.opt.asOf) ?? todayMs) : parseISODate(job.end);
    const dCount = sMs !== null && eMs !== null && eMs >= sMs ? diffDaysInclusive(sMs, eMs) : 0;
    const badge = document.createElement('span');
    badge.className = 'entry-days num';
    badge.textContent = dCount > 0 ? `${dCount}d employed` : 'Incomplete';

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn-icon-remove';
    removeBtn.setAttribute('aria-label', `Remove job ${idx + 1}`);
    removeBtn.textContent = '×';
    removeBtn.onclick = () => {
      const removed = { ...job };
      const pos = idx;
      state.opt.jobs.splice(pos, 1);
      saveState(state);
      renderOpt();
      showToast('Employment period removed', 4000, () => {
        state.opt.jobs.splice(pos, 0, removed);
        saveState(state);
        renderOpt();
      });
    };

    meta.append(curBtn, badge, removeBtn);
    row.append(fields, meta);
    list.append(row);
  });
}

function renderOpt() {
  const todayMs = parseISODate(todayISO());
  const res = computeOpt(state, todayMs);

  el('optModeInitial').setAttribute('aria-pressed', String(state.opt.program === 'initial'));
  el('optModeStem').setAttribute('aria-pressed', String(state.opt.program === 'stem'));
  el('optEadStart').value = state.opt.eadStart;
  el('optEadEnd').value = state.opt.eadEnd;
  el('optAsOf').value = state.opt.asOf;

  el('optUsed').textContent = String(res.used);
  el('optCapUnit').textContent = `/ ${res.cap} days used`;
  setBadge(el('optBadge'), res.status, res.tone);
  setMeter(el('optMeterTrack'), el('optMeterFill'), res.used, res.cap, res.tone);

  el('optRemaining').textContent = res.remaining >= 0 ? `${res.remaining} days` : `0 days (${Math.abs(res.remaining)} over)`;
  el('optClockStatus').textContent = res.clockText;
  renderJobs(todayMs);
}

function renderH1b() {
  const todayMs = parseISODate(todayISO());
  const res = computeH1b(state, todayMs);

  el('h1bLastDay').value = state.h1b.lastDay;
  el('h1bI94').value = state.h1b.i94;
  el('h1bAsOf').value = state.h1b.asOf;

  setBadge(el('h1bBadge'), res.status, res.tone);
  if (!res.ready) {
    el('h1bRemaining').textContent = '—';
    el('h1bUnit').textContent = 'days left';
    el('h1bDeadline').textContent = '—';
    el('h1bDayCount').textContent = '—';
    el('h1bStartOut').textContent = '—';
    el('h1bDay45Out').textContent = '—';
    el('h1bEndOut').textContent = '—';
    setMeter(el('h1bMeterTrack'), el('h1bMeterFill'), 0, 60, 'neutral');
    return;
  }

  if (res.remaining < 0) {
    el('h1bRemaining').textContent = String(Math.abs(res.remaining));
    el('h1bUnit').textContent = 'days past deadline';
  } else {
    el('h1bRemaining').textContent = String(res.remaining);
    el('h1bUnit').textContent = res.remaining === 1 ? 'day left' : 'days left';
  }

  setMeter(el('h1bMeterTrack'), el('h1bMeterFill'), res.dayNumber, Math.max(1, res.totalWindow), res.tone);
  el('h1bDeadline').textContent = formatDisplayDate(res.deadlineMs) + (res.cappedByI94 ? ' (I-94 cap)' : '');
  el('h1bDayCount').textContent = `Day ${res.dayNumber} of ${res.totalWindow}`;
  el('h1bStartOut').textContent = formatDisplayDate(res.startMs);
  el('h1bDay45Out').textContent = formatDisplayDate(res.day45Ms);
  el('h1bEndOut').textContent = formatDisplayDate(res.deadlineMs) + (res.cappedByI94 ? ' · I-94 cap' : ' · Day 60');
}

function renderAll() {
  renderTabs();
  renderSpt();
  renderOpt();
  renderH1b();
}

function buildSummaryText() {
  const todayMs = parseISODate(todayISO());
  if (state.activeTab === 'spt') {
    const r = computeSpt(state, todayMs);
    const lines = [
      `IRS Substantial Presence Test (${r.testingYear}) — ${r.status}`,
      `Weighted total: ${r.totalWeighted.toFixed(2)} / 183.00 days`,
      ...r.rows.map(row => `- ${row.year}: ${row.countableDays} countable days${row.exempt ? ' (F-1 Exempt)' : ''} -> ${row.weightedValue.toFixed(2)} weighted`),
      r.safeDaysLeft === null ? 'Safe days left: Exempt (F-1)' : `Safe days left in ${r.testingYear}: ${r.safeDaysLeft}`,
      'Note: Local estimate only, not formal tax advice (IRS Pub. 519).'
    ];
    return lines.join('\n');
  }
  if (state.activeTab === 'opt') {
    const r = computeOpt(state, todayMs);
    return [
      `OPT Unemployment Clock (${state.opt.program === 'stem' ? 'STEM 150d' : 'Initial 90d'}) — ${r.status}`,
      `Used: ${r.used} / ${r.cap} days | Remaining: ${Math.max(0, r.remaining)} days`,
      `Status: ${r.clockText}`,
      'Note: Local estimate only, not formal legal advice (8 C.F.R. § 214.2(f)).'
    ].join('\n');
  }
  const r = computeH1b(state, todayMs);
  if (!r.ready) return 'H-1B 60-Day Grace Period — enter last day of employment to calculate.';
  return [
    `H-1B 60-Day Grace Period — ${r.status}`,
    `Remaining: ${r.remaining >= 0 ? r.remaining + ' days left' : Math.abs(r.remaining) + ' days past deadline'}`,
    `Final deadline: ${formatDisplayDate(r.deadlineMs)}${r.cappedByI94 ? ' (capped by I-94)' : ' (Day 60)'}`,
    'Note: Local estimate only, not formal legal advice (8 C.F.R. § 214.1(l)(2)).'
  ].join('\n');
}

// Wire navigation tabs
el('tabSpt').onclick = () => { state.activeTab = 'spt'; saveState(state); renderTabs(); };
el('tabOpt').onclick = () => { state.activeTab = 'opt'; saveState(state); renderTabs(); };
el('tabH1b').onclick = () => { state.activeTab = 'h1b'; saveState(state); renderTabs(); };

// Wire SPT controls
el('sptYear').onchange = () => {
  state.spt.testingYear = Number(el('sptYear').value) || 2026;
  saveState(state);
  renderSpt();
};
const F1_BTN_IDS = ['f1Btn0', 'f1Btn1', 'f1Btn2'];
const DAY_INPUT_IDS = ['daysInput0', 'daysInput1', 'daysInput2'];
for (let i = 0; i < 3; i++) {
  el(F1_BTN_IDS[i]).onclick = () => {
    const yr = (Number(state.spt.testingYear) || 2026) - i;
    state.spt.exemptYears[yr] = !state.spt.exemptYears[yr];
    saveState(state);
    renderSpt();
  };
  el(DAY_INPUT_IDS[i]).oninput = () => {
    const yr = (Number(state.spt.testingYear) || 2026) - i;
    const raw = el(DAY_INPUT_IDS[i]).value;
    const n = raw === '' ? 0 : Math.max(0, Math.min(daysInYear(yr), Math.floor(Number(raw) || 0)));
    state.spt.manualDays[yr] = n;
    saveState(state);
    renderSpt();
  };
}
el('addStay').onclick = () => {
  const today = todayISO();
  state.spt.stays.unshift({
    id: Math.random().toString(36).slice(2, 9),
    entry: today,
    exit: today,
    present: false
  });
  saveState(state);
  renderSpt();
};
el('sptSample').onclick = () => {
  const y = Number(state.spt.testingYear) || 2026;
  state.spt.exemptYears = { [y - 2]: true };
  state.spt.manualDays = {};
  state.spt.stays = [
    { id: 's1', entry: `${y - 1}-09-01`, exit: `${y - 1}-12-20`, present: false },
    { id: 's2', entry: `${y}-01-10`, exit: `${y}-05-15`, present: false }
  ];
  saveState(state);
  renderSpt();
  showToast('Loaded sample SPT stays');
};

// Wire OPT controls
el('optModeInitial').onclick = () => { state.opt.program = 'initial'; saveState(state); renderOpt(); };
el('optModeStem').onclick = () => { state.opt.program = 'stem'; saveState(state); renderOpt(); };
el('optEadStart').onchange = () => { state.opt.eadStart = el('optEadStart').value; saveState(state); renderOpt(); };
el('optEadEnd').onchange = () => { state.opt.eadEnd = el('optEadEnd').value; saveState(state); renderOpt(); };
el('optAsOf').onchange = () => { state.opt.asOf = el('optAsOf').value || todayISO(); saveState(state); renderOpt(); };
el('addJob').onclick = () => {
  state.opt.jobs.unshift({
    id: Math.random().toString(36).slice(2, 9),
    start: state.opt.eadStart || todayISO(),
    end: '',
    current: true
  });
  saveState(state);
  renderOpt();
};
el('optSample').onclick = () => {
  const todayMs = parseISODate(todayISO());
  const eadStart = formatISODate(addDays(todayMs, -120));
  const eadEnd = formatISODate(addDays(todayMs, 244));
  const jobStart = formatISODate(addDays(todayMs, -92));
  state.opt.program = 'initial';
  state.opt.eadStart = eadStart;
  state.opt.eadEnd = eadEnd;
  state.opt.asOf = formatISODate(todayMs);
  state.opt.jobs = [{ id: 'j1', start: jobStart, end: '', current: true }];
  saveState(state);
  renderOpt();
  showToast('Loaded sample OPT timeline');
};

// Wire H-1B controls
el('h1bLastDay').onchange = () => { state.h1b.lastDay = el('h1bLastDay').value; saveState(state); renderH1b(); };
el('h1bI94').onchange = () => { state.h1b.i94 = el('h1bI94').value; saveState(state); renderH1b(); };
el('h1bAsOf').onchange = () => { state.h1b.asOf = el('h1bAsOf').value || todayISO(); saveState(state); renderH1b(); };
el('h1bSample').onclick = () => {
  const todayMs = parseISODate(todayISO());
  state.h1b.lastDay = formatISODate(addDays(todayMs, -18));
  state.h1b.i94 = formatISODate(addDays(todayMs, 220));
  state.h1b.asOf = formatISODate(todayMs);
  saveState(state);
  renderH1b();
  showToast('Loaded sample H-1B grace period');
};

// Copy summary & Reset with Undo (R099)
el('copySummary').onclick = async () => {
  const text = buildSummaryText();
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      showToast('Calculation summary copied');
      return;
    }
  } catch {}
  showToast('Copy unavailable in this context');
};

el('reset').onclick = () => {
  const snapshot = JSON.stringify(state);
  state = defaultState();
  try { localStorage.removeItem(STORAGE_KEY); } catch {}
  renderAll();
  showToast('All saved dates cleared', 4000, () => {
    try {
      state = sanitizeState(JSON.parse(snapshot));
      saveState(state);
      renderAll();
    } catch {}
  });
};

// Help dialog, share tool link (R053 - clean URL, no dates), keyboard shortcuts
el('help').onclick = () => dialog.showModal();
el('shareTool').onclick = async () => {
  const shareUrl = 'https://peterkuo.github.io/us-183-test/';
  const title = 'IRS 183-Day & Visa Clock';
  const text = 'Offline-ready US IRS 183-Day Substantial Presence Test, OPT 90-Day, and H-1B 60-Day calculator.';
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url: shareUrl });
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(shareUrl);
      showToast(messages.en.shareCopied);
      return;
    }
  } catch {}
  showToast(shareUrl, 3000);
};

document.addEventListener('keydown', event => {
  if (event.key === '?' && !event.ctrlKey && !event.metaKey && !event.altKey) {
    const tag = document.activeElement?.tagName;
    if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT' && !dialog.open) {
      event.preventDefault();
      dialog.showModal();
    }
  }
});

// Version, feedback URL & Error escape hatch
el('version').textContent = RELEASE + ' · Beta';
const fb = el('feedback');
if (fb) {
  const params = new URLSearchParams({ app: 'us-183-test', v: RELEASE, lang: 'en' });
  fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
}

function showFatalRecovery() {
  const banner = el('errorBanner');
  if (banner) banner.hidden = false;
}
window.addEventListener('error', showFatalRecovery);
window.addEventListener('unhandledrejection', showFatalRecovery);
el('errorReset').onclick = () => {
  try { localStorage.removeItem(STORAGE_KEY); } catch {}
  state = defaultState();
  el('errorBanner').hidden = true;
  renderAll();
};
el('errorReload').onclick = () => {
  if (typeof history !== 'undefined' && typeof history.go === 'function') history.go(0);
};

renderAll();
