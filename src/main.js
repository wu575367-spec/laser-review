import 'katex/dist/katex.min.css';
import './styles.css';
import content from './generated/content.json';
import practice from './generated/practice.json';
import fills from './generated/fills.json';
import { icon, stars } from './icons.js';
import {
  state, save, markLesson, toggleBookmark, recordMcq, recordSubjective, recordFill, setTask,
  exportState, importState, resetState, applyTheme, progressStats, pushRecent, subscribe, todayKey
} from './store.js';
import { EXAM_DATE, planTasks, examStatus, currentPlanTask, daysUntilExam } from './plan.js';
import { mountLab } from './labs.js';
import { diagramHtml } from './diagrams.js';
import { richText, plainText, renderDisplay, hydrateMath } from './rich.js';

const app = document.getElementById('app');
const ui = {
  sidebarOpen: false,
  searchOpen: false,
  searchQuery: '',
  learnFilter: 'all',
  formulaQuery: '',
  fill: { group: 0, filter: 'all', index: 0, revealed: false },
  practiceGroup: {},
  mockTimer: null,
  paperDraft: {},
  activeLessonObserver: null,
  lastRouteKey: ''
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const qs = (sel, root = document) => root.querySelector(sel);
const qsa = (sel, root = document) => [...root.querySelectorAll(sel)];
const moduleOf = (id) => content.modules.find((m) => m.id === id);
const lessonOf = (id) => content.lessons[id];
const fillQuestion = (id) => fills.groups.flatMap((g) => g.questions).find((q) => q.id === id);
const allSpecialQuestions = () => practice.specials.flatMap((s) => s.groups.flatMap((g) => g.questions));
const allPaperQuestions = () => practice.papers.flatMap((p) => p.sections.flatMap((s) => s.questions));
const questionById = (id) => [...allSpecialQuestions(), ...allPaperQuestions()].find((q) => q.id === id);
const moduleAccent = (id) => moduleOf(id)?.accent || 'var(--primary)';
const moduleSoft = (id) => moduleOf(id)?.soft || 'var(--primary-soft)';

function toast(message) {
  const t = qs('#toast');
  if (!t) return;
  t.textContent = message;
  t.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => t.classList.remove('show'), 2200);
}
function navigate(hash) {
  if (location.hash === hash) renderRoute();
  else location.hash = hash;
}
function closeSidebar() {
  ui.sidebarOpen = false;
  qs('#sidebar')?.classList.remove('open');
  qs('#scrim')?.classList.remove('show');
}
function openSidebar() {
  ui.sidebarOpen = true;
  qs('#sidebar')?.classList.add('open');
  qs('#scrim')?.classList.add('show');
}
function parseRoute() {
  const raw = location.hash.replace(/^#\/?/, '') || 'home';
  const [pathPart, queryPart = ''] = raw.split('?');
  const parts = pathPart.split('/').filter(Boolean);
  return { path: parts.join('/'), parts, query: Object.fromEntries(new URLSearchParams(queryPart)) };
}
function statusOf(id) { return state.lessons[id]?.status || 'new'; }
function statusLabel(s) { return ({ new: '未开始', learning: '学习中', mastered: '已掌握', review: '待复习' })[s] || '未开始'; }
function continueLesson() {
  const recent = state.recent.find((r) => r.type === 'lesson' && content.lessons[r.id]);
  return recent?.id || content.order.find((id) => statusOf(id) !== 'mastered') || content.order[0] || 'p01';
}
function setTitle(title, crumb = '') {
  document.title = `${title} · 激光两书联合复习`;
  const el = qs('#topbarTitle');
  if (el) el.innerHTML = crumb ? `<span class="topbar-crumb">${esc(crumb)} / </span>${esc(title)}` : esc(title);
}

function brandSvg(size = 26) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M4 24 18 7" stroke="white" stroke-width="2" stroke-linecap="round" opacity=".55"/><path d="M5 22 21 4" stroke="white" stroke-width="2.3" stroke-linecap="round"/><path d="M8 27 26 12" stroke="#7ce7ff" stroke-width="2" stroke-linecap="round" opacity=".9"/><circle cx="22" cy="7" r="3.2" fill="#ff8db4"/><circle cx="7" cy="25" r="2" fill="#7ce7ff"/></svg>`;
}
function heroBeamSvg() {
  return `<svg viewBox="0 0 360 80" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="beamA" x1="0" x2="1"><stop stop-color="#5ee7ff" stop-opacity=".1"/><stop offset=".55" stop-color="#7ee6ff"/><stop offset="1" stop-color="#ff86b2"/></linearGradient><linearGradient id="beamB" x1="0" x2="1"><stop stop-color="#899dff" stop-opacity=".05"/><stop offset="1" stop-color="#899dff" stop-opacity=".75"/></linearGradient></defs><g opacity=".9"><path d="M-10 55 C 80 50, 150 22, 380 34" stroke="url(#beamA)" stroke-width="2" fill="none"/><path d="M-10 61 C 90 57, 170 29, 380 38" stroke="url(#beamB)" stroke-width="6" fill="none" opacity=".38"/><path d="M-10 48 C 100 42, 180 14, 380 28" stroke="url(#beamB)" stroke-width="1.3" fill="none"/><circle cx="265" cy="34" r="3" fill="#bdf3ff"/><circle cx="300" cy="35" r="2" fill="#ffb0ce"/><circle cx="330" cy="36" r="1.5" fill="#fff"/></g></svg>`;
}

