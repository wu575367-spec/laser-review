import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const base = process.env.SITE_URL || 'http://127.0.0.1:4173/';
const edge = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const shotDir = path.join(root, '.build', 'screenshots');
fs.mkdirSync(shotDir, { recursive: true });

const browser = await chromium.launch({ executablePath: edge, headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, acceptDownloads: true });
const page = await ctx.newPage();
const errors = [];
const requestFailures = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('requestfailed', (r) => { if (!r.url().includes('favicon')) requestFailures.push(`${r.method()} ${r.url()} :: ${r.failure()?.errorText}`); });
page.on('dialog', (d) => d.accept());

const passed = [];
const metrics = {};
async function step(name, fn) {
  try { await fn(); passed.push(name); console.log(`✓ ${name}`); }
  catch (err) { console.error(`✗ ${name}: ${err.message}`); throw err; }
}
async function goto(hash, opts = {}) {
  await page.goto(base + hash, { waitUntil: 'networkidle', ...opts });
  await page.waitForTimeout(90);
}
const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('laserReview.v1') || '{}'));

await step('首页：移动端首屏、模块卡与无横向溢出', async () => {
  await goto('#/home');
  assert.match(await page.locator('h1').innerText(), /把两本书/);
  assert.equal(await page.locator('.module-card').count(), 6);
  assert.ok((await page.locator('.hero-meta').innerText()).includes('240'));
  const dims = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, sh: document.documentElement.scrollHeight }));
  assert.ok(dims.sw <= dims.cw + 1, `home overflow ${dims.sw}/${dims.cw}`);
  assert.ok(dims.sh > 1800);
  metrics.home = dims;
  await page.screenshot({ path: path.join(shotDir, 'home-mobile.png'), fullPage: true });
});

await step('移动端抽屉导航与底部导航', async () => {
  assert.equal(await page.locator('.bottom-nav').evaluate((el) => getComputedStyle(el).display), 'flex');
  await page.locator('#menuBtn').click();
  await page.waitForTimeout(300);
  assert.ok(await page.locator('#sidebar').evaluate((el) => el.classList.contains('open')));
  await page.locator('#scrim').click({ position: { x: 370, y: 400 } });
  await page.waitForTimeout(250);
  assert.ok(!(await page.locator('#sidebar').evaluate((el) => el.classList.contains('open'))));
});

let contentMeta;
await step('内容总量：37 节、6 模块、240 填空、6 专项、2 综合卷', async () => {
  contentMeta = await page.evaluate(() => ({
    stats: window.__laserReview.content.stats,
    order: window.__laserReview.content.order,
    modules: window.__laserReview.content.modules.length,
    specials: window.__laserReview.practice.specials.length,
    papers: window.__laserReview.practice.papers.length,
    fills: window.__laserReview.fills.total,
    fillGroups: window.__laserReview.fills.groups.length,
    practice: window.__laserReview.practice,
    fillsData: window.__laserReview.fills
  }));
  assert.equal(contentMeta.stats.lessons, 37);
  assert.equal(contentMeta.modules, 6);
  assert.equal(contentMeta.specials, 6);
  assert.equal(contentMeta.papers, 2);
  assert.equal(contentMeta.fills, 240);
  assert.equal(contentMeta.fillGroups, 7);
  assert.ok(contentMeta.stats.formulas >= 120);
  assert.ok(contentMeta.stats.chars >= 80000, `only ${contentMeta.stats.chars} chars`);
  metrics.content = { lessons: contentMeta.stats.lessons, formulas: contentMeta.stats.formulas, chars: contentMeta.stats.chars, minutes: contentMeta.stats.minutes };
});

await step('审读修正已进入练习数据', async () => {
  const p = contentMeta.practice;
  const q = p.specials[0].groups[0].questions.find((x) => x.id === 'special-1-choice-4');
  assert.ok(q.options.find((o) => o.key === 'C').text.includes('\\alpha-\\frac'), 'choice C not fixed');
  const calc = p.specials[5].groups[2].questions.find((x) => x.id === 'special-6-calc-1');
  assert.ok(calc.answerRaw.includes('0.1209') && calc.answerRaw.includes('2.378'));
  const lw = p.specials[2].groups[1].questions.find((x) => x.id === 'special-3-short-4');
  assert.ok(lw.answerRaw.includes('\\pi h\\nu'));
  const f224 = contentMeta.fillsData.groups.flatMap((g) => g.questions).find((x) => x.number === 224);
  assert.ok(f224.answerRaw.includes('临界腔') && f224.answerRaw.includes('不能并列'));
});

