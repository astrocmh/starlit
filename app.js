import * as L from './logic.js';

const STORE = 'starlit-data';
const $ = s => document.querySelector(s);
const view = $('#view'), editor = $('#editor'), form = editor.querySelector('form');

let today = L.dayKey();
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

/* ---------- to-dos ---------- */

function cheer(done, total, streak) {
  if (selected !== today) return 'Did something and forgot to check it off? Add it here.';
  if (total && done === total) return 'That’s everything for today. Enjoy it.';
  if (done) return total - done === 1 ? 'Just one more to go.' : 'Nicely started. Keep going at your own pace.';
  if (L.dayLevel(state, today)) return 'Today already counts.';
  if (streak > 1) return `One thing today makes it ${streak + 1} days in a row.`;
  if (L.totalDone(state)) return 'A fresh day. Pick one small thing to begin.';
  return 'Pick one small thing to begin.';
}

function taskRow(task) {
  const p = L.progress(state, task, selected);
  const many = p.target > 1;
  const run = L.taskStreak(state, task, today);
  const notes = [
    many && `${p.count} of ${p.target}`,
    !task.repeat && 'One time',
    run > 1 && `${plural(run, task.cadence)} in a row`,
  ].filter(Boolean).join(' · ');

  const press = () => {
    const before = L.dayLevel(state, selected);
    if (p.done && many) return;
    if (p.done) L.uncheck(state, task, selected); else L.checkOff(state, task, selected);
    commit();
    if (!p.done && before < 3 && L.dayLevel(state, selected) === 3 &&
        L.tasksFor(state, 'day', selected).length) celebrate();
  };
  return h('li', { class: p.done ? 'task done' : 'task' },
    h('button', {
      class: 'check', 'data-focus': `check-${task.id}`, onclick: press,
      'aria-pressed': many ? null : String(p.done), 'aria-disabled': many && p.done ? 'true' : null,
    },
      h('span', { class: 'box', 'aria-hidden': 'true', style: `--fill:${100 * p.count / p.target}%` },
        p.done ? '✓' : many ? '+' : ''),
      h('span', { class: 'words' }, h('span', { class: 'title' }, task.title), notes && h('small', {}, notes))),
    many && p.count > 0 && h('button', {
      class: 'quiet', 'data-focus': `less-${task.id}`, 'aria-label': `Take one back: ${task.title}`,
      onclick: () => { L.uncheck(state, task, selected); commit(); },
    }, '−'),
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
  return h('section', {},
    h('div', { class: 'section-head' },
      h('h2', {}, heading),
      tasks.length > 0 && h('span', { class: 'tally' }, `${done} of ${tasks.length}`),
      note && h('span', { class: 'note' }, note)),
    tasks.length > 0 && h('div', { class: 'bar', 'aria-hidden': 'true' }, h('i', { style: `width:${100 * done / tasks.length}%` })),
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
  const { current } = L.streaks(state, today);
  const weekStart = L.weekStartOf(selected, state.weekStart);
  const left = 7 - Math.round((L.parseKey(selected) - L.parseKey(weekStart)) / 864e5);
  const isToday = selected === today;

  return [
    h('header', {},
      h('h1', {}, fmt(selected, { weekday: 'long', month: 'long', day: 'numeric' })),
      h('p', { class: 'cheer' }, cheer(done, daily.length, current)),
      current > 0 && isToday && h('p', { class: 'streak' }, `${current}-day streak`)),
    h('div', { class: 'strip', role: 'group', 'aria-label': 'Last seven days' },
      L.ALL_DAYS.map(i => L.addDays(today, i - 6)).map(k => h('button', {
        'aria-pressed': String(k === selected), 'data-focus': `day-${k}`,
        'aria-label': `${fmt(k, { weekday: 'long', month: 'long', day: 'numeric' })}, ${LEVELS[L.dayLevel(state, k)]}`,
        onclick: () => { selected = k; render(); },
      }, star(k, L.dayLevel(state, k)), h('span', {}, k === today ? 'Today' : fmt(k, { weekday: 'short' }))))),
    !isToday && h('button', { class: 'add', onclick: () => { selected = today; render(); } }, 'Back to today'),
    section('day', isToday ? 'Today' : 'This day', null,
      isToday ? 'No daily to-dos yet. Start with something easy, like making the bed.' : 'Nothing was on the list this day.'),
    section('week', 'This week', isToday && (left === 1 ? 'last day' : `${left} days left`),
      isToday ? 'No weekly to-dos yet. These can be done any day of the week.' : 'Nothing was on the weekly list.'),
  ];
}

/* ---------- sky ---------- */

function skyView() {
  const total = L.totalDone(state);
  const { current, best } = L.streaks(state, today);
  const { next, prev } = L.milestone(total);
  const firstDay = [state.started, ...Object.keys(state.log)].sort()[0];
  const thisWeek = L.weekStartOf(today, state.weekStart);
  let start = L.weekStartOf(firstDay, state.weekStart);
  const oldest = L.addDays(thisWeek, -25 * 7);
  if (start < oldest) start = oldest;
  let end = L.addDays(start, 6 * 7);
  if (end <= thisWeek) end = L.addDays(thisWeek, 7);
  const cells = [], lines = [];
  let i = 0, last = null;
  for (let k = start; k < end; k = L.addDays(k, 1)) {
    const level = L.dayLevel(state, k);
    const cell = star(k, level);
    // Join neighboring days into constellations, one week per row.
    const { x, y } = scatter(k);
    const spot = level ? { x: i % 7 * 40 + 20 + x, y: Math.floor(i / 7) * 40 + 20 + y } : null;
    if (spot && last && i % 7) lines.push(`M${last.x} ${last.y}L${spot.x} ${spot.y}`);
    last = spot;
    i++;
    if (k > today) cell.classList.add('ahead');
    else {
      cell.removeAttribute('aria-hidden');
      cell.setAttribute('role', 'img');
      cell.setAttribute('aria-label', `${fmt(k, { month: 'long', day: 'numeric' })}: ${LEVELS[level]}`);
      cell.title = cell.getAttribute('aria-label');
    }
    if (k === today) cell.classList.add('now');
    cells.push(cell);
  }
  const web = h('div', { class: 'lines', 'aria-hidden': 'true' });
  web.innerHTML = `<svg viewBox="0 0 280 ${i / 7 * 40}"><path d="${lines.join('')}"/></svg>`;
  const stat = (n, label) => h('div', {}, h('dt', {}, label), h('dd', {}, String(n)));
  return [
    h('header', {},
      h('h1', {}, 'Your sky'),
      h('p', { class: 'cheer' }, 'Every day you check something off adds a star. Days in a row join into constellations.')),
    h('dl', { class: 'stats' }, stat(current, 'Day streak'), stat(best, 'Longest streak'), stat(total, 'Things done')),
    h('p', { class: 'milestone' }, `${next - total} more to reach ${next} things done`),
    h('div', { class: 'bar', 'aria-hidden': 'true' }, h('i', { style: `width:${100 * (total - prev) / (next - prev)}%` })),
    h('div', { class: 'sky-days', 'aria-hidden': 'true' }, orderedDays().map(d => h('span', {}, dayName(d)))),
    h('div', { class: 'sky' }, web, cells),
    h('div', { class: 'legend' }, [[1, 'Started'], [2, 'Half'], [3, 'Whole day']].map(([l, t]) =>
      h('span', {}, star(today, l), t))),
  ];
}

/* ---------- settings ---------- */

function settingsView() {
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
  const file = new File([JSON.stringify(state, null, 1)], `starlit-backup-${today}.json`, { type: 'application/json' });
  // Phones: the share sheet can save to Files or Drive. Computers: a normal download.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(file);
  h('a', { href: url, download: file.name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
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
  view.replaceChildren(...{ tasks: tasksView, sky: skyView, settings: settingsView }[tab]().filter(Boolean));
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
  render();
  scrollTo(0, 0);
});

function rollOver() {
  if (L.dayKey() === today) return;
  today = selected = L.dayKey();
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