function renderShell() {
  const nav = (href, key, label, ic, extra = '') => `<a class="nav-link" data-nav="${key}" href="${href}">${icon(ic, 19)}<span>${label}</span>${extra}</a>`;
  app.innerHTML = `
    <a class="skip-link" href="#view">跳到主要内容</a>
    <aside class="sidebar" id="sidebar" aria-label="主导航">
      <a class="brand" href="#/home" aria-label="激光复习站首页">
        <span class="brand-mark">${brandSvg(25)}</span>
        <span><span class="brand-name">激光复习站</span><span class="brand-sub">原理 × 技术 · 3 天冲刺</span></span>
      </a>
      <button class="sidebar-search" id="sidebarSearch" type="button">${icon('search', 18)}<span>搜索知识点 / 公式</span><kbd>/</kbd></button>
      <div class="nav-group">
        <div class="nav-label">学习</div>
        ${nav('#/home', 'home', '首页 · 今日计划', 'home')}
        ${nav('#/learn', 'learn', '学习地图', 'book', `<span class="nav-count">${content.stats.lessons}</span>`)}
        ${nav('#/formulas', 'formulas', '公式速查', 'sigma')}
        ${nav('#/plan', 'plan', '3 天冲刺路线', 'target')}
      </div>
      <div class="nav-group">
        <div class="nav-label">训练</div>
        ${nav('#/practice', 'practice', '专项与综合卷', 'dumbbell', `<span class="nav-count">8</span>`)}
        ${nav('#/fills', 'fills', '填空题库', 'layers', `<span class="nav-count">240</span>`)}
        ${nav('#/mistakes', 'mistakes', '错题本与数据', 'notebook')}
      </div>
      <div class="nav-group">
        <div class="nav-label">更多</div>
        ${nav('#/about', 'about', '资料与使用说明', 'info')}
      </div>
      <div class="sidebar-spacer"></div>
      <div class="side-progress">
        <div class="side-progress-top"><span>课程掌握进度</span><strong id="sideProgressText">0%</strong></div>
        <div class="progress"><i id="sideProgressBar"></i></div>
        <small id="sideProgressNote">先学零基础预备课，再冲 ★★★ 主线。</small>
      </div>
      <div class="side-foot"><small>所有进度只保存在本机</small><button class="theme-btn" id="sideThemeBtn" type="button" aria-label="切换深浅色">${icon('bulb', 18)}</button></div>
    </aside>
    <div class="scrim" id="scrim"></div>
    <div class="read-progress"><i id="readBar"></i></div>
    <div class="main-wrap">
      <header class="topbar">
        <button class="top-icon-btn menu-btn" id="menuBtn" type="button" aria-label="打开导航">${icon('menu', 21)}</button>
        <div class="topbar-title" id="topbarTitle"></div>
        <div class="topbar-actions">
          <button class="top-icon-btn" id="topSearch" type="button" aria-label="搜索">${icon('search', 20)}</button>
          <button class="top-icon-btn" id="topTheme" type="button" aria-label="切换深浅色">${icon('bulb', 20)}</button>
        </div>
      </header>
      <main class="view" id="view" tabindex="-1"></main>
    </div>
    <nav class="bottom-nav" aria-label="快捷导航">
      <a class="bottom-link" data-nav="home" href="#/home">${icon('home', 21)}<span>首页</span></a>
      <a class="bottom-link" data-nav="learn" href="#/learn">${icon('book', 21)}<span>学习</span></a>
      <a class="bottom-link" data-nav="practice" href="#/practice">${icon('dumbbell', 21)}<span>刷题</span></a>
      <a class="bottom-link" data-nav="fills" href="#/fills">${icon('layers', 21)}<span>填空</span></a>
      <a class="bottom-link" data-nav="mistakes" href="#/mistakes">${icon('notebook', 21)}<span>错题</span></a>
    </nav>
    <div class="search-overlay" id="searchOverlay" role="dialog" aria-modal="true" aria-label="搜索知识点和公式">
      <div class="search-modal">
        <div class="search-modal-head">${icon('search', 20)}<input id="searchInput" type="search" placeholder="搜索：高斯光束、烧孔、调 Q、相位匹配……" autocomplete="off"><button class="icon-btn" id="searchClose" type="button" aria-label="关闭搜索">${icon('close', 18)}</button></div>
        <div class="search-results" id="searchResults"></div>
      </div>
    </div>
    <div class="toast" id="toast" role="status" aria-live="polite"></div>`;
  qs('#menuBtn').addEventListener('click', openSidebar);
  qs('#scrim').addEventListener('click', closeSidebar);
  qs('#topSearch').addEventListener('click', openSearch);
  qs('#sidebarSearch').addEventListener('click', openSearch);
  qs('#topTheme').addEventListener('click', toggleTheme);
  qs('#sideThemeBtn').addEventListener('click', toggleTheme);
  qs('#searchClose').addEventListener('click', closeSearch);
  qs('#searchOverlay').addEventListener('click', (e) => { if (e.target.id === 'searchOverlay') closeSearch(); });
  qs('#searchInput').addEventListener('input', (e) => { ui.searchQuery = e.target.value; updateSearchResults(); });
  qs('#searchResults').addEventListener('click', (e) => { if (e.target.closest('a')) closeSearch(); });
  document.addEventListener('keydown', onGlobalKey);
  window.addEventListener('scroll', updateReadingProgress, { passive: true });
  window.addEventListener('resize', updateReadingProgress, { passive: true });
  subscribe(() => updateChrome());
}
function toggleTheme() {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  applyTheme(); save();
  toast(state.theme === 'dark' ? '已切换为夜间模式' : '已切换为浅色模式');
}
function updateChrome() {
  const stats = progressStats(content, fills);
  const t = qs('#sideProgressText'), b = qs('#sideProgressBar'), n = qs('#sideProgressNote');
  if (t) t.textContent = `${stats.percent}%`;
  if (b) b.style.width = `${stats.percent}%`;
  if (n) n.textContent = `已掌握 ${stats.mastered} / ${stats.total} 节 · 错题 ${stats.wrongMcq} 道 · 填空待复习 ${stats.fillReview} 题`;
}
function markActiveNav(active) {
  qsa('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === active));
}

function updateReadingProgress() {
  const bar = qs('#readBar');
  if (!bar) return;
  const article = qs('.lesson-article');
  if (!article) { bar.style.width = '0'; return; }
  const rect = article.getBoundingClientRect();
  const total = rect.height - window.innerHeight * 0.55;
  const done = Math.max(0, Math.min(1, (window.innerHeight * 0.35 - rect.top) / Math.max(total, 1)));
  bar.style.width = `${Math.round(done * 100)}%`;
}

/* ---------- home ---------- */
function moduleCard(m, stats) {
  const ids = m.lessons || [];
  const done = ids.filter((id) => statusOf(id) === 'mastered').length;
  const pct = ids.length ? Math.round(done / ids.length * 100) : 0;
  return `<a class="card module-card" href="#/lesson/${ids[0] || 'p01'}" style="--accent:${m.accent};--soft:${m.soft}">
    <div class="module-top"><span class="module-icon">${icon(m.icon, 21)}</span><div><div class="code">${esc(m.code)}</div><h3>${esc(m.title)}</h3></div></div>
    <p>${esc(m.description)}</p>
    <div class="module-meta"><span>${ids.length} 节 · 已掌握 ${done}/${ids.length}</span><span class="go">进入模块 ${icon('arrow-right', 14)}</span></div>
    <div class="progress"><i style="width:${pct}%;background:${m.accent}"></i></div>
  </a>`;
}
function renderHome() {
  setTitle('首页');
  markActiveNav('home');
  const stats = progressStats(content, fills);
  const st = examStatus();
  const today = currentPlanTask();
  const continueId = continueLesson();
  const continueLessonData = lessonOf(continueId);
  const firstCore = content.order.find((id) => lessonOf(id)?.priority === 'core' && statusOf(id) !== 'mastered') || content.order[0];
  const todayDone = state.tasks[today.id];
  const weak = stats.weakLessons + stats.wrongMcq + stats.fillReview;
  return `
    <section class="hero">
      <div class="hero-grid">
        <div class="hero-copy">
          <span class="eyebrow on-dark">${icon('sparkles', 15)} 2026 · 激光原理 × 激光技术</span>
          <h1>把两本书，<br><em>读成一条线。</em></h1>
          <p class="hero-lead">零基础也能跟上的 3 天冲刺复习站。先用直觉看懂物理图像，再用公式拿下计算题；每个知识点都配例题、工程应用和自测。</p>
          <div class="hero-actions">
            <a class="btn btn-light btn-lg" href="#/lesson/${firstCore}">${icon('play', 18)} ${stats.learning || stats.mastered ? '继续学习' : '从零基础开始'}</a>
            <a class="btn btn-glass btn-lg" href="#/plan">${icon('target', 18)} 查看 3 天冲刺路线</a>
          </div>
          <div class="hero-meta">
            <div><strong>${content.stats.lessons}</strong><span>节互动精讲</span></div>
            <div><strong>${content.stats.formulas}</strong><span>张公式卡</span></div>
            <div><strong>240</strong><span>道填空</span></div>
            <div><strong>2</strong><span>套综合卷</span></div>
          </div>
        </div>
        <div class="hero-side">
          <div class="countdown-card">
            <div class="small-label">距离 12 月 30 日考试</div>
            <div class="countdown-big"><strong>${st.days > 0 ? st.days : '0'}</strong><span>${st.days > 0 ? '天' : ''}</span></div>
            <p>${esc(st.label)} · ${esc(st.note)}</p>
          </div>
          <div class="hero-beam">${heroBeamSvg()}</div>
          <a class="hero-today" href="#/plan"><span class="dot"></span><span>${todayDone ? '今天任务已打勾 · 可继续回炉' : `今晚先学：${esc(today.title)}`}</span></a>
        </div>
      </div>
    </section>

    <div class="home-section today-grid">
      <section class="card today-card">
        <div class="eyebrow">${icon('target', 14)} 今天先学什么</div>
        <h3>${esc(today.title)}</h3>
        <p>${esc(today.detail)}</p>
        <div class="today-tags">
          <span class="chip amber">${icon('clock', 13)} ${esc(today.slot)}</span>
          <span class="chip">${today.lessons.length ? `${today.lessons.length} 节精讲` : '回炉复盘'}</span>
          <span class="chip primary">${esc(today.practiceLabel)}</span>
        </div>
        <div class="today-actions">
          <a class="btn btn-primary" href="${today.lessons.length ? `#/lesson/${today.lessons[0]}` : '#/mistakes'}">${icon('play', 17)} ${todayDone ? '再学一遍' : '开始今晚任务'}</a>
          <a class="btn btn-ghost" href="#/plan">看完整计划 ${icon('arrow-right', 15)}</a>
        </div>
      </section>
      <section class="card overview-card">
        <div class="overview-ring-row">
          <div class="ring" style="--p:${stats.percent}"><div class="ring-inner"><strong>${stats.percent}%</strong><small>课程掌握</small></div></div>
          <div><h3>${stats.mastered ? '已经点亮第一束光' : '从 0 开始，也来得及'}</h3><p>${stats.mastered ? `已掌握 ${stats.mastered} / ${stats.total} 节。保持“看懂 → 例题 → 自测”的节奏。` : '先把零基础预备课学完，再进入 ★★★ 主线。'}</p></div>
        </div>
        <div class="mini-stats">
          <div class="mini-stat"><strong>${stats.mcqAccuracy || '—'}${stats.mcqAttempts ? '%' : ''}</strong><span>选择题正确率</span></div>
          <div class="mini-stat"><strong>${stats.fillKnown}/${fills.total}</strong><span>填空已掌握</span></div>
          <div class="mini-stat"><strong>${weak}</strong><span>待回炉项</span></div>
        </div>
        <a class="btn btn-soft btn-block" href="#/lesson/${continueId}">${icon('book', 17)} 接着学：${esc(continueLessonData?.title || '零基础预备')}</a>
      </section>
    </div>

    <div class="section-head"><div><h2>两条路线，按你的时间选</h2><p>时间紧就先抓 ★★★ 主线；想稳一点就按完整地图走。</p></div></div>
    <div class="route-grid">
      <a class="card route-card" href="#/learn?filter=core">
        <span class="route-icon core">${icon('zap', 22)}</span>
        <div><h3>考前保命主线</h3><p>零基础预备 + 标为“必读/核心”的课程。先拿住三种辐射、稳定腔、高斯光束、增益饱和、调 Q、锁模、调制、光纤这些大头。</p><span class="link-text">打开核心路线 ${icon('arrow-right', 14)}</span></div>
      </a>
      <a class="card route-card" href="#/learn?filter=all">
        <span class="route-icon full">${icon('layers', 22)}</span>
        <div><h3>完整知识地图</h3><p>覆盖四份资料的 ${content.stats.lessons} 节精讲：从光子到半导体激光器，所有 ★/★★/★★★ 知识点都在一条因果链上。</p><span class="link-text">查看全部课程 ${icon('arrow-right', 14)}</span></div>
      </a>
    </div>

    <div class="section-head"><div><h2>六个模块，一条主线</h2><p>从“为什么会发光”一路走到“怎样控制光、把光送到远方”。</p></div><a href="#/learn">完整学习地图 ${icon('arrow-right', 14)}</a></div>
    <div class="module-grid">${content.modules.map((m) => moduleCard(m, stats)).join('')}</div>

    <div class="section-head"><div><h2>别只“看懂了”：用四步闭环</h2><p>每个知识点都这样过一遍，考场上才写得出来。</p></div></div>
    <div class="steps-grid">
      <div class="step-card"><span class="step-num">1</span><h4>先建直觉</h4><p>用类比和图景说清“发生了什么”，不背空话。</p></div>
      <div class="step-card"><span class="step-num">2</span><h4>拆公式</h4><p>每个符号、单位、适用条件都讲清，知道何时不能用。</p></div>
      <div class="step-card"><span class="step-num">3</span><h4>做例题</h4><p>先遮答案自己写，再对照思路、步骤和检查。</p></div>
      <div class="step-card"><span class="step-num">4</span><h4>回炉错题</h4><p>错题自动进错题本；第二天只做不会的。</p></div>
    </div>
    <p class="small muted" style="margin-top:18px">资料依据：《激光原理（第7版）》周炳琨等；《激光技术（第三版）》蓝信钜等，以及你提供的四份联合复习资料。本站为学习整理，具体考试口径以任课教师为准。</p>`;
}

/* ---------- learn map ---------- */
function filterLesson(id, filter) {
  const l = lessonOf(id), s = statusOf(id);
  if (filter === 'core') return l.priority === 'core';
  if (filter === 'must') return l.stars >= 3;
  if (filter === 'todo') return s !== 'mastered';
  if (filter === 'mastered') return s === 'mastered';
  if (filter === 'review') return s === 'review';
  return true;
}
function renderLearn(route) {
  setTitle('学习地图');
  markActiveNav('learn');
  if (route.query.filter && ['all', 'core', 'must', 'todo', 'mastered', 'review'].includes(route.query.filter)) ui.learnFilter = route.query.filter;
  const filter = ui.learnFilter;
  const filters = [['all', '全部课程'], ['core', '零基础必读'], ['must', '只看 ★★★'], ['todo', '还没掌握'], ['review', '待复习'], ['mastered', '已掌握']];
  const stats = progressStats(content, fills);
  return `<div class="page-head"><div class="eyebrow">${icon('book', 14)} 学习地图</div><h1>从零基础到完整主线</h1><p>${content.stats.lessons} 节精讲 · 预计 ${Math.round(content.stats.minutes / 60)} 小时。点任意一节开始；每节都有直觉、公式、例题、应用和自测。</p></div>
    <div class="filter-bar">${filters.map(([k, v]) => `<button class="filter-chip ${filter === k ? 'active' : ''}" data-learn-filter="${k}" type="button">${v}</button>`).join('')}<span class="small muted" style="margin-left:auto">已掌握 ${stats.mastered}/${stats.total}</span></div>
    <div id="learnMap">${content.modules.map((m) => {
      const ids = (m.lessons || []).filter((id) => filterLesson(id, filter));
      if (!ids.length) return '';
      const allIds = m.lessons || [];
      const done = allIds.filter((id) => statusOf(id) === 'mastered').length;
      const pct = allIds.length ? Math.round(done / allIds.length * 100) : 0;
      return `<section class="map-module" id="module-${m.id}">
        <div class="map-module-head"><span class="module-icon" style="--accent:${m.accent};--soft:${m.soft}">${icon(m.icon, 23)}</span><div><h2>${esc(m.title)}</h2><p>${esc(m.subtitle)}</p></div><div class="map-progress"><span>${done}/${allIds.length} 已掌握</span><div class="progress"><i style="width:${pct}%;background:${m.accent}"></i></div></div></div>
        <div class="lesson-list">${ids.map((id) => {
          const l = lessonOf(id), s = statusOf(id);
          return `<a class="lesson-row ${s}" href="#/lesson/${id}"><span class="lesson-seq">${String(l.seq).padStart(2, '0')}</span><div class="lesson-row-main"><div class="lesson-row-title"><span>${esc(l.title)}</span>${l.priority === 'core' ? '<span class="chip rose">必读</span>' : ''}${stars(l.stars)}</div><div class="lesson-row-sub">${esc(l.subtitle)}</div></div><div class="lesson-row-side"><span class="status-dot ${s}"></span><span>${statusLabel(s)}</span><span>${l.minutes}′</span>${icon('chevron-right', 16)}</div></a>`;
        }).join('')}</div></section>`;
    }).join('') || '<div class="empty-state"><strong>这个筛选下暂时没有课程</strong>换一个筛选条件试试。</div>'}</div>`;
}

/* ---------- lesson ---------- */
function renderLesson(id) {
  const l = lessonOf(id);
  if (!l) return renderNotFound('没有找到这节课');
  const m = moduleOf(l.module);
  setTitle(l.title, m.title);
  markActiveNav('learn');
  if (!state.lessons[id]) {
    state.lessons[id] = { status: 'learning', updatedAt: Date.now() };
    pushRecent({ type: 'lesson', id }); save();
  }
  const s = statusOf(id);
  const bookmarked = state.bookmarks.includes(id);
  const prereq = l.prerequisites.map((pid) => lessonOf(pid)).filter(Boolean);
  return `<div class="lesson-top"><a href="#/learn">${icon('arrow-left', 15)} 学习地图</a><span>/</span><span style="color:${m.accent}">${esc(m.title)}</span><span>/</span><span>第 ${l.seq} 节</span></div>
    <header class="card lesson-hero"><div class="lesson-hero-inner">
      <div class="lesson-meta"><span class="chip" style="color:${m.accent};background:${m.soft};border-color:transparent">${icon(m.icon, 14)} ${esc(m.code)}</span>${stars(l.stars)}<span class="chip">${icon('clock', 13)} ${l.minutes} 分钟</span>${l.priority === 'core' ? '<span class="chip rose">零基础必读</span>' : l.priority === 'extend' ? '<span class="chip">了解即可</span>' : ''}${l.tags.map((t) => `<span class="chip">#${esc(t)}</span>`).join('')}</div>
      <h1>${esc(l.title)}</h1><p class="subtitle">${esc(l.subtitle)}</p>
      ${prereq.length ? `<div class="small muted">先修：${prereq.map((p) => `<a href="#/lesson/${p.id}" style="color:var(--primary);font-weight:650">${esc(p.title)}</a>`).join('、')}${l.sourceRefs?.length ? ` · 对应资料：${esc(l.sourceRefs.join('；'))}` : ''}</div>` : (l.sourceRefs?.length ? `<div class="small muted">对应资料：${esc(l.sourceRefs.join('；'))}</div>` : '')}
      <div class="objectives"><strong>学完这一节，你应该能</strong><ul>${l.objectives.map((o) => `<li>${esc(o)}</li>`).join('')}</ul></div>
    </div></header>
    <div class="lesson-layout">
      <article class="card lesson-article" id="lessonArticle">${l.html}</article>
      <aside class="lesson-aside">
        <div class="card aside-card toc-card"><div class="aside-title">本节目录</div><nav class="toc-list" id="lessonToc"></nav></div>
        <div class="card aside-card"><div class="aside-title">学习工具</div><div class="aside-actions">
          <button class="btn btn-sm ${s === 'mastered' ? 'btn-green' : 'btn-primary'}" id="lessonMasterBtn" type="button">${icon('check', 16)} ${s === 'mastered' ? '已掌握' : '标记为已掌握'}</button>
          <button class="btn btn-sm ${s === 'review' ? 'btn-amber' : 'btn-ghost'}" id="lessonReviewBtn" type="button">${icon('rotate', 16)} ${s === 'review' ? '已在待复习' : '加入待复习'}</button>
          <button class="btn btn-sm ${bookmarked ? 'btn-soft' : 'btn-ghost'}" id="lessonBookmarkBtn" type="button">${icon('bookmark', 16)} ${bookmarked ? '已收藏' : '收藏本节'}</button>
        </div></div>
      </aside>
    </div>
    <section class="card lesson-bottom">
      <div class="lesson-bottom-row"><div><strong>学完了，给自己一个交代</strong><div class="small muted">能合上书讲出主线、独立做出例题，再点“已掌握”。</div></div><button class="btn ${s === 'mastered' ? 'btn-green' : 'btn-primary'}" id="lessonBottomMaster" type="button">${icon('check', 17)} ${s === 'mastered' ? '已掌握 · 继续保持' : '我学会了，标记为已掌握'}</button></div>
      <div class="lesson-nav">${l.prev ? `<a href="#/lesson/${l.prev}"><small>${icon('arrow-left', 12)} 上一节</small><span>${esc(lessonOf(l.prev).title)}</span></a>` : '<span></span>'}${l.next ? `<a class="next" href="#/lesson/${l.next}"><small>下一节 ${icon('arrow-right', 12)}</small><span>${esc(lessonOf(l.next).title)}</span></a>` : '<span></span>'}</div>
    </section>`;
}
function setupLesson(id) {
  const l = lessonOf(id);
  if (!l) return;
  const article = qs('#lessonArticle'), toc = qs('#lessonToc');
  if (article && toc) {
    const hs = qsa('h2, h3', article);
    hs.forEach((h, i) => { h.id = `sec-${i}`; });
    toc.innerHTML = hs.map((h) => `<a href="#${h.id}" class="${h.tagName === 'H3' ? 'sub' : ''}">${esc(h.textContent)}</a>`).join('') || '<span class="small muted">本节较短，直接阅读即可。</span>';
    if (ui.activeLessonObserver) ui.activeLessonObserver.disconnect();
    if ('IntersectionObserver' in window) {
      ui.activeLessonObserver = new IntersectionObserver((entries) => {
        entries.forEach((en) => { if (en.isIntersecting) qsa('a', toc).forEach((a) => a.classList.toggle('active', a.getAttribute('href') === `#${en.target.id}`)); });
      }, { rootMargin: '-90px 0px -68% 0px', threshold: 0 });
      hs.forEach((h) => ui.activeLessonObserver.observe(h));
    }
  }
  const refreshButtons = () => {
    const s = statusOf(id), bm = state.bookmarks.includes(id);
    const mb = qs('#lessonMasterBtn'); if (mb) { mb.className = `btn btn-sm ${s === 'mastered' ? 'btn-green' : 'btn-primary'}`; mb.innerHTML = `${icon('check', 16)} ${s === 'mastered' ? '已掌握' : '标记为已掌握'}`; }
    const rb = qs('#lessonReviewBtn'); if (rb) { rb.className = `btn btn-sm ${s === 'review' ? 'btn-amber' : 'btn-ghost'}`; rb.innerHTML = `${icon('rotate', 16)} ${s === 'review' ? '已在待复习' : '加入待复习'}`; }
    const bb = qs('#lessonBookmarkBtn'); if (bb) { bb.className = `btn btn-sm ${bm ? 'btn-soft' : 'btn-ghost'}`; bb.innerHTML = `${icon('bookmark', 16)} ${bm ? '已收藏' : '收藏本节'}`; }
    const lb = qs('#lessonBottomMaster'); if (lb) { lb.className = `btn ${s === 'mastered' ? 'btn-green' : 'btn-primary'}`; lb.innerHTML = `${icon('check', 17)} ${s === 'mastered' ? '已掌握 · 继续保持' : '我学会了，标记为已掌握'}`; }
  };
  const master = () => {
    if (statusOf(id) === 'mastered') { toast('这一节已经标记为已掌握'); return; }
    markLesson(id, 'mastered'); refreshButtons(); updateChrome(); toast('已标记为掌握，进度已保存在本机');
  };
  qs('#lessonMasterBtn')?.addEventListener('click', master);
  qs('#lessonBottomMaster')?.addEventListener('click', master);
  qs('#lessonReviewBtn')?.addEventListener('click', () => {
    if (statusOf(id) === 'review') { markLesson(id, 'learning'); toast('已移出待复习'); }
    else { markLesson(id, 'review'); toast('已加入待复习，可在错题本回看'); }
    refreshButtons(); updateChrome();
  });
  qs('#lessonBookmarkBtn')?.addEventListener('click', () => { toggleBookmark(id); refreshButtons(); toast(state.bookmarks.includes(id) ? '已收藏本节' : '已取消收藏'); });
}