await step('学习地图筛选与课程打开', async () => {
  await goto('#/learn');
  assert.equal(await page.locator('.lesson-row').count(), 37);
  await page.locator('[data-learn-filter="must"]').click();
  await page.waitForTimeout(80);
  const mustCount = await page.locator('.lesson-row').count();
  assert.ok(mustCount > 10 && mustCount < 37);
  await page.locator('[data-learn-filter="all"]').click();
  await page.locator('.lesson-row[href="#/lesson/p01"]').click();
  await page.waitForTimeout(150);
  assert.match(await page.locator('h1').innerText(), /光、波与光子/);
});

await step('课程：公式、目录、掌握/待复习/收藏状态', async () => {
  await goto('#/lesson/p01');
  assert.ok(await page.locator('.lesson-article .katex').count() > 20);
  assert.equal(await page.locator('.katex-error').count(), 0);
  assert.ok(await page.locator('#lessonToc a').count() >= 4);
  await page.locator('#lessonMasterBtn').click();
  await page.locator('#lessonBookmarkBtn').click();
  let s = await state();
  assert.equal(s.lessons.p01.status, 'mastered');
  assert.ok(s.bookmarks.includes('p01'));
  await page.locator('#lessonReviewBtn').click();
  s = await state();
  assert.equal(s.lessons.p01.status, 'review');
  await page.locator('#lessonReviewBtn').click();
  s = await state();
  assert.equal(s.lessons.p01.status, 'learning');
  await page.locator('#lessonBottomMaster').click();
  s = await state();
  assert.equal(s.lessons.p01.status, 'mastered');
  await page.screenshot({ path: path.join(shotDir, 'lesson-p01-mobile.png'), fullPage: false });
});

await step('互动实验室：单位、高斯、腔、增益、调 Q、锁模、倍频', async () => {
  await goto('#/lesson/p04');
  await page.locator('#u-lam').selectOption('532');
  assert.match(await page.locator('#u-ev').innerText(), /2\.33 eV/);
  await page.locator('#u-db').fill('20');
  assert.match(await page.locator('#u-ratio').innerText(), /1\.0%/);
  await goto('#/lesson/c04');
  await page.locator('#g-w0').fill('0.8');
  await page.locator('#g-zeta').fill('2');
  assert.match(await page.locator('#g-zr').innerText(), /1\.89 m/);
  assert.match(await page.locator('#g-w').innerText(), /1\.789 mm/);
  await goto('#/lesson/c01');
  await page.locator('#c-L').fill('0.5');
  await page.locator('#c-R1').fill('0.25');
  await page.locator('#c-R2').fill('0.25');
  assert.equal(await page.locator('#c-result').innerText(), '临界腔');
  await page.locator('[data-cav="plano"]').click();
  assert.equal(await page.locator('#c-result').innerText(), '稳定腔');
  await goto('#/lesson/g04');
  await page.locator('#gn-x').fill('3');
  assert.equal(await page.locator('#gn-ratio').innerText(), '0.250');
  await page.locator('[data-mode="inhom"]').click();
  assert.equal(await page.locator('#gn-ratio').innerText(), '0.500');
  await goto('#/lesson/g09');
  await page.locator('#q-open').click();
  await page.waitForTimeout(1900);
  assert.ok(await page.locator('#q-peak').innerText() !== '—');
  assert.notEqual(await page.locator('#q-left').innerText(), '100%');
  await goto('#/lesson/g10');
  assert.equal(await page.locator('#m-peak').innerText(), '7.0 ×');
  await page.locator('#m-n').fill('15');
  assert.equal(await page.locator('#m-peak').innerText(), '15.0 ×');
  await page.locator('[data-mode="random"]').click();
  assert.notEqual(await page.locator('#m-peak').innerText(), '15.0 ×');
  await goto('#/lesson/t05');
  await page.locator('#sh-dk').fill('0');
  assert.equal(await page.locator('#sh-eff').innerText(), '100.0%');
  await page.locator('#sh-dk').fill('200');
  await page.locator('#sh-L').fill('1.0');
  assert.match(await page.locator('#sh-eff').innerText(), /70\.8%/);
});

await step('公式速查：数量、搜索与渲染', async () => {
  await goto('#/formulas');
  assert.equal(await page.locator('.formula-card').count(), contentMeta.stats.formulas);
  assert.equal(await page.locator('.katex-error').count(), 0);
  await page.locator('#formulaSearch').fill('瑞利');
  await page.waitForTimeout(100);
  const visible = await page.locator('.formula-card:visible').count();
  assert.ok(visible > 0 && visible < contentMeta.stats.formulas);
  assert.ok((await page.locator('#formulaCount').innerText()).startsWith(`显示 ${visible}`));
  await page.locator('#formulaSearch').fill('');
  assert.equal(await page.locator('.formula-card:visible').count(), contentMeta.stats.formulas);
});

