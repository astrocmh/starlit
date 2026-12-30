import * as L from './logic.js';
import { CONSTELLATIONS } from './constellations.js';

// Test mode (add ?dev to the address) has its own to-dos and its own calendar,
// so nothing done there can touch the real ones. See dev.js.
const DEV = new URLSearchParams(location.search).has('dev');
const STORE = DEV ? 'starlit-dev-data' : 'starlit-data';
const realToday = () => L.addDays(L.dayKey(), DEV ? Number(localStorage.getItem('starlit-dev-days')) || 0 : 0);
const $ = s => document.querySelector(s);
const view = $('#view'), editor = $('#editor'), form = editor.querySelector('form');

let today = realToday();
let selected = today;
let tab = 'tasks';
let state = load();

/* ---------- saving ---------- */

function defaultWeekStart() {
  try {
    const loc = new Intl.Locale(navigator.language);
    return (loc.getWeekInfo?.() ?? loc.weekInfo).firstDay === 1 ? 1 : 0;
  } catch { return 0; }
}
function load() {
  const text = localStorage.getItem(STORE);
  if (!text) return L.newState(today, defaultWeekStart());
  try {
    const saved = L.readBackup(JSON.parse(text));
    if (saved) return saved;
  } catch { /* fall through */ }
  // Unreadable data: set it aside instead of overwriting it.
  localStorage.setItem(`${STORE}-unreadable-${Date.now()}`, text);
  return L.newState(today, defaultWeekStart());
}
function save() {
  try { localStorage.setItem(STORE, JSON.stringify(state)); }
  catch { toast('This device would not save that change. Its storage may be full.'); }
}
function commit() { save(); render(); }

/* ---------- backup reminder ---------- */

// Kept apart from the to-dos because it is about this device: { last, due }
const REMINDER = DEV ? 'starlit-dev-backup' : 'starlit-backup';
function backupInfo() {
  try { return JSON.parse(localStorage.getItem(REMINDER)) || {}; } catch { return {}; }
}
function remindIn(days, last = backupInfo().last) {
  try { localStorage.setItem(REMINDER, JSON.stringify({ last, due: L.addDays(today, days) })); }
  catch { /* storage full: the reminder just shows again */ }
}
const backupDue = () => state.tasks.length > 0 && today >= (backupInfo().due ?? L.addDays(state.started, 30));

/* ---------- small helpers ---------- */

// Builds an element. Text is always inserted as text, never as HTML.
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter(k => k != null && k !== false));
  return el;
}
const fmt = (k, opts) => L.parseKey(k).toLocaleDateString(undefined, opts);
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

let toastTimer;
function toast(text, action, run, ms = 6000) {
  clearTimeout(toastTimer);
  const box = $('#toast');
  const hide = () => box.replaceChildren();
  box.replaceChildren(h('div', {}, h('span', {}, text),
    action && h('button', { onclick: () => { hide(); run(); } }, action)));
  if (ms) toastTimer = setTimeout(hide, ms);
}

/* ---------- stars ---------- */

const TINTS = ['#fff6d8', '#ffe08a', '#dfe8ff', '#ffd9c2', '#c9d8ff'];
const LEVELS = ['nothing checked off', 'started', 'at least half done', 'whole day done'];