/* ---------- formulas ---------- */
function renderFormulas() {
  setTitle('公式速查');
  markActiveNav('formulas');
  const grouped = content.modules.map((m) => ({ m, items: content.formulas.filter((f) => f.module === m.id) })).filter((x) => x.items.length);
  return `<div class="page-head"><div class="eyebrow">${icon('sigma', 14)} 公式速查</div><h1>${content.stats.formulas} 张公式卡，按主线查</h1><p>别只背符号：每张卡都写了“什么时候用、哪里容易错”。点课程名回到完整推导和例题。</p></div>
    <div class="formula-tools"><div class="search-input">${icon('search', 18)}<input id="formulaSearch" type="search" placeholder="搜公式名或符号，例如：瑞利长度、阈值、NA、sinc……" value="${esc(ui.formulaQuery)}"></div><span class="small muted" id="formulaCount">共 ${content.formulas.length} 张</span></div>
    <div id="formulaNoResult" class="empty-state" style="display:none"><strong>没有匹配的公式</strong>换个关键词试试。</div>
    ${grouped.map(({ m, items }) => `<section class="formula-group" data-module="${m.id}"><div class="section-head"><div><h2>${esc(m.title)}</h2><p>${esc(m.subtitle)}</p></div></div><div class="formula-grid">${items.map((f) => `<article class="card formula-card" data-search="${esc([f.name, f.note, plainText(f.expr), m.title].join(' ').toLowerCase())}"><div class="formula-card-top"><div><div class="formula-name">${esc(f.name)}</div><div class="formula-module">${esc(m.code)}</div></div>${icon('bookmark', 17, 'muted')}</div><div class="formula-tex">${renderDisplay(f.expr)}</div><p class="formula-note">${richText(f.note)}</p><a class="formula-link" href="#/lesson/${f.lessonId}">回到课程：${esc(lessonOf(f.lessonId)?.title || '')} ${icon('arrow-right', 13)}</a></article>`).join('')}</div></section>`).join('')}`;
}
function setupFormulas() {
  const input = qs('#formulaSearch');
  if (!input) return;
  const filter = () => {
    const q = input.value.trim().toLowerCase(); ui.formulaQuery = input.value;
    let visible = 0;
    qsa('.formula-card').forEach((c) => { const ok = !q || c.dataset.search.includes(q); c.style.display = ok ? '' : 'none'; if (ok) visible++; });
    qsa('.formula-group').forEach((g) => { g.style.display = qsa('.formula-card', g).some((c) => c.style.display !== 'none') ? '' : 'none'; });
    qs('#formulaNoResult').style.display = visible ? 'none' : 'block';
    qs('#formulaCount').textContent = `显示 ${visible} / ${content.formulas.length} 张`;
  };
  input.addEventListener('input', filter);
  if (input.value) filter();
}