await step('专项练习：选择题判分、错题入本、主观题自评', async () => {
  await goto('#/practice');
  assert.equal(await page.locator('.set-card').count(), 8);
  await goto('#/practice/special-1');
  let card = page.locator('.question-card').first();
  await card.locator('[data-option="C"]').click();
  await card.locator('[data-check-mcq]').click();
  await page.waitForTimeout(120);
  assert.match(await page.locator('.question-card .feedback').first().innerText(), /回答正确/);
  let s = await state();
  assert.equal(s.mcq['special-1-choice-1'].correct, true);
  card = page.locator('.question-card').nth(1);
  await card.locator('[data-option="B"]').click();
  await card.locator('[data-check-mcq]').click();
  await page.waitForTimeout(120);
  assert.match(await page.locator('.question-card .feedback').nth(1).innerText(), /正确答案是 A/);
  s = await state();
  assert.equal(s.mcq['special-1-choice-2'].correct, false);
  card = page.locator('.question-card').nth(2);
  await card.locator('[data-option="A"]').click();
  await card.locator('[data-check-mcq]').click();
  await page.waitForTimeout(120);
  s = await state();
  assert.equal(s.mcq['special-1-choice-3'].correct, false);
  await page.locator('[data-group-tab="short"]').click();
  card = page.locator('.question-card').first();
  await card.locator('[data-reveal-subjective]').click();
  assert.ok(await card.locator('[data-answer-panel]').isVisible());
  await card.locator('[data-self-assess="got"]').click();
  await page.waitForTimeout(120);
  s = await state();
  assert.equal(s.subjective['special-1-short-1'].status, 'got');
});

await step('综合模考：计时、作答、交卷判分、自评与重置', async () => {
  await goto('#/practice/paper-1');
  assert.equal(await page.locator('#startPaper').count(), 1);
  await page.locator('#startPaper').click();
  await page.waitForTimeout(600);
  assert.match(await page.locator('#mockTimer').innerText(), /^89:5\d$/);
  const firstChoice = page.locator('#paperRoot .question-card[data-type="choice"]').first();
  await firstChoice.locator('[data-option="C"]').click();
  await page.locator('[data-paper-draft]').first().fill('草稿：三个条件');
  await page.waitForTimeout(350);
  let s = await state();
  assert.equal(s.mock['paper-1'].answers['paper-1-choice-1'], 'C');
  assert.ok(Object.keys(s.mock['paper-1'].answers).length >= 2);
  await page.locator('#submitPaperBottom').click();
  await page.waitForTimeout(300);
  assert.match((await page.locator('.score-pill').first().innerText()).replace(/\s+/g, ' '), /选择题 1\/5/);
  assert.ok(await page.locator('#paperRoot .answer-panel').count() >= 20);
  await page.locator('#paperRoot .question-card[data-type="fill"] [data-self-assess="got"]').first().click();
  await page.waitForTimeout(150);
  s = await state();
  assert.equal(s.subjective['paper-1-fill-1'].status, 'got');
  await page.locator('#resetPaper').click();
  await page.waitForTimeout(200);
  assert.equal(await page.locator('#startPaper').count(), 1);
});

await step('填空题库：显示答案、自评、第 7 组直达与保持题组', async () => {
  await goto('#/fills?group=7');
  assert.match(await page.locator('.fill-id').innerText(), /221/);
  await page.locator('#fillReveal').click();
  await page.waitForTimeout(100);
  assert.ok(await page.locator('.fill-answer').isVisible());
  assert.match(await page.locator('.fill-id').innerText(), /221/);
  await page.locator('[data-fill-rate="review"]').click();
  await page.waitForTimeout(100);
  assert.match(await page.locator('.fill-id').innerText(), /222/);
  let s = await state();
  assert.equal(s.fills['fill-221'].status, 'review');
  await page.screenshot({ path: path.join(shotDir, 'fills-mobile.png'), fullPage: false });
});

await step('错题本：错题、待复习填空、待复习课程与导出', async () => {
  await goto('#/mistakes');
  assert.ok(await page.locator('.mistake-item').count() >= 3);
  const txt = await page.locator('#view').innerText();
  assert.match(txt, /专项一|选择题错题/);
  assert.match(txt, /填空待复习/);
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#exportData').click()]);
  assert.match(download.suggestedFilename(), /^激光复习进度-\d{4}-\d{2}-\d{2}\.json$/);
  const file = await download.path();
  const exported = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(exported.data.lessons.p01.status, 'mastered');
  assert.equal(exported.data.fills['fill-221'].status, 'review');
});

await step('3 天计划：任务打勾持久化', async () => {
  await goto('#/plan');
  assert.equal(await page.locator('.plan-task').count(), 8);
  await page.locator('[data-task-toggle="d27-eve"]').click();
  await page.waitForTimeout(100);
  let s = await state();
  assert.equal(s.tasks['d27-eve'], true);
  await page.reload({ waitUntil: 'networkidle' });
  assert.ok(await page.locator('.plan-task.current').count() >= 1);
});