// Same day, same spot: scatter is worked out from the date, in fortieths of a square.
function scatter(k) {
  const n = Math.round(L.parseKey(k) / 864e5);
  return { n, x: (n * 7) % 15 - 7, y: (n * 11) % 17 - 8 };
}
function points(count, outer, inner) {
  return Array.from({ length: count * 2 }, (_, i) => {
    const r = i % 2 ? inner : outer, a = Math.PI * i / count;
    return `${(20 + r * Math.sin(a)).toFixed(1)},${(20 - r * Math.cos(a)).toFixed(1)}`;
  }).join(' ');
}
function star(k, level) {
  const { n, x, y } = scatter(k);
  const tint = TINTS[n % TINTS.length];
  const art = [
    '<circle cx="20" cy="20" r="1.1" fill="#6f7cab"/>',
    `<circle cx="20" cy="20" r="2.8" fill="${tint}"/>`,
    `<polygon points="${points(4, 9, 2.6)}" fill="${tint}"/>`,
    `<circle cx="20" cy="20" r="12" fill="${tint}" opacity=".16"/>` +
      `<polygon points="${points(4, 8, 3)}" fill="${tint}" transform="rotate(45 20 20)"/>` +
      `<polygon points="${points(4, 14, 3.2)}" fill="${tint}"/>`,
  ][level];
  const box = h('span', { class: 'star', 'aria-hidden': 'true', style: `--x:${x / 40 * 100}%;--y:${y / 40 * 100}%` });
  box.innerHTML = `<svg viewBox="0 0 40 40">${art}</svg>`; // fixed shapes only, no user text
  return box;
}

function moon(lit) {
  const full = lit === 1;
  // The right half, then back up along the edge of the shadow.
  const shape = full ? '<circle cx="20" cy="20" r="12" fill="#ffe9a8"/>' : lit > 0
    ? `<path fill="#ffe9a8" d="M20 8A12 12 0 0 1 20 32A${(12 * Math.abs(1 - 2 * lit)).toFixed(2)} 12 0 0 ${lit > .5 ? 1 : 0} 20 8z"/>` : '';
  const box = h('span', { class: 'star moon', 'aria-hidden': 'true' });
  box.innerHTML = `<svg viewBox="0 0 40 40">${full ? '<circle cx="20" cy="20" r="17" fill="#ffe9a8" opacity=".18"/>' : ''}` +
    `<circle cx="20" cy="20" r="12" fill="#333b70"/>${shape}` +
    `<g fill="#1b2145" opacity=".13"><circle cx="24" cy="15" r="2.6"/><circle cx="16" cy="22" r="3.2"/><circle cx="24" cy="26" r="1.8"/></g></svg>`;
  return box;
}
const moonWords = lit => lit === 1 ? 'full moon, everything weekly done' : `moon ${Math.round(lit * 100)}% lit`;

/* ---------- to-dos ---------- */

function cheer(done, total) {
  if (selected !== today) return 'Did something and forgot to check it off? Add it here.';
  if (total && done === total) return 'That’s everything for today. Enjoy it.';
  if (done) return total - done === 1 ? 'Just one more to go.' : 'Nicely started. Keep going at your own pace.';
  const going = L.tasksFor(state, 'day', today).map(t => ({ t, n: L.taskStreak(state, t, today).current }))
    .sort((a, b) => b.n - a.n)[0];
  if (going?.n > 1) return `${going.t.title}: ${going.n} days in a row so far.`;
  if (L.totalDone(state)) return 'A fresh day. Pick one small thing to begin.';
  return 'Pick one small thing to begin.';
}

const completed = () => L.skyOf(state, CONSTELLATIONS, today).done;
function announce(before) {
  const now = completed();
  if (now.length > before.length) {
    toast(`You completed ${now[now.length - 1].figure.name}!`, 'See it', () => { tab = 'sky'; render(); scrollTo(0, 0); });
  }
}