/* ---------- search ---------- */
function openSearch() {
  ui.searchOpen = true;
  qs('#searchOverlay').classList.add('open');
  closeSidebar();
  const input = qs('#searchInput');
  input.value = ui.searchQuery;
  updateSearchResults();
  setTimeout(() => input.focus(), 40);
}
function closeSearch() {
  ui.searchOpen = false;
  qs('#searchOverlay').classList.remove('open');
}
function updateSearchResults() {
  const box = qs('#searchResults'), q = (ui.searchQuery || '').trim().toLowerCase();
  let html = '';
  if (!q) {
    const suggested = ['p01', 'l02', 'l03', 'l04', 'c02', 'c04', 'c05', 'g04', 'g09', 'g10', 't01', 't05', 'd01', 'd05'].filter((id) => content.lessons[id]);
    html = `<div class="small muted" style="padding:5px 10px 7px">试试这些高频主题</div>` + suggested.map((id) => {
      const l = lessonOf(id), m = moduleOf(l.module);
      return `<a class="search-result" href="#/lesson/${id}"><span class="search-result-icon" style="color:${m.accent};background:${m.soft}">${icon(m.icon, 17)}</span><span><strong>${esc(l.title)}</strong><small>${esc(m.title)} · ${l.minutes} 分钟 · ${l.priority === 'core' ? '零基础必读' : '常考'}</small></span></a>`;
    }).join('');
  } else {
    const lessons = content.order.map((id) => lessonOf(id)).filter((l) => [l.title, l.subtitle, l.tags.join(' '), l.plain, l.sourceRefs.join(' ')].join(' ').toLowerCase().includes(q)).slice(0, 14);
    const forms = content.formulas.filter((f) => [f.name, f.note, plainText(f.expr)].join(' ').toLowerCase().includes(q)).slice(0, 6);
    html = lessons.map((l) => {
      const m = moduleOf(l.module), i = l.plain.toLowerCase().indexOf(q);
      const snippet = i >= 0 ? l.plain.slice(Math.max(0, i - 24), i + 76) : l.subtitle;
      return `<a class="search-result" href="#/lesson/${l.id}"><span class="search-result-icon" style="color:${m.accent};background:${m.soft}">${icon(m.icon, 17)}</span><span><strong>${esc(l.title)}</strong><small>${esc(m.title)} · ${esc(snippet)}</small></span></a>`;
    }).join('') + forms.map((f) => `<a class="search-result" href="#/lesson/${f.lessonId}"><span class="search-result-icon" style="color:var(--cyan);background:var(--cyan-soft)">${icon('sigma', 17)}</span><span><strong>${esc(f.name)}</strong><small>公式 · ${esc(f.note)}</small></span></a>`).join('');
    if (!html) html = `<div class="search-empty">没有找到“${esc(q)}”。试试：高斯、烧孔、调 Q、相位匹配、光纤。</div>`;
  }
  box.innerHTML = html;
}
function onGlobalKey(e) {
  if (e.key === 'Escape') { if (ui.searchOpen) closeSearch(); else if (ui.sidebarOpen) closeSidebar(); return; }
  const tag = (e.target?.tagName || '').toLowerCase();
  const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable;
  if ((e.key === '/' && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); openSearch(); }
  if (ui.searchOpen && e.key === 'Enter') { const first = qs('#searchResults a'); if (first && document.activeElement?.id === 'searchInput') { first.click(); closeSearch(); } }
}

/* ---------- hydrate visuals ---------- */
function hydrateVisuals(root) {
  hydrateMath(root);
  qsa('.visual-mount', root).forEach((el) => {
    const [kind, key] = (el.dataset.visual || '').split(':');
    if (kind === 'lab') mountLab(el, key);
    else if (kind === 'diagram') el.innerHTML = diagramHtml(key);
  });
}
function renderNotFound(msg) {
  return `<div class="empty-state"><strong>${esc(msg)}</strong><p>可能链接写错了，或者内容还在路上。</p><a class="btn btn-primary" href="#/home">回到首页</a></div>`;
}

function renderRoute() {
  cleanupRoute();
  const route = parseRoute();
  const view = qs('#view');
  let html = '', setup = null, nav = 'home';
  const p = route.path;
  if (!p || p === 'home') { html = renderHome(); }
  else if (p === 'learn') { html = renderLearn(route); setup = () => { qsa('[data-learn-filter]').forEach((b) => b.addEventListener('click', () => { ui.learnFilter = b.dataset.learnFilter; renderRoute(); })); const mod = route.query.module; if (mod) setTimeout(() => qs(`#module-${mod}`)?.scrollIntoView({ block: 'start' }), 30); }; }
  else if (route.parts[0] === 'lesson') { html = renderLesson(route.parts[1]); setup = () => setupLesson(route.parts[1]); }
  else if (p === 'formulas') { html = renderFormulas(); setup = setupFormulas; }
  else if (p === 'plan') { html = renderPlan(); setup = setupPlan; }
  else if (route.parts[0] === 'practice') { html = renderPractice(route); setup = () => setupPractice(route); }
  else if (p === 'fills') { html = renderFills(route); setup = setupFills; }
  else if (p === 'mistakes') { html = renderMistakes(); setup = setupMistakes; }
  else if (p === 'about') { html = renderAbout(); setup = setupAbout; }
  else { html = renderNotFound('页面不存在'); }
  view.innerHTML = html;
  hydrateVisuals(view);
  setup?.();
  updateChrome();
  closeSidebar();
  const key = `${route.path}|${location.hash}`;
  if (key !== ui.lastRouteKey) {
    window.scrollTo({ top: 0, behavior: 'instant' });
    ui.lastRouteKey = key;
  }
  setTimeout(updateReadingProgress, 0);
}

/* ======================================================================
   Practice bank
   ====================================================================== */
