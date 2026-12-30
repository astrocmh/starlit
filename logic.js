// Pure rules: dates, what is due, what is done, streaks. No screen code in here.
//
// A task:  { id, title, cadence: 'day'|'week', repeat, created, archived, schedule }
// schedule is a history of { from, days, target }. Editing a task adds an entry
// rather than changing old ones, so an edit can never break a past streak.
// The log: { '2026-01-31': { taskId: timesDone } }

export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

export function dayKey(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
// Noon avoids daylight-saving surprises.
export function parseKey(k) {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}
export function addDays(k, n) {
  const d = parseKey(k);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}
export function weekStartOf(k, weekStart) {
  return addDays(k, -((parseKey(k).getDay() - weekStart + 7) % 7));
}

export function newState(today, weekStart = 0) {
  return { version: 1, started: today, weekStart, tasks: [], log: {} };
}

export function ruleOn(task, k) {
  let rule = task.schedule[0];
  for (const r of task.schedule) if (r.from <= k) rule = r;
  return rule;
}

export function setRule(task, today, days, target) {
  const last = task.schedule[task.schedule.length - 1];
  if (last.from === today) Object.assign(last, { days, target });
  else task.schedule.push({ from: today, days, target });
}

const timesOn = (state, id, k) => state.log[k]?.[id] || 0;

// The logged days that count toward this task when looking at day k.
function daysThatCount(state, task, k) {
  if (!task.repeat) return Object.keys(state.log).filter(d => timesOn(state, task.id, d)).sort();
  if (task.cadence === 'day') return [k];
  const start = weekStartOf(k, state.weekStart);
  return ALL_DAYS.map(i => addDays(start, i));
}

export function progress(state, task, k) {
  const ruleDay = task.repeat && task.cadence === 'week'
    ? addDays(weekStartOf(k, state.weekStart), 6) : k;
  const target = ruleOn(task, ruleDay).target;
  const count = daysThatCount(state, task, k).reduce((n, d) => n + timesOn(state, task.id, d), 0);
  return { count: Math.min(count, target), target, done: count >= target };
}

const existsOn = (task, k) => task.created <= k && (!task.archived || k < task.archived);

const scheduledDaily = (task, k) =>
  task.cadence === 'day' && task.repeat && existsOn(task, k) &&
  ruleOn(task, k).days.includes(parseKey(k).getDay());

export function isVisible(state, task, k) {
  const week = d => weekStartOf(d, state.weekStart);
  if (task.archived && k >= task.archived) return false;
  if (task.repeat) {
    return task.cadence === 'day' ? scheduledDaily(task, k) : week(task.created) <= week(k);
  }
  // One-time tasks stay on the list until done, then show only where they were finished.
  const logged = daysThatCount(state, task, k);
  if (progress(state, task, k).done) {
    const doneOn = logged[logged.length - 1];
    return task.cadence === 'day' ? doneOn === k : week(doneOn) === week(k);
  }
  return task.cadence === 'day' ? task.created <= k : week(task.created) <= week(k);
}

export function tasksFor(state, cadence, k) {
  return state.tasks.filter(t => t.cadence === cadence && isVisible(state, t, k));
}

export function checkOff(state, task, k) {
  if (progress(state, task, k).done) return false;
  (state.log[k] ??= {})[task.id] = timesOn(state, task.id, k) + 1;
  return true;
}

export function uncheck(state, task, k) {
  const logged = daysThatCount(state, task, k).filter(d => timesOn(state, task.id, d));
  const d = logged.includes(k) ? k : logged[logged.length - 1];
  if (!d) return false;
  if (--state.log[d][task.id] <= 0) delete state.log[d][task.id];
  if (!Object.keys(state.log[d]).length) delete state.log[d];
  return true;
}

const totalOn = (state, k) => Object.values(state.log[k] || {}).reduce((a, b) => a + b, 0);
export const totalDone = state => Object.keys(state.log).reduce((n, k) => n + totalOn(state, k), 0);

// 0 nothing yet, 1 started, 2 at least half, 3 the whole day
export function dayLevel(state, k) {
  const n = totalOn(state, k);
  if (!n) return 0;
  const daily = tasksFor(state, 'day', k);
  if (!daily.length) return Math.min(3, n);
  const done = daily.filter(t => progress(state, t, k).done).length;
  if (done === daily.length) return 3;
  return done * 2 >= daily.length ? 2 : 1;
}

// Any one thing checked off keeps the streak. Days with nothing scheduled don't
// break it (up to 6 in a row), and today never counts against you until it is over.
export function streaks(state, today) {
  const first = Object.keys(state.log).sort()[0];
  let current = 0, best = 0, blank = 0;
  if (first) for (let k = first; k <= today; k = addDays(k, 1)) {
    if (totalOn(state, k)) {
      blank = 0;
      best = Math.max(best, ++current);
    } else if (k < today && (state.tasks.some(t => scheduledDaily(t, k)) || ++blank > 6)) {
      current = 0;
    }
  }
  return { current, best };
}

export function taskStreak(state, task, today) {
  if (!task.repeat) return 0;
  const weekly = task.cadence === 'week';
  const thisPeriod = weekly ? weekStartOf(today, state.weekStart) : today;
  let run = 0;
  for (let k = weekly ? weekStartOf(task.created, state.weekStart) : task.created;
       k <= thisPeriod; k = addDays(k, weekly ? 7 : 1)) {
    if (!weekly && !scheduledDaily(task, k)) continue;
    if (progress(state, task, k).done) run++;
    else if (k < thisPeriod) run = 0;
  }
  return run;
}

const MILESTONES = [10, 25, 50, 100, 200, 350, 500, 750, 1000];
export function milestone(total) {
  const next = MILESTONES.find(m => m > total) ?? (Math.floor(total / 500) + 1) * 500;
  const prev = [...MILESTONES].reverse().find(m => m <= total) ?? 0;
  return { next, prev: total >= 1000 ? next - 500 : prev };
}

// Checks a backup file before it replaces anything. Returns clean data or null.
export function readBackup(raw) {
  const isDay = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && dayKey(parseKey(s)) === s;
  const isCount = n => Number.isInteger(n) && n > 0 && n < 1000;
  const okRule = r => r && isDay(r.from) && isCount(r.target) &&
    Array.isArray(r.days) && r.days.every(d => ALL_DAYS.includes(d));
  const okTask = t => t && typeof t.id === 'string' && typeof t.title === 'string' &&
    ['day', 'week'].includes(t.cadence) && typeof t.repeat === 'boolean' && isDay(t.created) &&
    (t.archived == null || isDay(t.archived)) &&
    Array.isArray(t.schedule) && t.schedule.length > 0 && t.schedule.every(okRule);
  const okLog = l => l && typeof l === 'object' && !Array.isArray(l) && Object.entries(l).every(([k, v]) =>
    isDay(k) && v && typeof v === 'object' && Object.values(v).every(isCount));
  if (!raw || raw.version !== 1 || !isDay(raw.started) || ![0, 1].includes(raw.weekStart) ||
      !Array.isArray(raw.tasks) || !raw.tasks.every(okTask) || !okLog(raw.log)) return null;
  const { version, started, weekStart, tasks, log } = raw;
  return { version, started, weekStart, tasks, log };
}