function taskRow(task) {
  const p = L.progress(state, task, selected);
  const many = p.target > 1;
  const run = L.taskStreak(state, task, today).current;
  const notes = [
    many && `${p.count} of ${p.target}`,
    !task.repeat && 'One time',
  ].filter(Boolean).join(' · ');

  const press = () => {
    const daily = task.cadence === 'day';
    const complete = () => daily ? L.dayLevel(state, selected) === 3 : L.moonOf(state, selected) === 1;
    const before = complete(), figures = completed();
    if (p.done && many) return;
    if (p.done) L.uncheck(state, task, selected); else L.checkOff(state, task, selected);
    commit();
    if (!before && complete()) celebrate();
    announce(figures);
  };
  return h('li', { class: p.done ? 'task done' : 'task' },
    h('button', {
      class: 'check', 'data-focus': `check-${task.id}`, onclick: press,
      'aria-pressed': many ? null : String(p.done), 'aria-disabled': many && p.done ? 'true' : null,
    },
      h('span', { class: 'box', 'aria-hidden': 'true', style: `--fill:${100 * p.count / p.target}%` },
        p.done ? '✓' : many ? '+' : ''),
      h('span', { class: 'words' }, h('span', { class: 'title' }, task.title), notes && h('small', {}, notes),
        run > 1 && h('span', { class: 'run' }, `${plural(run, task.cadence)} in a row`))),
    // Always present, so a tap at zero can't land on the add button instead.
    many && h('button', {
      class: 'less', 'aria-disabled': p.count ? null : 'true', 'data-focus': `less-${task.id}`, 'aria-label': `Take one back: ${task.title}`,
      onclick: () => { if (L.uncheck(state, task, selected)) commit(); },
    }, h('span', { class: 'box', 'aria-hidden': 'true' }, '−')),
    h('button', {
      class: 'quiet', 'data-focus': `edit-${task.id}`, 'aria-label': `Edit ${task.title}`,
      onclick: () => openEditor(task),
    }, 'Edit'));
}

function section(cadence, heading, note, empty) {
  const tasks = L.tasksFor(state, cadence, selected);
  const done = tasks.filter(t => L.progress(state, t, selected).done).length;
  const offDay = cadence === 'day' && selected === today ? state.tasks.filter(t =>
    t.cadence === 'day' && t.repeat && !t.archived && !tasks.includes(t)) : [];
  const lit = cadence === 'week' ? L.moonOf(state, selected) : null;
  return h('section', {},
    h('div', { class: 'section-head' },
      lit != null && h('span', { class: 'moon-spot', role: 'img', 'aria-label': moonWords(lit) }, moon(lit)),
      h('h2', {}, heading),
      tasks.length > 0 && h('span', { class: 'tally' }, `${done} of ${tasks.length}`),
      note && h('span', { class: 'note' }, note)),
    tasks.length > 0 && cadence === 'day' && h('div', { class: 'bar', 'aria-hidden': 'true' }, h('i', { style: `width:${100 * done / tasks.length}%` })),
    tasks.length ? h('ul', {}, tasks.map(taskRow)) : h('p', { class: 'empty' }, empty),
    offDay.length > 0 && h('details', {},
      h('summary', {}, `Not scheduled today (${offDay.length})`),
      h('ul', {}, offDay.map(t => h('li', { class: 'task' },
        h('span', { class: 'words pad' }, t.title,
          h('small', {}, L.ruleOn(t, today).days.map(dayName).join(', '))),
        h('button', { class: 'quiet', 'aria-label': `Edit ${t.title}`, onclick: () => openEditor(t) }, 'Edit'))))),
    selected === today && h('button', { class: 'add', 'data-focus': `add-${cadence}`, onclick: () => openEditor(null, cadence) },
      cadence === 'day' ? 'Add a daily to-do' : 'Add a weekly to-do'));
}