const SET_META = {
  'special-1': { tone: 'rose', icon: 'zap', desc: '三种辐射、粒子数反转、三/四能级、阈值与激光特性。', lessons: ['l01', 'l02', 'l03', 'l04', 'l05'] },
  'special-2': { tone: 'violet', icon: 'orbit', desc: '稳定腔判据、纵模、高斯光束、q 参数与共焦腔。', lessons: ['c02', 'c04', 'c05'] },
  'special-3': { tone: 'amber', icon: 'activity', desc: '谱线加宽、均匀/非均匀饱和、模式竞争与阈值。', lessons: ['g02', 'g04', 'g05'] },
  'special-4': { tone: 'orange', icon: 'timer', desc: '小信号增益、ASE、调 Q 与锁模。', lessons: ['g07', 'g09', 'g10'] },
  'special-5': { tone: 'cyan', icon: 'sliders', desc: '电光/声光/磁光调制、稳频与倍频相位匹配。', lessons: ['t01', 't02', 't04', 't05'] },
  'special-6': { tone: 'green', icon: 'radio', desc: '光纤 NA、V、损耗、色散与典型器件。', lessons: ['d01', 'd02', 'd04', 'd05'] },
  'paper-1': { tone: 'blue', icon: 'medal', desc: '覆盖全书的 90 分钟综合模拟，检验能不能把公式和文字都写出来。', lessons: [] },
  'paper-2': { tone: 'rose', icon: 'medal', desc: '第二套 90 分钟综合模拟，侧重复合概念、调 Q、光纤与 EDFA。', lessons: [] }
};
function typeLabel(t) { return ({ choice: '选择题', short: '简答题', calc: '计算题', fill: '填空题', comprehensive: '综合题' })[t] || '题目'; }
function setTone(tone) { return ({ rose: 'var(--rose)', violet: 'var(--violet)', amber: 'var(--amber)', orange: 'var(--orange)', cyan: 'var(--cyan)', green: 'var(--green)', blue: 'var(--primary)' })[tone] || 'var(--primary)'; }
function setSoft(tone) { return ({ rose: 'var(--rose-soft)', violet: 'var(--violet-soft)', amber: 'var(--amber-soft)', orange: 'var(--amber-soft)', cyan: 'var(--cyan-soft)', green: 'var(--green-soft)', blue: 'var(--primary-soft)' })[tone] || 'var(--primary-soft)'; }
function setProgress(id) {
  if (id.startsWith('special-')) {
    const s = practice.specials.find((x) => x.id === id);
    const qs = s ? s.groups.flatMap((g) => g.questions) : [];
    const done = qs.filter((q) => q.type === 'choice' ? state.mcq[q.id] && state.mcq[q.id].correct !== null && state.mcq[q.id].correct !== undefined : state.subjective[q.id]?.status).length;
    return { done, total: qs.length, pct: qs.length ? Math.round(done / qs.length * 100) : 0 };
  }
  const m = state.mock[id];
  if (m?.submittedAt) return { done: 1, total: 1, pct: 100, label: '已交卷' };
  if (m?.startedAt) return { done: 0, total: 1, pct: 30, label: '进行中' };
  return { done: 0, total: 1, pct: 0 };
}
function practiceCard(id) {
  const meta = SET_META[id];
  let title, sub, count, href = `#/practice/${id}`;
  if (id.startsWith('special-')) {
    const s = practice.specials.find((x) => x.id === id);
    title = s.title; sub = meta.desc;
    const qs = s.groups.flatMap((g) => g.questions);
    const mc = qs.filter((q) => q.type === 'choice').length, subj = qs.length - mc;
    count = `${mc} 道选择 · ${subj} 道主观`;
  } else {
    const p = practice.papers.find((x) => x.id === id);
    title = p.shortTitle + ' · 90 分钟模考'; sub = meta.desc; count = '100 分卷面 · 选择自动判分 · 主观自评';
  }
  const pr = setProgress(id);
  return `<a class="card set-card ${id.startsWith('paper') ? 'paper' : ''}" href="${href}">
    <div class="set-card-top"><span class="set-icon" style="color:${setTone(meta.tone)};background:${setSoft(meta.tone)}">${icon(meta.icon, 20)}</span><div><h3>${esc(title)}</h3><div class="small muted">${id.startsWith('paper') ? '综合模拟' : '专项训练'}</div></div></div>
    <p>${esc(sub)}</p><div class="set-meta"><span class="chip">${esc(count)}</span></div>
    <div class="set-progress"><div class="progress"><i style="width:${pr.pct}%;background:${setTone(meta.tone)}"></i></div><span>${pr.label || `${pr.done}/${pr.total}`}</span></div>
  </a>`;
}
function renderPracticeIndex() {
  setTitle('专项与综合练习');
  markActiveNav('practice');
  const totalMcq = allSpecialQuestions().filter((q) => q.type === 'choice').length + allPaperQuestions().filter((q) => q.type === 'choice').length;
  const stats = progressStats(content, fills);
  return `<div class="page-head"><div class="eyebrow">${icon('dumbbell', 14)} 专项与综合练习</div><h1>把“看懂”变成“写得出”</h1><p>六组专项对应六条主线，两套综合卷按 90 分钟模考。选择题自动判分，简答/计算先自己写，再对照参考答案自评。</p></div>
    <div class="note-banner info" style="margin-bottom:18px">${icon('info', 18)}<div>建议顺序：学完一个模块就做对应专项；错题回看课程后再做一遍。当前选择题正确率 <strong>${stats.mcqAttempts ? stats.mcqAccuracy + '%' : '尚未作答'}</strong>。</div></div>
    <div class="section-head" style="margin-top:8px"><div><h2>专项练习</h2><p>选择 ${allSpecialQuestions().filter((q) => q.type === 'choice').length} 道 · 简答/计算 ${allSpecialQuestions().filter((q) => q.type !== 'choice').length} 道</p></div></div>
    <div class="set-grid">${practice.specials.map((s) => practiceCard(s.id)).join('')}</div>
    <div class="section-head"><div><h2>综合模考</h2><p>两套各 100 分、90 分钟；进入后先开始计时，交卷后才显示参考答案。</p></div></div>
    <div class="set-grid">${practice.papers.map((p) => practiceCard(p.id)).join('')}</div>
    <div class="section-head"><div><h2>填空与高频易错</h2><p>240 道填空按 7 组编排，第 7 组是考前高频易错。</p></div></div>
    <div class="route-grid"><a class="card route-card" href="#/fills"><span class="route-icon full">${icon('layers', 22)}</span><div><h3>填空题库 · 240 题</h3><p>闪卡式默写：先想、再看答案、自评“会 / 再练”。错题自动进入待复习。</p><span class="link-text">进入填空题库 ${icon('arrow-right', 14)}</span></div></a><a class="card route-card" href="#/fills?group=7"><span class="route-icon core">${icon('warning', 22)}</span><div><h3>考前 10 分钟 · 高频易错 20 题</h3><p>阈值分母、√2、均匀/非均匀饱和、调 Q 与锁模、法拉第旋转、2.405……</p><span class="link-text">只刷第 7 组 ${icon('arrow-right', 14)}</span></div></a></div>`;
}
function optionHtml(q, opt, selected, answered, correct) {
  let cls = 'option-btn';
  if (selected === opt.key) cls += ' selected';
  if (answered) {
    if (opt.key === q.answer) cls += ' correct';
    else if (selected === opt.key) cls += ' wrong';
  }
  return `<button class="${cls}" type="button" data-option="${opt.key}"><span class="option-key">${opt.key}</span><span>${richText(opt.text, { inline: true })}</span></button>`;
}
function mcqFeedback(q, rec, answered) {
  if (!answered) return '';
  const ok = rec?.correct;
  return `<div class="feedback ${ok ? 'good' : 'bad'}">${ok ? '✓ 回答正确。' : `✗ 这题选错了。正确答案是 <strong>${esc(q.answer)}</strong>。`}${q.note ? `<div class="answer-note">${esc(q.note)}</div>` : ''}</div>`;
}
function specialQuestionCard(q, setId) {
  const meta = SET_META[setId];
  if (q.type === 'choice') {
    const rec = state.mcq[q.id];
    const answered = !!(rec && rec.correct !== null && rec.correct !== undefined && rec.selected);
    return `<article class="card question-card" data-qid="${q.id}" data-type="choice" data-answered="${answered ? '1' : '0'}" data-selected="${answered ? esc(rec.selected) : ''}">
      <div class="question-head"><span class="q-num">Q${q.number}</span><span class="q-type">选择题</span>${answered ? `<span class="q-state ${rec.correct ? 'good' : 'bad'}">${rec.correct ? '上次答对' : '上次答错'}</span>` : ''}</div>
      <div class="q-prompt">${richText(q.prompt)}</div>
      <div class="option-list">${q.options.map((o) => optionHtml(q, o, answered ? rec.selected : '', answered, rec?.correct)).join('')}</div>
      <div class="feedback-slot">${mcqFeedback(q, rec, answered)}</div>
      <div class="question-actions">${answered ? `<button class="btn btn-sm btn-ghost" type="button" data-retry-mcq="${q.id}">${icon('rotate', 15)} 再做一次</button>` : `<button class="btn btn-sm btn-primary" type="button" data-check-mcq="${q.id}">${icon('check', 15)} 检查答案</button>`}${meta.lessons?.length ? `<a class="btn btn-sm btn-ghost" href="#/lesson/${meta.lessons[0]}">${icon('book', 15)} 回看知识点</a>` : ''}</div>
    </article>`;
  }
  const sub = state.subjective[q.id];
  const revealed = !!sub?.status;
  const draft = sub?.draft || '';
  return `<article class="card question-card" data-qid="${q.id}" data-type="${q.type}" data-revealed="${revealed ? '1' : '0'}">
    <div class="question-head"><span class="q-num">Q${q.number}</span><span class="q-type">${typeLabel(q.type)}</span>${sub?.status ? `<span class="q-state ${sub.status === 'got' ? 'good' : 'bad'}">${sub.status === 'got' ? '已掌握' : '还要练'}</span>` : ''}</div>
    <div class="q-prompt">${richText(q.prompt)}</div>
    <textarea class="scratch" data-draft="${q.id}" placeholder="先自己写：公式、关键步骤、单位。草稿只保存在本机，可留空。">${esc(draft)}</textarea>
    <div class="question-actions"><button class="btn btn-sm btn-primary" type="button" data-reveal-subjective="${q.id}">${icon('eye', 15)} ${revealed ? '收起参考答案' : '查看参考答案'}</button><a class="btn btn-sm btn-ghost" href="#/lesson/${meta.lessons?.[0] || 'l01'}">${icon('book', 15)} 回看知识点</a></div>
    <div class="answer-panel" data-answer-panel="${q.id}" ${revealed ? '' : 'hidden'}><div class="answer-label">${icon('check', 14)} 参考答案与关键步骤</div><div class="answer-content">${richText(q.answerRaw)}</div>${q.note ? `<div class="answer-note">${esc(q.note)}</div>` : ''}<div class="self-assess"><span>对照后自评：</span><button class="btn btn-sm ${sub?.status === 'got' ? 'btn-green' : 'btn-ghost'}" type="button" data-self-assess="got" data-self-qid="${q.id}">${icon('check', 14)} 这题我会了</button><button class="btn btn-sm ${sub?.status === 'review' ? 'btn-rose' : 'btn-ghost'}" type="button" data-self-assess="review" data-self-qid="${q.id}">${icon('rotate', 14)} 还要再练</button></div></div>
  </article>`;
}
function renderSpecialSet(setId) {
  const s = practice.specials.find((x) => x.id === setId);
  if (!s) return renderNotFound('没有找到这组专项');
  const meta = SET_META[setId];
  setTitle(s.title);
  markActiveNav('practice');
  const activeKind = ui.practiceGroup[setId] || s.groups[0].kind;
  const group = s.groups.find((g) => g.kind === activeKind) || s.groups[0];
  const done = s.groups.flatMap((g) => g.questions).filter((q) => q.type === 'choice' ? (state.mcq[q.id] && state.mcq[q.id].correct !== null && state.mcq[q.id].correct !== undefined) : state.subjective[q.id]?.status).length;
  const total = s.groups.flatMap((g) => g.questions).length;
  return `<div class="practice-top"><div class="practice-top-left"><a class="back-link" href="#/practice">${icon('arrow-left', 15)} 全部练习</a><span class="chip" style="color:${setTone(meta.tone)};background:${setSoft(meta.tone)};border-color:transparent">${icon(meta.icon, 14)} 专项训练</span><span class="small muted">已完成 ${done}/${total}</span></div></div>
    <div class="page-head"><h1>${esc(s.title)}</h1><p>${esc(meta.desc)}</p></div>
    <div class="group-tabs">${s.groups.map((g) => `<button class="group-tab ${g.kind === activeKind ? 'active' : ''}" type="button" data-group-tab="${g.kind}">${esc(g.title.replace(/（.*?）/g, ''))} · ${g.questions.length}</button>`).join('')}</div>
    <div id="practiceRoot">${group.questions.map((q) => specialQuestionCard(q, setId)).join('')}</div>
    <div class="note-banner info" style="margin-top:16px">${icon('info', 18)}<div>选择题提交后会立即判分并进入错题本；简答/计算题不设“机器硬判”，先写关键词再对照参考答案自评。自评“还要练”的题会进入待复习。</div></div>`;
}
function renderPaperIntro(pid) {
  const p = practice.papers.find((x) => x.id === pid);
  const meta = SET_META[pid];
  setTitle(p.shortTitle);
  markActiveNav('practice');
  return `<div class="practice-top"><a class="back-link" href="#/practice">${icon('arrow-left', 15)} 全部练习</a></div>
    <div class="card paper-submit-box" style="text-align:left;padding:28px"><div class="eyebrow">${icon('timer', 14)} 综合模考</div><h1 style="margin:8px 0 7px;font-size:1.8rem">${esc(p.title)}</h1><p>${esc(meta.desc)}</p><div class="paper-meta"><span class="chip amber">${icon('clock', 14)} 90 分钟</span><span class="chip">卷面 100 分</span><span class="chip">5 大题</span><span class="chip">选择自动判分</span><span class="chip">主观题对照自评</span></div>${p.metaNote ? `<div class="note-banner" style="margin-bottom:14px">${icon('warning', 18)}<div>${esc(p.metaNote)}</div></div>` : ''}<div class="note-banner info" style="margin-bottom:16px">${icon('info', 18)}<div>开始后计时器会持续计时，刷新页面也不会重置。交卷前不会显示参考答案；可以先在纸上写，再把关键答案填进输入框。</div></div><button class="btn btn-primary btn-lg" id="startPaper" data-pid="${pid}" type="button">${icon('play', 18)} 开始 90 分钟模考</button></div>`;
}
function paperQuestionCard(q, pid, submitted) {
  const mock = state.mock[pid] || { answers: {} };
  const answers = mock.answers || {};
  const selected = answers[q.id] || '';
  if (q.type === 'choice') {
    const rec = { correct: selected === q.answer, selected };
    return `<article class="card question-card" data-qid="${q.id}" data-type="choice" data-paper="${pid}">
      <div class="question-head"><span class="q-num">Q${q.number}</span><span class="q-type">选择题</span>${submitted ? `<span class="q-state ${rec.correct ? 'good' : 'bad'}">${rec.correct ? '答对' : '答错'}</span>` : ''}</div>
      <div class="q-prompt">${richText(q.prompt)}</div>
      <div class="option-list">${q.options.map((o) => optionHtml(q, o, selected, submitted, rec.correct)).join('')}</div>
      <div class="feedback-slot">${submitted ? mcqFeedback(q, rec, true) : ''}</div>
    </article>`;
  }
  const sub = state.subjective[q.id];
  const rows = q.type === 'fill' ? 2 : q.type === 'short' ? 4 : q.type === 'calc' ? 4 : 6;
  return `<article class="card question-card" data-qid="${q.id}" data-type="${q.type}" data-paper="${pid}">
    <div class="question-head"><span class="q-num">Q${q.number}</span><span class="q-type">${typeLabel(q.type)}</span>${submitted && sub?.status ? `<span class="q-state ${sub.status === 'got' ? 'good' : 'bad'}">${sub.status === 'got' ? '已掌握' : '还要练'}</span>` : ''}</div>
    <div class="q-prompt">${richText(q.prompt)}</div>
    ${submitted ? (answers[q.id] ? `<div class="answer-panel" style="background:var(--surface)"><div class="answer-label" style="color:var(--primary)">${icon('pencil', 14)} 我的作答</div><div class="answer-content">${richText(answers[q.id])}</div></div>` : '') : `<textarea class="scratch" data-paper-draft="${q.id}" rows="${rows}" placeholder="在这里写要点或答案；也可以只写在纸上。">${esc(answers[q.id] || '')}</textarea>`}
    ${submitted ? `<div class="answer-panel"><div class="answer-label">${icon('check', 14)} 参考答案与关键步骤</div><div class="answer-content">${richText(q.answerRaw)}</div>${q.note ? `<div class="answer-note">${esc(q.note)}</div>` : ''}<div class="self-assess"><span>对照后自评：</span><button class="btn btn-sm ${sub?.status === 'got' ? 'btn-green' : 'btn-ghost'}" type="button" data-self-assess="got" data-self-qid="${q.id}">${icon('check', 14)} 这题我会了</button><button class="btn btn-sm ${sub?.status === 'review' ? 'btn-rose' : 'btn-ghost'}" type="button" data-self-assess="review" data-self-qid="${q.id}">${icon('rotate', 14)} 还要再练</button></div></div>` : ''}
  </article>`;
}
function formatClock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60), sec = s % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}
function renderPaperSet(pid) {
  const p = practice.papers.find((x) => x.id === pid);
  if (!p) return renderNotFound('没有找到这套综合卷');
  const m = state.mock[pid];
  if (!m?.startedAt) return renderPaperIntro(pid);
  setTitle(p.shortTitle);
  markActiveNav('practice');
  const submitted = !!m.submittedAt;
  const choices = p.sections.flatMap((s) => s.questions).filter((q) => q.type === 'choice');
  const correctCount = submitted ? choices.filter((q) => (m.answers?.[q.id] || '') === q.answer).length : 0;
  const selfGot = submitted ? p.sections.flatMap((s) => s.questions).filter((q) => q.type !== 'choice' && state.subjective[q.id]?.status === 'got').length : 0;
  const subjectiveTotal = p.sections.flatMap((s) => s.questions).filter((q) => q.type !== 'choice').length;
  return `<div class="practice-top"><div class="practice-top-left"><a class="back-link" href="#/practice">${icon('arrow-left', 15)} 全部练习</a><span class="chip" style="color:${setTone(SET_META[pid].tone)};background:${setSoft(SET_META[pid].tone)};border-color:transparent">${icon('timer', 14)} ${submitted ? '已交卷' : '模考进行中'}</span></div></div>
    <div class="page-head"><h1>${esc(p.title)}</h1>${p.metaNote ? `<p>${esc(p.metaNote)}</p>` : ''}</div>
    <div class="mock-bar"><span class="mock-timer" id="mockTimer">90:00</span><span class="small muted">${submitted ? '已交卷' : '剩余时间'}</span><span class="spacer"></span>${submitted ? `<button class="btn btn-sm btn-ghost" id="resetPaper" data-pid="${pid}" type="button">${icon('rotate', 15)} 重新做一套</button>` : `<button class="btn btn-sm btn-primary" id="submitPaper" data-pid="${pid}" type="button">${icon('check', 15)} 交卷并查看答案</button>`}</div>
    ${submitted ? `<div class="card paper-submit-box" style="text-align:left;margin-bottom:16px"><h3>交卷结果</h3><p>选择题已自动判分；简答/计算/综合题请逐题对照参考答案，并点“会了 / 还要练”完成自评。</p><div class="paper-score"><span class="score-pill">选择题 <strong>${correctCount}/${choices.length}</strong></span><span class="score-pill">主观题自评会了 <strong>${selfGot}/${subjectiveTotal}</strong></span><span class="score-pill">错题会自动进入错题本</span></div></div>` : ''}
    <div id="paperRoot" data-pid="${pid}" data-submitted="${submitted ? '1' : '0'}">${p.sections.map((sec) => `<section class="paper-section" id="${sec.id || ''}"><div class="paper-section-head"><h2>${esc(sec.title)}</h2>${sec.answerRaw && !submitted ? '<span class="pts">答案交卷后显示</span>' : ''}</div>${sec.questions.map((q) => paperQuestionCard(q, pid, submitted)).join('')}</section>`).join('')}</div>
    ${!submitted ? `<div class="card paper-submit-box"><h3>写完了吗？</h3><p>交卷后立刻看到参考答案，选择题自动计分；之后仍可回看解析、自评主观题。</p><button class="btn btn-primary btn-lg" id="submitPaperBottom" data-pid="${pid}" type="button">${icon('check', 18)} 交卷并查看参考答案</button></div>` : `<div class="card paper-submit-box"><h3>下一步：只回炉错题</h3><p>把选错、算错、答不全的题整理到错题本；回到对应课程把主线再讲一遍，比盲目刷新题更值。</p><a class="btn btn-primary" href="#/mistakes">${icon('notebook', 17)} 打开错题本</a></div>`}`;
}
function renderPractice(route) {
  const setId = route.parts[1];
  if (!setId) return renderPracticeIndex();
  if (setId.startsWith('special-')) return renderSpecialSet(setId);
  if (setId.startsWith('paper-')) return renderPaperSet(setId);
  return renderNotFound('没有找到这组练习');
}
function retryMcq(qid) {
  if (state.mcq[qid]) {
    state.mcq[qid] = { ...state.mcq[qid], selected: null, correct: null, lastAt: Date.now() };
    save();
  }
  renderRoute();
}
function setupMockTimer(pid) {
  if (ui.mockTimer) { clearInterval(ui.mockTimer); ui.mockTimer = null; }
  const m = state.mock[pid];
  const el = qs('#mockTimer');
  if (!m?.startedAt || m.submittedAt || !el) return;
  const update = () => {
    const remain = 90 * 60 * 1000 - (Date.now() - m.startedAt);
    el.textContent = formatClock(remain);
    el.classList.toggle('warn', remain <= 10 * 60 * 1000);
    if (remain <= 0) el.textContent = '00:00';
  };
  update();
  ui.mockTimer = setInterval(update, 500);
}
function setupPractice(route) {
  const setId = route.parts[1];
  qsa('[data-group-tab]').forEach((b) => b.addEventListener('click', () => { ui.practiceGroup[setId] = b.dataset.groupTab; renderRoute(); }));
  const root = qs('#practiceRoot');
  if (root && setId?.startsWith('special-')) {
    root.addEventListener('click', (e) => {
      const opt = e.target.closest('[data-option]');
      if (opt) {
        const card = opt.closest('.question-card');
        if (card.dataset.answered === '1') return;
        card.dataset.selected = opt.dataset.option;
        qsa('[data-option]', card).forEach((b) => b.classList.toggle('selected', b.dataset.option === card.dataset.selected));
        return;
      }
      const check = e.target.closest('[data-check-mcq]');
      if (check) {
        const card = check.closest('.question-card'), qid = check.dataset.checkMcq, selected = card.dataset.selected;
        if (!selected) { toast('先选一个选项，再检查答案'); return; }
        const q = questionById(qid), correct = selected === q.answer;
        recordMcq(qid, selected, correct, { meta: { kind: 'special', setId } });
        renderRoute();
        toast(correct ? '答对了，继续保持' : '这题进了错题本，回去把知识点讲一遍');
        return;
      }
      const retry = e.target.closest('[data-retry-mcq]');
      if (retry) { retryMcq(retry.dataset.retryMcq); return; }
      const reveal = e.target.closest('[data-reveal-subjective]');
      if (reveal) {
        const card = reveal.closest('.question-card'), panel = qs('[data-answer-panel]', card), showing = !panel.hidden;
        panel.hidden = showing;
        reveal.innerHTML = `${icon('eye', 15)} ${showing ? '查看参考答案' : '收起参考答案'}`;
        return;
      }
      const assess = e.target.closest('[data-self-assess]');
      if (assess) {
        const qid = assess.dataset.selfQid;
        recordSubjective(qid, assess.dataset.selfAssess, { meta: { kind: 'special', setId } });
        renderRoute();
        toast(assess.dataset.selfAssess === 'got' ? '已标记为会了' : '已加入待复习，之后只刷不会的');
      }
    });
    root.addEventListener('change', (e) => {
      const draft = e.target.closest('[data-draft]');
      if (!draft) return;
      const qid = draft.dataset.draft;
      state.subjective[qid] = { ...(state.subjective[qid] || { attempts: 0 }), draft: draft.value };
      save();
    });
  }
  if (setId?.startsWith('paper-')) {
    qs('#startPaper')?.addEventListener('click', () => {
      state.mock[setId] = { startedAt: Date.now(), submittedAt: null, answers: {} };
      save(); renderRoute(); toast('计时开始，先做会做的题');
    });
    const submit = () => {
      const m = state.mock[setId];
      if (!m || m.submittedAt) return;
      if (!window.confirm('确认交卷？交卷后将显示全部参考答案，选择题会自动判分。')) return;
      m.submittedAt = Date.now();
      const p = practice.papers.find((x) => x.id === setId);
      p.sections.flatMap((s) => s.questions).filter((q) => q.type === 'choice').forEach((q) => {
        const selected = m.answers?.[q.id] || null;
        recordMcq(q.id, selected, selected === q.answer, { meta: { kind: 'paper', setId } });
      });
      save(); if (ui.mockTimer) clearInterval(ui.mockTimer);
      renderRoute(); toast('已交卷：选择题已判分，主观题请对照自评');
    };
    qs('#submitPaper')?.addEventListener('click', submit);
    qs('#submitPaperBottom')?.addEventListener('click', submit);
    qs('#resetPaper')?.addEventListener('click', () => {
      if (!window.confirm('重新做这套卷会清空本卷作答、计时和判分记录，确定吗？')) return;
      state.mock[setId] = {}; save(); renderRoute();
    });
    const root = qs('#paperRoot');
    if (root) {
      root.addEventListener('click', (e) => {
        const opt = e.target.closest('[data-option]');
        if (opt) {
          const card = opt.closest('.question-card'), m = state.mock[setId];
          if (!m || m.submittedAt) return;
          m.answers[card.dataset.qid] = opt.dataset.option;
          save();
          qsa('[data-option]', card).forEach((b) => b.classList.toggle('selected', b === opt));
          return;
        }
        const assess = e.target.closest('[data-self-assess]');
        if (assess) {
          recordSubjective(assess.dataset.selfQid, assess.dataset.selfAssess, { meta: { kind: 'paper', setId } });
          renderRoute();
          toast(assess.dataset.selfAssess === 'got' ? '已标记为会了' : '已加入待复习');
        }
      });
      let saveTimer = null;
      root.addEventListener('input', (e) => {
        const ta = e.target.closest('[data-paper-draft]');
        if (!ta) return;
        const m = state.mock[setId]; if (!m || m.submittedAt) return;
        m.answers[ta.dataset.paperDraft] = ta.value;
        clearTimeout(saveTimer); saveTimer = setTimeout(save, 250);
      });
    }
    setupMockTimer(setId);
  }
}

