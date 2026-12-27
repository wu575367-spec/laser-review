const KEY = 'laserReview.v1';

function blankState() {
  return {
    version: 1,
    theme: 'light',
    lessons: {},
    bookmarks: [],
    mcq: {},
    subjective: {},
    fills: {},
    mock: {},
    tasks: {},
    recent: [],
    daily: {},
    settings: { examDate: '2026-12-30', fontSize: 'normal' }
  };
}

function safeParse(text) {
  try { return JSON.parse(text); } catch { return null; }
}

let memory = null;
function storageGet() {
  try { return window.localStorage.getItem(KEY); } catch { return memory; }
}
function storageSet(v) {
  try { window.localStorage.setItem(KEY, v); } catch { memory = v; }
}

const loaded = safeParse(storageGet()) || {};
export const state = Object.assign(blankState(), loaded, {
  lessons: { ...(loaded.lessons || {}) },
  mcq: { ...(loaded.mcq || {}) },
  subjective: { ...(loaded.subjective || {}) },
  fills: { ...(loaded.fills || {}) },
  mock: { ...(loaded.mock || {}) },
  tasks: { ...(loaded.tasks || {}) },
  daily: { ...(loaded.daily || {}) },
  recent: Array.isArray(loaded.recent) ? loaded.recent : [],
  bookmarks: Array.isArray(loaded.bookmarks) ? loaded.bookmarks : [],
  settings: { examDate: '2026-12-30', fontSize: 'normal', ...(loaded.settings || {}) }
});

const listeners = new Set();
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function save() {
  state.updatedAt = Date.now();
  storageSet(JSON.stringify(state));
  listeners.forEach((fn) => fn(state));
}
export function todayKey(d = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
  const o = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${o.year}-${o.month}-${o.day}`;
}
export function touchDaily(kind) {
  const k = todayKey();
  const d = state.daily[k] || { lessons: 0, questions: 0, minutes: 0 };
  if (kind === 'lesson') d.lessons += 1;
  if (kind === 'question') d.questions += 1;
  if (kind === 'minute') d.minutes += 1;
  state.daily[k] = d;
}
export function pushRecent(item) {
  state.recent = [{ ...item, at: Date.now() }, ...state.recent.filter((r) => !(r.type === item.type && r.id === item.id))].slice(0, 12);
}
export function markLesson(id, status) {
  state.lessons[id] = { ...(state.lessons[id] || {}), status, updatedAt: Date.now(), ...(status === 'mastered' ? { masteredAt: Date.now() } : {}) };
  if (status === 'mastered') touchDaily('lesson');
  pushRecent({ type: 'lesson', id });
  save();
}
export function toggleBookmark(id) {
  const i = state.bookmarks.indexOf(id);
  if (i >= 0) state.bookmarks.splice(i, 1); else state.bookmarks.push(id);
  save();
}
export function recordMcq(qid, selected, correct, meta = {}) {
  const prev = state.mcq[qid] || { attempts: 0, correctCount: 0 };
  state.mcq[qid] = {
    ...prev, selected, correct, attempts: prev.attempts + 1,
    correctCount: prev.correctCount + (correct ? 1 : 0),
    lastAt: Date.now(), ...meta
  };
  touchDaily('question');
  save();
}
export function recordSubjective(qid, status, meta = {}) {
  const prev = state.subjective[qid] || { attempts: 0 };
  state.subjective[qid] = { ...prev, status, attempts: prev.attempts + 1, lastAt: Date.now(), ...meta };
  touchDaily('question');
  save();
}
export function recordFill(qid, status) {
  const prev = state.fills[qid] || { attempts: 0 };
  state.fills[qid] = { ...prev, status, attempts: prev.attempts + 1, lastAt: Date.now() };
  touchDaily('question');
  save();
}
export function setTask(id, done) { state.tasks[id] = !!done; save(); }
export function exportState() {
  return JSON.stringify({ app: '激光两书联合复习', exportedAt: new Date().toISOString(), data: state }, null, 2);
}
export function importState(text) {
  const obj = safeParse(text);
  const data = obj?.data && typeof obj.data === 'object' ? obj.data : obj;
  if (!data || typeof data !== 'object' || (!data.lessons && !data.mcq && !data.fills)) throw new Error('文件格式不正确');
  Object.assign(state, blankState(), data, {
    lessons: { ...(data.lessons || {}) }, mcq: { ...(data.mcq || {}) }, subjective: { ...(data.subjective || {}) },
    fills: { ...(data.fills || {}) }, mock: { ...(data.mock || {}) }, tasks: { ...(data.tasks || {}) },
    daily: { ...(data.daily || {}) }, recent: Array.isArray(data.recent) ? data.recent : [],
    bookmarks: Array.isArray(data.bookmarks) ? data.bookmarks : [],
    settings: { examDate: '2026-12-30', fontSize: 'normal', ...(data.settings || {}) }
  });
  save();
}
export function resetState() { Object.assign(state, blankState()); save(); }
export function applyTheme() {
  document.documentElement.dataset.theme = state.theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.font = state.settings.fontSize || 'normal';
}
export function progressStats(content, fills) {
  const total = content.order.length;
  const mastered = Object.values(state.lessons).filter((l) => l.status === 'mastered').length;
  const learning = Object.values(state.lessons).filter((l) => l.status === 'learning' || l.status === 'review').length;
  const mcqVals = Object.values(state.mcq);
  const mcqAttempts = mcqVals.reduce((s, q) => s + (q.attempts || 0), 0);
  const mcqCorrect = mcqVals.reduce((s, q) => s + (q.correctCount || 0), 0);
  const fillVals = Object.values(state.fills);
  const fillKnown = fillVals.filter((f) => f.status === 'known').length;
  const fillReview = fillVals.filter((f) => f.status === 'review').length;
  return {
    total, mastered, learning, percent: total ? Math.round((mastered / total) * 100) : 0,
    mcqAttempts, mcqCorrect, mcqAccuracy: mcqAttempts ? Math.round((mcqCorrect / mcqAttempts) * 100) : 0,
    fillKnown, fillReview, fillSeen: fillKnown + fillReview, fillTotal: fills.total,
    wrongMcq: mcqVals.filter((q) => q.correct === false).length,
    weakLessons: Object.entries(state.lessons).filter(([, l]) => l.status === 'review').length
  };
}