function tasksView() {
  const daily = L.tasksFor(state, 'day', selected);
  const done = daily.filter(t => L.progress(state, t, selected).done).length;
  const weekStart = L.weekStartOf(selected, state.weekStart);
  const left = 7 - Math.round((L.parseKey(selected) - L.parseKey(weekStart)) / 864e5);
  const isToday = selected === today;

  return [
    h('header', {},
      h('h1', {}, fmt(selected, { weekday: 'long', month: 'long', day: 'numeric' })),
      h('p', { class: 'cheer' }, cheer(done, daily.length))),
    h('div', { class: 'strip', role: 'group', 'aria-label': 'Last seven days' },
      L.ALL_DAYS.map(i => L.addDays(today, i - 6)).map(k => h('button', {
        'aria-pressed': String(k === selected), 'data-focus': `day-${k}`,
        'aria-label': `${fmt(k, { weekday: 'long', month: 'long', day: 'numeric' })}, ${LEVELS[L.dayLevel(state, k)]}`,
        onclick: () => { selected = k; render(); },
      }, star(k, L.dayLevel(state, k)), h('span', {}, k === today ? 'Today' : fmt(k, { weekday: 'short' }))))),
    isToday && backupDue() && h('aside', { class: 'reminder', 'aria-label': 'Backup reminder' },
      h('p', {}, h('strong', {}, 'Time for a quick backup'), h('small', {}, 'Your to-dos are only on this device. A saved copy keeps them safe.')),
      h('div', { class: 'actions' },
        h('button', { class: 'primary', onclick: backup }, 'Save a backup'),
        h('button', { onclick: () => { remindIn(7); render(); } }, 'Not now'))),
    !isToday && h('button', { class: 'add', onclick: () => { selected = today; render(); } }, 'Back to today'),
    section('day', isToday ? 'Today' : 'This day', null,
      isToday ? 'No daily to-dos yet. Start with something easy, like making the bed.' : 'Nothing was on the list this day.'),
    section('week', 'This week', isToday && (left === 1 ? 'last day' : `${left} days left`),
      isToday ? 'No weekly to-dos yet. These can be done any day of the week.' : 'Nothing was on the weekly list.'),
  ];
}

/* ---------- sky ---------- */

// Draws a constellation with one lit star per day given; the rest wait as faint dots.
function drawFigure({ figure, days }) {
  const lit = i => i < days.length;
  // A line belongs to the later of its two stars, and is left out if a day was missed before it.
  const linked = days.map((k, i) => i > 0 && L.joined(state, days[i - 1], k));
  const lines = figure.lines.filter(l => linked[Math.max(...l)]).map(([a, b]) =>
    `<path d="M${figure.stars[a]}L${figure.stars[b]}" stroke="#8f9bd0" stroke-width="1.5"/>`);
  const stars = figure.stars.map(([x, y], i) => {
    if (!lit(i)) return `<circle cx="${x}" cy="${y}" r="2" fill="#6f7cab"/>`;
    const level = L.dayLevel(state, days[i]), tint = TINTS[scatter(days[i]).n % TINTS.length];
    const glow = level === 3 ? `<circle cx="${x}" cy="${y}" r="10" fill="${tint}" opacity=".2"/>` : '';
    return `${glow}<polygon points="${points(4, [0, 5, 7.5, 10][level], [0, 2.2, 2.8, 3.4][level])}" ` +
      `transform="translate(${x - 20} ${y - 20})" fill="${tint}"/>`;
  });
  const box = h('div', { class: 'figure', role: 'img', 'aria-label': `${figure.name}, ${days.length} of ${figure.stars.length} stars lit` });
  box.innerHTML = `<svg viewBox="0 0 300 220">${lines.join('')}${stars.join('')}</svg>`; // our own shapes only
  return box;
}