/* ======================================================================
   Fill-in flash cards
   ====================================================================== */
function fillPool() {
  const g = fills.groups[ui.fill.group];
  const qs = g.questions.filter((q) => {
    const s = state.fills[q.id]?.status || 'new';
    if (ui.fill.filter === 'new') return s === 'new';
    if (ui.fill.filter === 'review') return s === 'review';
    if (ui.fill.filter === 'known') return s === 'known';
    return true;
  });
  return qs;
}
function renderFills(route = {}) {
  setTitle('填空题库');
  markActiveNav('fills');
  const stats = progressStats(content, fills);
  const routeKey = `${route.path}|${location.hash}`;
  if (route.query?.group !== undefined && ui.lastRouteKey !== routeKey) {
    const g = Number(route.query.group) - 1;
    if (Number.isInteger(g) && g >= 0 && g < fills.groups.length) {
      ui.fill.group = g; ui.fill.index = 0; ui.fill.revealed = false; ui.fill.input = '';
    }
  }
  if (ui.fill.group < 0 || ui.fill.group >= fills.groups.length) ui.fill.group = 0;
  const g = fills.groups[ui.fill.group], pool = fillPool();
  if (ui.fill.index >= pool.length) ui.fill.index = Math.max(0, pool.length - 1);
  const q = pool[ui.fill.index];
  const st = q ? (state.fills[q.id]?.status || 'new') : 'new';
  const promptHtml = q ? richText(q.prompt).replace(/_{3,}/g, '<span class="fill-blank">　？　</span>') : '';
  const groupBtns = fills.groups.map((gr, i) => { const k = gr.questions.filter((x) => state.fills[x.id]?.status === 'known').length; return `<button class="fill-group-btn ${i === ui.fill.group ? 'active' : ''}" type="button" data-fill-group="${i}">第${i + 1}组 ${k}/${gr.questions.length}</button>`; }).join('');
  const grid = g.questions.map((x, idx) => { const s = state.fills[x.id]?.status || 'new'; const inPool = pool.findIndex((p) => p.id === x.id); return `<button class="${s} ${q?.id === x.id ? 'current' : ''}" type="button" data-fill-jump="${idx}" title="第 ${x.number} 题">${x.number}</button>`; }).join('');
  return `<div class="page-head"><div class="eyebrow">${icon('layers', 14)} 填空题库</div><h1>240 道填空，遮住答案默写</h1><p>先想，再看答案，最后自评“我记住了 / 还要再练”。每次只练一组，错题会自动进待复习。</p></div>
    <div class="fill-stats"><div class="fill-stat"><strong>${stats.fillKnown}</strong><span>已掌握</span></div><div class="fill-stat"><strong>${stats.fillReview}</strong><span>待复习</span></div><div class="fill-stat"><strong>${fills.total - stats.fillSeen}</strong><span>还没练</span></div><div class="fill-stat"><strong>${stats.fillSeen ? Math.round(stats.fillKnown / stats.fillSeen * 100) + '%' : '—'}</strong><span>已练题正确率</span></div></div>
    <div class="fill-top"><div class="chips">${[['all', '全部'], ['new', '未练'], ['review', '待复习'], ['known', '已掌握']].map(([k, v]) => `<button class="filter-chip ${ui.fill.filter === k ? 'active' : ''}" type="button" data-fill-filter="${k}">${v}</button>`).join('')}</div><span class="small muted">${esc(g.title)} · 本组 ${g.questions.length} 题</span></div>
    <div class="fill-layout">
      <div class="fill-main"><div class="card fill-card">
        ${q ? `<div class="fill-card-top"><span class="fill-id">NO.${String(q.number).padStart(3, '0')}</span><span class="fill-group-label">第 ${ui.fill.group + 1} 组 · ${esc(g.title)}</span><span class="fill-state ${st}">${st === 'known' ? '✓ 已掌握' : st === 'review' ? '↻ 待复习' : '未练'}</span></div>
        <div class="fill-prompt">${promptHtml}</div>
        <textarea class="scratch" id="fillInput" rows="2" placeholder="可以先默写到这里，再点“显示答案”对照；不保存输入内容也没关系。">${esc(ui.fill.input || '')}</textarea>
        ${ui.fill.revealed ? `<div class="answer-panel fill-answer"><div class="answer-label">${icon('check', 14)} 参考答案</div><div class="answer-content">${richText(q.answerRaw)}</div>${q.note ? `<div class="answer-note">${esc(q.note)}</div>` : ''}${q.corrected ? '<div class="answer-note">此答案已按独立审读修正原稿。</div>' : ''}<div class="self-assess"><span>合上书，你记住了吗？</span><button class="btn btn-sm btn-green" type="button" data-fill-rate="known">${icon('check', 14)} 我记住了</button><button class="btn btn-sm btn-rose" type="button" data-fill-rate="review">${icon('rotate', 14)} 还要再练</button></div></div>` : `<div class="fill-actions"><button class="btn btn-primary" id="fillReveal" type="button">${icon('eye', 17)} 显示答案</button><span class="small muted">先在心里默写，再看答案。</span></div>`}
        <div class="fill-pager"><button class="btn btn-sm btn-ghost" id="fillPrev" type="button" ${pool.length <= 1 ? 'disabled' : ''}>${icon('arrow-left', 15)} 上一题</button><span>${pool.length ? `${ui.fill.index + 1} / ${pool.length}` : '0 / 0'} · 本组进度</span><button class="btn btn-sm btn-ghost" id="fillNext" type="button" ${pool.length <= 1 ? 'disabled' : ''}>下一题 ${icon('arrow-right', 15)}</button></div>` : `<div class="empty-state" style="border:0;background:transparent"><strong>这个筛选下暂时没有题</strong><p>换一个筛选，或把已掌握的题移出后继续。</p><button class="btn btn-ghost" type="button" data-fill-filter="all">看本组全部题</button></div>`}
      </div></div>
      <aside class="fill-side"><div class="card fill-nav-card"><div class="aside-title">选择题组</div><div class="fill-groups">${groupBtns}</div><div class="aside-title" style="margin-top:12px">本组题号</div><div class="fill-grid">${grid}</div><div class="fill-legend"><span><i style="background:var(--green)"></i>已掌握</span><span><i style="background:var(--rose)"></i>待复习</span><span><i style="background:var(--line-strong)"></i>未练</span></div></div><div class="card aside-card"><div class="aside-title">键盘快捷键</div><div class="fill-shortcuts"><kbd>空格</kbd> 显示答案 · <kbd>1</kbd> 会了 · <kbd>2</kbd> 再练<br><kbd>←</kbd> / <kbd>→</kbd> 上一题 / 下一题</div></div></aside>
    </div>`;
}
function advanceFill(dir) {
  const pool = fillPool();
  if (!pool.length) return;
  ui.fill.index = (ui.fill.index + dir + pool.length) % pool.length;
  ui.fill.revealed = false; ui.fill.input = '';
  renderRoute();
}
function rateCurrentFill(status) {
  const pool = fillPool(), q = pool[ui.fill.index];
  if (!q) return;
  recordFill(q.id, status);
  ui.fill.revealed = false; ui.fill.input = '';
  const newPool = fillPool();
  if (!newPool.length) { ui.fill.index = 0; renderRoute(); return; }
  if (ui.fill.filter === 'all') ui.fill.index = (ui.fill.index + 1) % newPool.length;
  else if (ui.fill.index >= newPool.length) ui.fill.index = 0;
  renderRoute();
  toast(status === 'known' ? '记住了，下一题' : '已放入待复习，之后回来再刷');
}
function setupFills() {
  qsa('[data-fill-group]').forEach((b) => b.addEventListener('click', () => { ui.fill.group = Number(b.dataset.fillGroup); ui.fill.index = 0; ui.fill.revealed = false; ui.fill.input = ''; renderRoute(); }));
  qsa('[data-fill-filter]').forEach((b) => b.addEventListener('click', () => { ui.fill.filter = b.dataset.fillFilter; ui.fill.index = 0; ui.fill.revealed = false; renderRoute(); }));
  qsa('[data-fill-jump]').forEach((b) => b.addEventListener('click', () => {
    const g = fills.groups[ui.fill.group], q = g.questions[Number(b.dataset.fillJump)];
    let idx = fillPool().findIndex((p) => p.id === q.id);
    if (idx < 0) { ui.fill.filter = 'all'; idx = fillPool().findIndex((p) => p.id === q.id); }
    ui.fill.index = Math.max(0, idx); ui.fill.revealed = false; ui.fill.input = ''; renderRoute();
  }));
  qs('#fillPrev')?.addEventListener('click', () => advanceFill(-1));
  qs('#fillNext')?.addEventListener('click', () => advanceFill(1));
  qs('#fillReveal')?.addEventListener('click', () => { ui.fill.revealed = true; renderRoute(); });
  qsa('[data-fill-rate]').forEach((b) => b.addEventListener('click', () => rateCurrentFill(b.dataset.fillRate)));
  const input = qs('#fillInput');
  input?.addEventListener('input', () => { ui.fill.input = input.value; });
  if (ui.fillKeyHandler) document.removeEventListener('keydown', ui.fillKeyHandler);
  ui.fillKeyHandler = (e) => {
    const tag = (e.target?.tagName || '').toLowerCase();
    if (tag === 'textarea' || tag === 'input' || tag === 'select') return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); advanceFill(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); advanceFill(1); }
    else if (e.key === ' ' || e.key === 'Enter') { if (!ui.fill.revealed) { e.preventDefault(); ui.fill.revealed = true; renderRoute(); } }
    else if (ui.fill.revealed && e.key === '1') rateCurrentFill('known');
    else if (ui.fill.revealed && e.key === '2') rateCurrentFill('review');
  };
  document.addEventListener('keydown', ui.fillKeyHandler);
}