await step('搜索：快捷键、结果跳转', async () => {
  await goto('#/home');
  await page.locator('#topSearch').click();
  assert.ok(await page.locator('#searchOverlay').evaluate((el) => el.classList.contains('open')));
  await page.locator('#searchInput').fill('烧孔');
  await page.waitForTimeout(100);
  assert.ok(await page.locator('#searchResults a').count() >= 2);
  await page.locator('#searchResults a').first().click();
  await page.waitForTimeout(200);
  assert.match(page.url(), /#\/lesson\//);
  assert.ok(await page.locator('h1').innerText());
});

await step('深浅色主题持久化', async () => {
  await goto('#/home');
  await page.locator('#topTheme').click();
  let s = await state();
  assert.equal(s.theme, 'dark');
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
  await page.reload({ waitUntil: 'networkidle' });
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
  await page.locator('#topTheme').click();
  s = await state();
  assert.equal(s.theme, 'light');
});

await step('离线：Service Worker 接管后断网重载', async () => {
  await goto('#/home');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const controlled = await page.evaluate(() => !!navigator.serviceWorker.controller);
  assert.ok(controlled, 'service worker not controlling');
  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(500);
  assert.match(await page.locator('h1').innerText(), /把两本书/);
  await page.evaluate(() => { location.hash = '#/lesson/l02'; });
  await page.waitForTimeout(300);
  assert.match(await page.locator('h1').innerText(), /三种辐射/);
  await ctx.setOffline(false);
});

await step('逐节审计：全部 37 节公式无错误、图示挂载非空、移动端无溢出', async () => {
  const report = [];
  for (const id of contentMeta.order) {
    await page.goto(base + '#/lesson/' + id, { waitUntil: 'networkidle' });
    await page.waitForTimeout(35);
    const r = await page.evaluate(() => ({
      id: location.hash.split('/').pop(),
      err: document.querySelectorAll('.katex-error').length,
      tex: document.querySelectorAll('.katex').length,
      labs: document.querySelectorAll('.lab').length,
      diag: document.querySelectorAll('.diagram').length,
      empty: [...document.querySelectorAll('.visual-mount')].filter((x) => !x.children.length).length,
      chars: (document.querySelector('.lesson-article')?.innerText || '').length,
      sw: document.documentElement.scrollWidth,
      cw: document.documentElement.clientWidth
    }));
    report.push(r);
    assert.equal(r.err, 0, `${id} has KaTeX errors`);
    assert.equal(r.empty, 0, `${id} has empty visual mounts`);
    assert.ok(r.tex > 5, `${id} has too few formulas`);
    assert.ok(r.chars > 1000, `${id} text too short`);
    assert.ok(r.sw <= r.cw + 1, `${id} overflows ${r.sw}/${r.cw}`);
  }
  metrics.lessons = { count: report.length, katex: report.reduce((s, r) => s + r.tex, 0), labs: report.reduce((s, r) => s + r.labs, 0), diagrams: report.reduce((s, r) => s + r.diag, 0) };
  assert.ok(metrics.lessons.labs >= 8, 'too few labs');
  assert.ok(metrics.lessons.diagrams >= 10, 'too few diagrams');
});

await step('桌面布局：侧栏固定、底部导航隐藏、无横向溢出', async () => {
  const dctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const dp = await dctx.newPage();
  const derr = [];
  dp.on('pageerror', (e) => derr.push(e.message));
  await dp.goto(base + '#/home', { waitUntil: 'networkidle' });
  await dp.waitForTimeout(150);
  assert.equal(await dp.locator('#sidebar').evaluate((el) => getComputedStyle(el).position), 'fixed');
  assert.equal(await dp.locator('.bottom-nav').evaluate((el) => getComputedStyle(el).display), 'none');
  const d = await dp.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, sidebar: document.querySelector('#sidebar').getBoundingClientRect().width, view: document.querySelector('#view').getBoundingClientRect().width }));
  assert.ok(d.sw <= d.cw + 1, `desktop overflow ${d.sw}/${d.cw}`);
  assert.ok(d.sidebar >= 270 && d.view > 900);
  await dp.screenshot({ path: path.join(shotDir, 'home-desktop.png'), fullPage: false });
  assert.deepEqual(derr, []);
  metrics.desktop = d;
  await dctx.close();
});

await step('全程无控制台错误与失败请求', async () => {
  assert.deepEqual(errors, []);
  assert.deepEqual(requestFailures, []);
});

const summary = { ok: true, base, passed, metrics, errors, requestFailures };
fs.writeFileSync(path.join(root, '.build', 'e2e-summary.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
await browser.close();
