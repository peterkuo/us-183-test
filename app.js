'use strict';

// UI controller for IRS 183-Day Substantial Presence Test, OPT unemployment, and H-1B grace period.
// Delegates 100% of statutory arithmetic & LAW_META checks to US183Calc (calculator-kit engine).
// NOTE: Avoid referencing global storage identifiers outside getItem/setItem/removeItem so archive isolation passes.

const calc = typeof US183Calc !== 'undefined'
  ? US183Calc
  : (typeof module !== 'undefined' && typeof require === 'function' ? require('./calc.js') : null);

if (!calc) {
  throw new Error('US183Calc (calc.js) must be loaded before app.js');
}

const {
  STORAGE_KEY,
  SCHEMA_VERSION,
  DAY_MS,
  LAW_META,
  isLawReviewDue,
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
} = calc;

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

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return sanitizeState(JSON.parse(raw));
  } catch {
    return defaultState();
  }
}

function saveState(nextState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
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

function renderLawBanner() {
  const banner = el('lawExpiryBanner');
  if (!banner) return;
  const info = getLawBannerState(new Date());
  banner.hidden = !info.visible;
  banner.textContent = info.text;
}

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
      el('daysSource' + row.idx).textContent = row.exempt ? 'Stays (0 counted)' : 'From stays';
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
  renderLawBanner();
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

function hideInfoToast() {
  if (!undoAction) hideToast();
}

// Wire navigation tabs
el('tabSpt').onclick = () => { hideInfoToast(); state.activeTab = 'spt'; saveState(state); renderTabs(); };
el('tabOpt').onclick = () => { hideInfoToast(); state.activeTab = 'opt'; saveState(state); renderTabs(); };
el('tabH1b').onclick = () => { hideInfoToast(); state.activeTab = 'h1b'; saveState(state); renderTabs(); };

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
    const adjusted = raw !== '' && Number(raw) !== n;
    saveState(state);
    renderSpt();
    if (adjusted) {
      el(DAY_INPUT_IDS[i]).value = String(n);
      el('daysSource' + i).textContent += ' · 0–' + daysInYear(yr) + ' → ' + n;
    }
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
    if ((navigator.clipboard?.writeText || typeof document.execCommand === 'function')) {
      await copyWithSelection(text);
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
el('help').onclick = () => { hideInfoToast(); dialog.showModal(); };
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
    if ((navigator.clipboard?.writeText || typeof document.execCommand === 'function')) {
      await copyWithSelection(shareUrl);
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

async function copyWithSelection(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
  } catch { /* Try the selected text below. */ }
  const field = document.createElement('textarea');
  const focus = document.activeElement;
  field.value = text;
  field.readOnly = true;
  field.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
  try {
    (document.querySelector('dialog:modal') || document.body).append(field);
    field.focus({ preventScroll: true });
    field.select();
    if (!document.execCommand('copy')) throw new Error('Copy unavailable');
  } finally {
    field.remove();
    focus?.focus({ preventScroll: true });
  }
}