function skyView() {
  const total = L.totalDone(state);
  const { next, prev } = L.milestone(total);
  const sky = L.skyOf(state, CONSTELLATIONS, today);
  // A finished constellation stays on show until the next one has its first star.
  const resting = !sky.now.days.length && sky.done.length > 0;
  const main = resting ? sky.done[sky.done.length - 1] : sky.now;
  const left = main.figure.stars.length - main.days.length;
  const collected = CONSTELLATIONS.map(figure => sky.done.filter(d => d.figure === figure)).filter(d => d.length);

  const firstDay = [state.started, ...Object.keys(state.log)].sort()[0];
  const thisWeek = L.weekStartOf(today, state.weekStart);
  let start = L.weekStartOf(firstDay, state.weekStart);
  const oldest = L.addDays(thisWeek, -25 * 7);
  if (start < oldest) start = oldest;
  const cells = [];
  const add = (cell, label) => {
    if (label) {
      cell.removeAttribute('aria-hidden');
      cell.setAttribute('role', 'img');
      cell.setAttribute('aria-label', label);
      cell.title = label;
    }
    cells.push(cell);
  };
  for (let from = start; from <= thisWeek; from = L.addDays(from, 7)) {
    const day = k => fmt(k, { month: 'long', day: 'numeric' });
    for (const k of L.ALL_DAYS.map(i => L.addDays(from, i))) {
      const level = L.dayLevel(state, k), cell = star(k, level);
      if (k > today) cell.classList.add('ahead');
      if (k === today) cell.classList.add('now');
      add(cell, k <= today && `${day(k)}: ${LEVELS[level]}`);
    }
    const lit = L.moonOf(state, from); // the week's moon closes each row
    add(lit == null ? h('span') : moon(lit), lit != null && `Week of ${day(from)}: ${moonWords(lit)}`);
  }
  let moons = 0;
  for (let k = L.weekStartOf(firstDay, state.weekStart); k <= today; k = L.addDays(k, 7)) if (L.moonOf(state, k) === 1) moons++;
  const runs = state.tasks.filter(t => t.repeat && !t.archived)
    .map(t => ({ t, ...L.taskStreak(state, t, today) })).filter(r => r.best > 1)
    .sort((a, b) => b.current - a.current || b.best - a.best);
  const stat = (n, label) => h('div', {}, h('dt', {}, label), h('dd', {}, String(n)));
  return [
    h('header', {},
      h('h1', {}, 'Your sky'),
      h('p', { class: 'cheer' }, 'Each day you do a daily to-do lights the next star. Keep going the next day and a line joins them.')),
    drawFigure(main),
    h('div', { class: 'caption' },
      h('strong', {}, main.figure.name), h('small', {}, main.figure.meaning),
      h('p', {}, resting ? `Complete! Next up: ${sky.now.figure.name}.`
        : `${main.days.length} of ${main.figure.stars.length} stars. ${left === 1 ? 'One more day completes it.' : `${left} more days complete it.`}`)),
    h('dl', { class: 'stats' }, stat(sky.days.length, 'Stars'), stat(sky.done.length, 'Constellations'), stat(moons, 'Full moons')),
    h('p', { class: 'milestone' }, `${plural(total, 'thing')} done. ${next - total} more to reach ${next}.`),
    h('div', { class: 'bar', 'aria-hidden': 'true' }, h('i', { style: `width:${100 * (total - prev) / (next - prev)}%` })),
    collected.length > 0 && h('section', {},
      h('h2', {}, 'Your constellations'),
      h('ul', { class: 'collection' }, collected.map(times => h('li', {},
        drawFigure(times[times.length - 1]),
        h('span', {}, times[0].figure.name, times.length > 1 && ` ×${times.length}`))))),
    h('section', {},
      h('h2', {}, 'Day by day'),
      h('div', { class: 'sky-days', 'aria-hidden': 'true' }, orderedDays().map(d => h('span', {}, dayName(d))), h('span', {}, 'Week')),
      h('div', { class: 'sky' }, cells),
    h('div', { class: 'legend' }, [[1, 'Started'], [2, 'Half'], [3, 'Whole day']].map(([l, t]) =>
      h('span', {}, star(today, l), t)), h('span', {}, moon(1), 'Whole week'))),
    h('section', {},
      h('h2', {}, 'Streaks'),
      runs.length ? h('ul', { class: 'runs' }, runs.map(r => h('li', {},
        h('span', { class: 'words' }, r.t.title, h('small', {}, `Best: ${plural(r.best, r.t.cadence)}`)),
        r.current > 0 ? h('span', { class: 'run' }, `${plural(r.current, r.t.cadence)} in a row`)
          : h('span', { class: 'tally' }, 'Ready to restart'))))
        : h('p', { class: 'empty' }, 'Each repeating to-do has its own streak. Do one twice in a row and it shows up here.')),
  ];
}

/* ---------- history ---------- */

