// Test mode: open the app with ?dev at the end of the address.
// Adds a bar for moving through time, using pretend to-dos kept apart from real ones.
import * as L from './logic.js';

const DAYS = 'starlit-dev-days';
const EFFORT = { all: 1, most: .8, some: .45, none: 0 };

export function start(app) {
  const bar = document.createElement('div');
  bar.className = 'dev';
  bar.innerHTML = `
    <div><strong>Test mode</strong> <span id="dev-date"></span></div>
    <div>
      <button data-skip="1">+1 day</button>
      <button data-skip="7">+1 week</button>
      <button data-skip="30">+30 days</button>
      <button id="dev-play">Play</button>
    </div>
    <div>
      <label>Check off <select id="dev-effort">
        <option value="all">everything</option>
        <option value="most" selected>most things</option>
        <option value="some">about half</option>
        <option value="none">nothing (I’ll do it)</option>
      </select></label>
      <button id="dev-reset">Start over</button>
      <a href="./">Exit</a>
    </div>`;
  document.body.prepend(bar);
  const $ = s => bar.querySelector(s);

  const showDate = () => {
    const { state, today } = app.now();
    const days = Math.round((L.parseKey(today) - L.parseKey(state.started)) / 864e5) + 1;
    $('#dev-date').textContent = `Day ${days} · ${L.parseKey(today).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
  };

  // Pretends to use the app on day k.
  function live(state, k) {
    const chance = EFFORT[$('#dev-effort').value];
    if (!chance) return;
    for (const t of L.tasksFor(state, 'day', k)) {
      if (Math.random() < chance) while (L.checkOff(state, t, k));
    }
    const lastDay = k === L.addDays(L.weekStartOf(k, state.weekStart), 6);
    for (const t of L.tasksFor(state, 'week', k)) {
      if (Math.random() < chance / 2) L.checkOff(state, t, k);
      if (lastDay && Math.random() < chance) while (L.checkOff(state, t, k));
    }
  }

  function skip(days) {
    app.change(() => {
      const { state, today } = app.now();
      for (let i = 0; i < days; i++) live(state, L.addDays(today, i));
      localStorage.setItem(DAYS, (Number(localStorage.getItem(DAYS)) || 0) + days);
    });
    showDate();
  }

  function reset() {
    app.change(() => {
      localStorage.removeItem(DAYS);
      localStorage.removeItem('starlit-dev-backup');
      const today = L.dayKey(), state = L.newState(today, app.now().state.weekStart);
      const add = (title, cadence, target = 1, days = L.ALL_DAYS) => state.tasks.push({
        id: `sample${state.tasks.length}`, title, cadence, repeat: true, created: today, archived: null,
        schedule: [{ from: today, days: [...days], target }],
      });
      add('Stretch for ten minutes', 'day');
      add('Drink water', 'day', 4);
      add('Practice piano', 'day', 1, [1, 2, 3, 4, 5]);
      add('Go for a walk', 'week', 3);
      add('Water the plants', 'week');
      app.replace(state);
    });
    showDate();
  }

  let timer = null;
  const stop = () => { clearInterval(timer); timer = null; $('#dev-play').textContent = 'Play'; };
  $('#dev-play').addEventListener('click', () => {
    if (timer) return stop();
    timer = setInterval(() => skip(1), 500);
    $('#dev-play').textContent = 'Pause';
  });
  bar.addEventListener('click', e => { if (e.target.dataset.skip) skip(Number(e.target.dataset.skip)); });
  $('#dev-reset').addEventListener('click', () => { stop(); reset(); });

  if (app.now().state.tasks.length) showDate(); else reset();
}