/* ======================================================================
   Mistakes & data
   ====================================================================== */
function renderMistakes() {
  setTitle('错题本与数据');
  markActiveNav('mistakes');
  const stats = progressStats(content, fills);
  const wrongMcqs = Object.entries(state.mcq).filter(([, v]) => v.correct === false).map(([qid, v]) => ({ qid, ...v })).reverse();
  const reviewFills = Object.entries(state.fills).filter(([, v]) => v.status === 'review').map(([qid, v]) => ({ q: fillQuestion(qid), ...v })).filter((x) => x.q).reverse();
  const reviewLessons = Object.entries(state.lessons).filter(([, v]) => v.status === 'review').map(([id]) => lessonOf(id)).filter(Boolean);
  const mcqHtml = wrongMcqs.length ? wrongMcqs.slice(0, 20).map((w) => {
    const q = questionById(w.qid);
    if (!q) return '';
    const sid = w.meta?.setId || (w.qid.match(/^(special-\d+|paper-\d+)/) || [])[1];
    const meta = SET_META[sid];
    return `<div class="mistake-item"><strong>${typeLabel(q.type)} · ${esc(plainText(q.prompt).slice(0, 78))}${plainText(q.prompt).length > 78 ? '…' : ''}</strong><div class="small muted">你选了 ${esc(w.selected || '（未作答）')} · 正确答案 ${esc(q.answer || '见参考答案')} ${meta?.lessons?.[0] ? `· <a href="#/lesson/${meta.lessons[0]}" style="color:var(--primary)">回看知识点</a>` : ''}</div></div>`;
  }).join('') : '<div class="small muted">还没有选择题错题。做错的题会自动出现在这里。</div>';
  const fillHtml = reviewFills.length ? reviewFills.slice(0, 24).map((f) => `<div class="mistake-item"><strong>NO.${String(f.q.number).padStart(3, '0')} · ${esc(plainText(f.q.prompt).replace(/_{3,}/g, '____').slice(0, 68))}${plainText(f.q.prompt).length > 68 ? '…' : ''}</strong><div class="small muted">${richText(f.q.answerRaw)}</div><button class="btn btn-sm btn-green" style="margin-top:6px" type="button" data-fill-known="${f.q.id}">${icon('check', 13)} 已记住，移出待复习</button></div>`).join('') : '<div class="small muted">还没有待复习填空。填空题库中标为“还要再练”的题会出现在这里。</div>';
  const lessonHtml = reviewLessons.length ? reviewLessons.map((l) => `<div class="mistake-item"><strong><a href="#/lesson/${l.id}" style="color:var(--primary)">${esc(l.title)}</a></strong><div class="small muted">${esc(l.subtitle)}</div></div>`).join('') : '<div class="small muted">还没有标记为待复习的课程。</div>';
  return `<div class="page-head"><div class="eyebrow">${icon('notebook', 14)} 错题本与数据</div><h1>只回炉不会的，别重复刷会的</h1><p>错题和进度只保存在这台设备的浏览器里，不上传服务器。换手机或清缓存前，记得先导出进度文件。</p></div>
    <div class="fill-stats"><div class="fill-stat"><strong>${stats.mastered}/${stats.total}</strong><span>课程已掌握</span></div><div class="fill-stat"><strong>${stats.mcqAttempts ? stats.mcqAccuracy + '%' : '—'}</strong><span>选择题正确率</span></div><div class="fill-stat"><strong>${stats.wrongMcq}</strong><span>选择题错题</span></div><div class="fill-stat"><strong>${stats.fillReview}</strong><span>填空待复习</span></div></div>
    <div class="mistake-grid">
      <section class="card mistake-panel"><h3>${icon('target', 18)} 选择题错题 <span class="chip rose">${wrongMcqs.length}</span></h3>${mcqHtml}${wrongMcqs.length > 20 ? '<div class="small muted">仅显示最近 20 道，完整记录保存在本机进度中。</div>' : ''}</section>
      <section class="card mistake-panel"><h3>${icon('layers', 18)} 填空待复习 <span class="chip amber">${reviewFills.length}</span></h3>${fillHtml}${reviewFills.length > 24 ? '<div class="small muted">仅显示最近 24 题。</div>' : ''}</section>
      <section class="card mistake-panel"><h3>${icon('book', 18)} 待复习课程 <span class="chip violet">${reviewLessons.length}</span></h3>${lessonHtml}</section>
      <section class="card mistake-panel"><h3>${icon('download', 18)} 保存与迁移进度</h3><p class="small muted">导出的 JSON 包含课程状态、选择题记录、填空自评、模考作答和每日统计。换设备时导入即可继续。</p><div class="data-actions"><button class="btn btn-sm btn-primary" id="exportData" type="button">${icon('download', 15)} 导出进度</button><label class="btn btn-sm btn-ghost" for="importData" style="cursor:pointer">${icon('upload', 15)} 导入进度</label><input id="importData" type="file" accept="application/json,.json" class="sr-only"><button class="btn btn-sm btn-rose" id="resetData" type="button">${icon('trash', 15)} 清空全部进度</button></div><div class="note-banner info" style="margin-top:12px">${icon('info', 18)}<div>隐私提示：网站没有登录和后端，不上传任何学习记录。公开链接只包含课程内容，不包含你的个人进度。</div></div></section>
    </div>`;
}
function downloadProgress() {
  const blob = new Blob([exportState()], { type: 'application/json;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `激光复习进度-${todayKey()}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  toast('进度文件已导出，请妥善保存');
}
function setupMistakes() {
  qs('#exportData')?.addEventListener('click', downloadProgress);
  qs('#importData')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    try { importState(await file.text()); applyTheme(); toast('进度已导入'); renderRoute(); }
    catch (err) { toast(`导入失败：${err.message || '文件格式不正确'}`); }
    e.target.value = '';
  });
  qs('#resetData')?.addEventListener('click', () => {
    if (!window.confirm('确定清空全部学习进度吗？此操作不可撤销，建议先导出备份。')) return;
    resetState(); applyTheme(); renderRoute(); toast('已清空全部进度');
  });
  qsa('[data-fill-known]').forEach((b) => b.addEventListener('click', () => { recordFill(b.dataset.fillKnown, 'known'); renderRoute(); toast('已移出待复习'); }));
}