const BARS = 12;
let unit = 'week';
let page = 0;    // 0 is the latest group of bars, 1 the group before it
let picked = 0;  // how many periods back the chosen bar is

function historyView() {
  const one = unit === 'week' ? 'week' : 'month';
  const at = back => L.periodOf(state, unit, today, -back);
  const first = [state.started, ...Object.keys(state.log)].sort()[0];
  const bars = Array.from({ length: BARS }, (_, i) => page * BARS + BARS - 1 - i)
    .map(back => ({ back, ...at(back), ...L.summarize(state, at(back)) }));
  const top = Math.max(1, ...bars.map(b => b.things));
  const name = b => unit === 'month' ? fmt(b.from, { month: 'long', year: 'numeric' })
    : b.back === 0 ? 'This week' : `Week of ${fmt(b.from, { month: 'long', day: 'numeric' })}`;
  const label = (b, i) => {
    const prev = bars[i - 1];
    const part = o => fmt(b.from, o), changed = o => !prev || fmt(prev.from, o) !== part(o);
    return unit === 'week'
      ? [String(L.parseKey(b.from).getDate()), changed({ month: 'short' }) ? part({ month: 'short' }) : '']
      : [part({ month: 'short' }), changed({ year: 'numeric' }) ? part({ year: 'numeric' }) : ''];
  };
  const choose = (u, p) => { unit = u; page = p; picked = p * BARS; render(); };

  const now = bars.find(b => b.back === picked);
  const before = L.summarize(state, at(picked + 1)).things;
  const { rows, finished } = L.taskHistory(state, unit, now, today);
  const stat = (n, text) => h('div', {}, h('dt', {}, text), h('dd', {}, String(n)));

  return [
    h('header', {},
      h('h1', {}, 'Your history'),
      h('p', { class: 'cheer' }, `Things done each ${one}. Pick a bar to look closer.`)),
    h('div', { class: 'units', role: 'group', 'aria-label': 'Show by' }, [['week', 'Weeks'], ['month', 'Months']].map(([u, t]) =>
      h('button', { 'aria-pressed': String(unit === u), 'data-focus': `unit-${u}`, onclick: () => choose(u, 0) }, t))),
    h('div', { class: 'chart', role: 'group', 'aria-label': `Things done each ${one}` }, bars.map((b, i) => {
      const [main, extra] = label(b, i);
      return h('button', {
        'aria-pressed': String(b.back === picked), 'data-focus': `bar-${b.from}`,
        'aria-label': `${name(b)}: ${plural(b.things, 'thing')} done`,
        onclick: () => { picked = b.back; render(); },
      },
        h('span', { class: 'plot' },
          h('b', {}, String(b.things)),
          h('i', { class: b.things ? null : 'none', style: `height:${80 * b.things / top}%` })),
        h('span', { class: 'tick' }, main, h('span', {}, extra)));
    })),
    (page > 0 || bars[0].from > first) && h('div', { class: 'pager' },
      bars[0].from > first && h('button', { 'data-focus': 'earlier', onclick: () => choose(unit, page + 1) }, 'Earlier'),
      page > 0 && h('button', { class: 'later', 'data-focus': 'later', onclick: () => choose(unit, page - 1) }, 'Later')),
    h('section', { 'aria-live': 'polite' },
      h('h2', {}, name(now)),
      before > 0 && now.things > before && h('p', { class: 'cheer' }, `${now.things - before} more than the ${one} before.`),
      h('dl', { class: 'stats' }, stat(now.things, 'Things done'), stat(now.active, 'Active days'), stat(now.whole, 'Whole days')),
      rows.length > 0 && h('ul', { class: 'history' }, rows.map(r => h('li', {},
        h('span', { class: 'words' }, r.task.title),
        h('span', { class: 'tally' }, `${r.done} of ${plural(r.of, r.unit)}`),
        h('div', { class: 'bar', 'aria-hidden': 'true' }, h('i', { style: `width:${100 * r.done / r.of}%` }))))),
      finished.length > 0 && h('p', {}, h('strong', {}, 'One-time to-dos finished: '), finished.map(t => t.title).join(', ')),
      !rows.length && !finished.length && h('p', { class: 'empty' },
        picked ? 'Nothing recorded here.' : 'Check something off and it will show up here.')),
  ];
}

/* ---------- settings ---------- */

function settingsView() {
  const { last } = backupInfo();
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: restore });
  return [
    h('header', {}, h('h1', {}, 'Settings')),
    h('section', {},
      h('label', { class: 'field inline' }, h('span', {}, 'Week starts on'),
        h('select', { onchange: e => { state.weekStart = +e.target.value; commit(); } },
          [[0, 'Sunday'], [1, 'Monday']].map(([v, t]) => h('option', { value: String(v), selected: state.weekStart === v }, t))))),
    h('section', {},
      h('h2', {}, 'Backup'),
      h('p', {}, 'Your to-dos are stored only on this device. Nobody else can see them, and nobody else can recover them. Save a backup now and then, or to move to a new phone.'),
      h('p', { class: 'last-backup' }, last ? `Last backup: ${fmt(last, { month: 'long', day: 'numeric', year: 'numeric' })}` : 'No backup saved from this device yet.'),
      h('div', { class: 'actions' },
        h('button', { onclick: backup }, 'Save a backup'),
        h('button', { onclick: () => file.click() }, 'Restore a backup'), file)),
    h('section', {},
      h('h2', {}, 'Put it on your home screen'),
      h('p', {}, 'iPhone or iPad: open this page in Safari, tap Share, then Add to Home Screen. Do this before adding to-dos, because the home screen app keeps its own list.'),
      h('p', {}, 'Android: open this page in Chrome, tap the menu, then Install app or Add to Home screen.')),
  ];
}