/* ======================================================================
   Plan
   ====================================================================== */
function renderPlan() {
  setTitle('3 天冲刺路线');
  markActiveNav('plan');
  const st = examStatus(), today = currentPlanTask();
  const done = planTasks.filter((t) => state.tasks[t.id]).length;
  const pct = Math.round(done / planTasks.length * 100);
  return `<div class="page-head"><div class="eyebrow">${icon('target', 14)} 12 月 30 日考试 · 倒排路线</div><h1>三天冲刺，不是三天硬背</h1><p>路线按“先地基 → 光腔 → 增益 → 脉冲 → 控制 → 器件 → 模考 → 回炉”安排。时间不够就优先完成每项里的课程链接和专项，别在偏题上卡住。</p></div>
    <div class="plan-summary"><section class="card plan-hero"><div class="eyebrow">${icon('clock', 14)} ${esc(st.label)}</div><h2>${st.days > 0 ? `距 12 月 30 日还有 ${st.days} 天` : st.label}</h2><p>${esc(st.note)}。当前时段建议：<strong>${esc(today.title)}</strong>。</p><div class="progress"><i style="width:${pct}%"></i></div><div class="small muted" style="margin-top:7px">计划完成 ${done}/${planTasks.length} 项</div></section><section class="card plan-principles"><h3>${icon('zap', 17)} 三条保命原则</h3><ul><li><strong>先图后式：</strong>每个公式先能说出“在解决什么”，再背符号和单位。</li><li><strong>先例后题：</strong>看懂一道完整例题，比刷十道只对答案有用。</li><li><strong>错题回炉：</strong>错题不是收藏，第二天要能合上答案重做一遍。</li></ul></section></div>
    <div class="timeline">${planTasks.map((t) => { const isDone = !!state.tasks[t.id], current = t.id === today.id; return `<article class="card plan-task ${isDone ? 'done' : ''} ${current ? 'current' : ''}" data-task-card="${t.id}"><button class="plan-check" type="button" data-task-toggle="${t.id}" aria-label="标记 ${esc(t.title)} ${isDone ? '未完成' : '完成'}">${icon('check', 17)}</button><div><div class="plan-task-top"><span class="plan-date">${esc(t.date)}</span><span class="plan-slot">${esc(t.slot)}</span>${current ? '<span class="chip primary">当前时段</span>' : ''}</div><div class="plan-task-title">${esc(t.title)}</div><p>${esc(t.detail)}</p><div class="plan-task-links">${t.lessons.length ? `<a class="btn btn-sm btn-primary" href="#/lesson/${t.lessons[0]}">${icon('play', 14)} 从第一节开始</a><a class="btn btn-sm btn-ghost" href="#/learn?module=${lessonOf(t.lessons[0])?.module || 'start'}">看本段课程</a>` : ''}<a class="btn btn-sm btn-ghost" href="${t.practice.startsWith('fills:') ? '#/fills?group=' + t.practice.split(':')[1] : '#/practice/' + t.practice}">${icon('dumbbell', 14)} ${esc(t.practiceLabel)}</a></div></div></article>`; }).join('')}</div>`;
}
function setupPlan() {
  qsa('[data-task-toggle]').forEach((b) => b.addEventListener('click', () => { const id = b.dataset.taskToggle; setTask(id, !state.tasks[id]); renderRoute(); toast(state.tasks[id] ? '已打勾，继续保持' : '已取消完成标记'); }));
}

/* ======================================================================
   About / sources
   ====================================================================== */
function renderAbout() {
  setTitle('资料与使用说明');
  markActiveNav('about');
  return `<div class="page-head"><div class="eyebrow">${icon('info', 14)} 关于本站</div><h1>把四份复习资料，做成能学会的网页</h1><p>本站由你的四份激光联合复习资料重组而成，并用 RecallForge（tf）完成内容索引、证据核对与离线学习包导出；网页本体为无后端、无外部 CDN 的静态站点。</p></div>
    <div class="about-grid"><div style="display:grid;gap:16px">
      <section class="card about-card"><h2>${icon('book', 18)} 课程覆盖范围</h2><p>共 ${content.stats.lessons} 节精讲，约 ${Math.round(content.stats.minutes / 60)} 小时，覆盖：激光基本原理、开放式光谐振腔与高斯光束、增益/速率方程/振荡、激光放大与调 Q/锁模、调制/稳频/非线性、光纤传输与典型激光器、半导体激光器补充。另配 ${content.stats.formulas} 张公式卡、六组专项、两套综合卷和 240 道填空。</p><h3>每节怎么讲</h3><p>每节先补前置直觉，再给定义与公式（符号、单位、适用条件），配完整例题、工程应用、易错点和自测。例题里的“检查”不是装饰：用来判断量纲、数量级和极限是否合理。</p><h3>原创与补充怎么区分</h3><p>课程以四份资料的知识点和例题为底稿，重新组织并补写零基础解释、类比、图示和交互实验；原稿中经复核发现的错误在正文或题目下注明修正。教材与资料口径不一致时，以任课教师课堂要求为准。</p></section>
      <section class="card about-card"><h2>${icon('search', 18)} 独立审读发现的修正</h2><p>网站不是把原稿原样搬上去。制作前对四份资料做了逐章审读和数值复核，主要修正包括：</p><ul><li><strong>光腔：</strong>菲涅耳数例题结果、对称腔稳定区 0&lt;L&lt;2R、一般稳定腔束腰/镜面光斑公式、非稳腔放大率适用条件。</li><li><strong>激光基础：</strong>光斑直径的因子 2；短腔法用于选纵模而非横模；掺铒光纤按准三能级表述。</li><li><strong>控制与非线性：</strong>横向电光半波电压的 d/L 因子、磁光隔离器阻断位置、倍频 sinc² 是归一化因子不是绝对效率。</li><li><strong>练习题：</strong>专项一选择 4 的重复选项；专项六计算 1 的平方运算；专项三简答 4 的线宽系数；填空第 224 题“临界或非稳”的表述。</li></ul><p>详细说明见 <a href="#/about" style="color:var(--primary)">资料说明</a>；所有题目均保留原题与修正说明，方便你对照老师讲义。</p></section>
      <section class="card about-card"><h2>${icon('qr', 18)} 微信里怎么用</h2><div class="qr-box"><img src="./wechat-qr.png" alt="激光两书联合复习站二维码" width="150" height="150"><div><strong>扫码或长按识别</strong><p>正式地址：<br><a href="https://wu575367-spec.github.io/laser-review/" style="color:var(--primary);word-break:break-all">wu575367-spec.github.io/laser-review/</a></p></div></div><ul><li>把 GitHub Pages 链接发到微信，点开即可阅读；本站按手机宽度排版，字号较大、按钮适合触屏。</li><li>如果微信内置浏览器不方便保存进度，点右上角“在浏览器打开”，再用系统浏览器访问同一链接。</li><li>首次打开后，核心页面和公式字体会被缓存，可在无网络时继续看已访问内容（能否安装为桌面应用取决于浏览器和微信版本）。</li><li>学习进度只存在当前浏览器，不会自动跟微信账号同步；换设备前在“错题本与数据”导出 JSON。</li></ul></section>
    </div><div style="display:grid;gap:16px">
      <section class="card about-card"><h2>${icon('layers', 18)} 四份底稿</h2><div class="source-list"><a class="source-item" href="./sources/part1-outline.md" download>${icon('book', 18)}<span>第一部分 · 知识提纲<small>章节权重与考前优先级</small></span></a><a class="source-item" href="./sources/part2-details.md" download>${icon('book', 18)}<span>第二部分 · 知识详解<small>公式、例题与专题讲解</small></span></a><a class="source-item" href="./sources/part3-practice.md" download>${icon('dumbbell', 18)}<span>第三部分 · 专项与综合练习<small>六组专项 + 两套综合卷</small></span></a><a class="source-item" href="./sources/part4-fillbank.md" download>${icon('layers', 18)}<span>第四部分 · 填空题库<small>240 题，按 7 组编排</small></span></a></div><div class="download-box"><strong>RecallForge 配套离线学习包</strong><p>由同一批资料生成，可下载后在浏览器离线打开，作为额外复习工作台。</p><a class="btn btn-sm btn-primary" href="./recallforge-study-app.html" download>${icon('download', 15)} 下载离线学习包</a></div></section>
      <section class="card about-card"><h2>${icon('info', 18)} 使用小贴士</h2><ul><li><strong>手机：</strong>底部导航切换首页、学习、刷题、填空、错题。</li><li><strong>桌面：</strong>左侧导航固定；按 <kbd>/</kbd> 或 <kbd>Ctrl</kbd>+<kbd>K</kbd> 搜索。</li><li><strong>填空：</strong>空格显示答案，<kbd>1</kbd> 记住了，<kbd>2</kbd> 还要再练，<kbd>←</kbd>/<kbd>→</kbd> 切题。</li><li><strong>进度：</strong>所有记录保存在 localStorage；浏览器隐私模式或清缓存可能丢失，请定期导出备份。</li></ul><p class="small muted">生成日期：2026-12-27 · 适用考试：2026-12-30 · 不替代任课教师要求。</p></section>
    </div></div>`;
}
function setupAbout() {}

function cleanupRoute() {
  if (ui.mockTimer) { clearInterval(ui.mockTimer); ui.mockTimer = null; }
  if (ui.fillKeyHandler) { document.removeEventListener('keydown', ui.fillKeyHandler); ui.fillKeyHandler = null; }
  if (ui.activeLessonObserver) { ui.activeLessonObserver.disconnect(); ui.activeLessonObserver = null; }
}

applyTheme();
renderShell();
window.addEventListener('hashchange', renderRoute);
renderRoute();
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

// Exposed for the optional end-to-end test harness.
window.__laserReview = { content, practice, fills, state, ui };