async function backup() {
  const saved = () => { remindIn(30, today); render(); };
  const file = new File([JSON.stringify(state, null, 1)], `starlit-backup-${today}.json`, { type: 'application/json' });
  // Phones: the share sheet can save to Files or Drive. Computers: a normal download.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return saved(); }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(file);
  h('a', { href: url, download: file.name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  saved();
}

async function restore(e) {
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = '';
  let data = null;
  try { data = L.readBackup(JSON.parse(await file.text())); } catch { /* not JSON */ }
  if (!data) return toast('That file isn’t a Starlit backup. Nothing was changed.');
  const old = state;
  state = data;
  remindIn(30); // the file just used is a backup
  commit();
  toast('Backup restored.', 'Undo', () => { state = old; commit(); }, 15000);
}

/* ---------- add and edit ---------- */

let editing = null;
const dayName = d => fmt(L.addDays('2023-01-01', d), { weekday: 'short' }); // that date was a Sunday
const orderedDays = () => L.ALL_DAYS.map(i => (i + state.weekStart) % 7);

function openEditor(task, cadence) {
  editing = task;
  const rule = task ? L.ruleOn(task, today) : { days: L.ALL_DAYS, target: 1 };
  $('#editor-title').textContent = task ? 'Edit to-do' : 'New to-do';
  $('#editor-error').textContent = '';
  form.elements.title.value = task?.title ?? '';
  form.elements.cadence.value = task?.cadence ?? cadence;
  form.elements.repeat.checked = task?.repeat ?? true;
  form.elements.target.value = rule.target;
  $('#days').replaceChildren(...orderedDays().map(d => h('label', {},
    h('input', { type: 'checkbox', name: 'days', value: String(d), checked: rule.days.includes(d) }),
    h('span', {}, dayName(d)))));
  $('#cadence-field').hidden = $('#repeat-field').hidden = !!task;
  $('#delete').hidden = !task;
  syncEditor();
  editor.showModal();
  if (!task) form.elements.title.focus();
}

function syncEditor() {
  const daily = form.elements.cadence.value === 'day', repeat = form.elements.repeat.checked;
  $('#days-field').hidden = !(daily && repeat);
  $('#repeat-label').textContent = daily ? 'Repeat every day' : 'Repeat every week';
  $('#repeat-hint').textContent = repeat ? 'Starts fresh each time' : 'Stays on the list until it’s done';
  $('#target-label').textContent = !repeat ? 'How many times?' : daily ? 'How many times a day?' : 'How many times a week?';
}

form.addEventListener('change', syncEditor);
$('#cancel').addEventListener('click', () => editor.close());
form.addEventListener('submit', e => {
  e.preventDefault();
  const title = form.elements.title.value.trim();
  const daily = form.elements.cadence.value === 'day', repeat = form.elements.repeat.checked;
  const target = +form.elements.target.value;
  const days = daily && repeat ? [...form.querySelectorAll('[name=days]:checked')].map(i => +i.value) : [...L.ALL_DAYS];
  if (!title) return void ($('#editor-error').textContent = 'Give it a name first.');
  if (!days.length) return void ($('#editor-error').textContent = 'Pick at least one day.');
  if (editing) {
    editing.title = title;
    L.setRule(editing, today, days, target);
  } else {
    state.tasks.push({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      title, cadence: daily ? 'day' : 'week', repeat, created: today, archived: null,
      schedule: [{ from: today, days, target }],
    });
    navigator.storage?.persist?.(); // ask the browser not to clear this data
  }
  editor.close();
  commit();
});
$('#delete').addEventListener('click', () => {
  const id = editing.id;
  const set = v => { const t = state.tasks.find(t => t.id === id); if (t) t.archived = v; commit(); };
  editor.close();
  set(today);
  toast('Deleted. What you already did still counts.', 'Undo', () => set(null));
});

/* ---------- celebration ---------- */

function celebrate() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = h('div', { class: 'confetti', 'aria-hidden': 'true' });
  for (let i = 0; i < 36; i++) {
    layer.append(h('i', { style: `left:${Math.random() * 100}%;background:var(--${['gold', 'accent', 'rose'][i % 3]});` +
      `animation-delay:${Math.random() * .5}s;--spin:${Math.random() * 900 - 450}deg` }));
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 3200);
}

/* ---------- drawing and keeping current ---------- */

function render() {
  const focus = document.activeElement?.dataset?.focus;
  const open = !!view.querySelector('details[open]');
  view.replaceChildren(...{ tasks: tasksView, sky: skyView, history: historyView, settings: settingsView }[tab]().filter(Boolean));
  if (open) view.querySelector('details')?.setAttribute('open', '');
  if (focus) view.querySelector(`[data-focus="${focus}"]`)?.focus({ preventScroll: true });
  for (const b of document.querySelectorAll('nav button')) {
    if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
}
$('nav').addEventListener('click', e => {
  if (!e.target.dataset.tab) return;
  tab = e.target.dataset.tab;
  selected = today;
  unit = 'week';
  page = picked = 0;
  render();
  scrollTo(0, 0);
});

function rollOver() {
  if (realToday() === today) return;
  today = selected = realToday();
  render();
}
setInterval(rollOver, 30000);
addEventListener('storage', e => { if (e.key === STORE) { editor.close(); state = load(); render(); } });

const checkForUpdate = () => navigator.serviceWorker?.controller?.postMessage('check-for-update');
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { rollOver(); checkForUpdate(); }
});
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data === 'update-ready') toast('A new version is ready.', 'Refresh', () => location.reload(), 0);
  });
  navigator.serviceWorker.register('sw.js').then(checkForUpdate).catch(console.error);
}

render();

if (DEV) import('./dev.js').then(dev => dev.start({
  now: () => ({ state, today }),
  replace(next) { state = next; },
  // Runs a change to the to-dos or the date, then saves and redraws.
  change(run) {
    const before = completed();
    run();
    today = selected = realToday();
    commit();
    announce(before);
  },
}));
