import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';
import MarkdownIt from 'markdown-it';
import container from 'markdown-it-container';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const lessonsDir = path.join(root, 'content', 'lessons');
const outDir = path.join(root, 'src', 'generated');
fs.mkdirSync(outDir, { recursive: true });

const modules = JSON.parse(fs.readFileSync(path.join(root, 'content', 'modules.json'), 'utf8'));

const CALLOUTS = {
  intuition: { label: '先建立直觉', icon: 'bulb' },
  formula: { label: '核心公式', icon: 'sigma' },
  example: { label: '例题拆解', icon: 'pencil' },
  application: { label: '工程应用', icon: 'radio' },
  pitfall: { label: '易错点', icon: 'alert' },
  memory: { label: '考前速记', icon: 'bookmark' },
  note: { label: '补充说明', icon: 'info' },
  warn: { label: '口径提醒', icon: 'flag' }
};

function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function protectMath(source) {
  const mathBlocks = [];
  let text = source.replace(/\\\[([\s\S]*?)\\\]/g, (_, tex) => {
    const i = mathBlocks.length;
    mathBlocks.push(`<div class="math-block tex-block" data-tex="${escapeHtml(tex.trim().replace(/\s+/g, ' '))}"></div>`);
    return `\n\n<!--MATH-${i}-->\n\n`;
  });
  text = text.replace(/\\\(([\s\S]*?)\\\)/g, (_, tex) => {
    const i = mathBlocks.length;
    mathBlocks.push(`<span class="math-inline tex-inline" data-tex="${escapeHtml(tex.trim().replace(/\s+/g, ' '))}"></span>`);
    return `<!--MATH-${i}-->`;
  });
  return { text, mathBlocks };
}

function createMarkdown() {
  const md = new MarkdownIt({ html: true, linkify: false, typographer: false, breaks: false });
  for (const [type, meta] of Object.entries(CALLOUTS)) {
    md.use(container, type, {
      render(tokens, idx) {
        const token = tokens[idx];
        if (token.nesting !== 1) return '</div></div>\n';
        const info = token.info.trim();
        const title = info.slice(type.length).trim() || meta.label;
        return `<div class="callout callout-${type}"><div class="callout-head"><span class="callout-symbol" aria-hidden="true">${iconSvg(meta.icon)}</span><span>${md.renderInline(title)}</span></div><div class="callout-body">\n`;
      }
    });
  }
  const defaultFence = md.renderer.rules.fence;
  md.renderer.rules.fence = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    if (token.info.trim() === 'formula') {
      return `<div class="math-block tex-block" data-tex="${escapeHtml(token.content.trim().replace(/\s+/g, ' '))}"></div>`;
    }
    return defaultFence(tokens, idx, options, env, self);
  };
  return md;
}

function iconSvg(name) {
  const icons = {
    bulb: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2V17h6v-.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2Z"/>',
    sigma: '<path d="M18 5H6l6 7-6 7h12"/>',
    pencil: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>',
    radio: '<circle cx="12" cy="12" r="2"/><path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.5 5.5a9 9 0 0 0 0 13M18.5 5.5a9 9 0 0 1 0 13"/>',
    alert: '<path d="M10.3 3.6 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.6a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
    bookmark: '<path d="M19 21 12 16l-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    flag: '<path d="M4 22V4M4 4h12l-2 4 2 4H4"/>'
  };
  return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${icons[name] || icons.info}</svg>`;
}

function renderMarkdown(raw) {
  let { text, mathBlocks } = protectMath(raw);
  text = text.replace(/^\{\{(lab|diagram):([\w-]+)\}\}[ \t]*$/gm, (_, kind, key) => `<div class="visual-mount" data-visual="${kind}:${key}"></div>`);
  const md = createMarkdown();
  let html = md.render(text);
  html = html.replace(/<!--MATH-(\d+)-->/g, (_, i) => mathBlocks[Number(i)] ?? '');
  return html;
}

function plainTextFromMarkdown(raw) {
  return raw
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\\\[([\s\S]*?)\\\]/g, ' $1 ')
    .replace(/\\\(([\s\S]*?)\\\)/g, ' $1 ')
    .replace(/\{\{(?:lab|diagram):[\w-]+\}\}/g, ' ')
    .replace(/^:::\s*\w+.*$/gm, ' ')
    .replace(/[#>*_`~\-\[\]()|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const errors = [];
const warnings = [];
if (!fs.existsSync(lessonsDir)) {
  console.error('Missing content/lessons');
  process.exit(1);
}
const files = fs.readdirSync(lessonsDir).filter((f) => f.endsWith('.md')).sort();
const lessons = [];
const ids = new Set();
for (const file of files) {
  const rawFile = fs.readFileSync(path.join(lessonsDir, file), 'utf8');
  let parsed;
  try {
    parsed = matter(rawFile);
  } catch (err) {
    errors.push(`${file}: frontmatter 解析失败: ${err.message}`);
    continue;
  }
  const d = parsed.data;
  const required = ['id', 'module', 'order', 'title', 'subtitle', 'minutes', 'stars', 'priority', 'tags', 'prerequisites', 'objectives'];
  for (const k of required) {
    if (d[k] === undefined || d[k] === null || d[k] === '') errors.push(`${file}: 缺少字段 ${k}`);
  }
  if (d.id && d.id !== path.basename(file, '.md')) errors.push(`${file}: id (${d.id}) 与文件名不一致`);
  if (ids.has(d.id)) errors.push(`${file}: 重复 id ${d.id}`);
  ids.add(d.id);
  if (!modules.some((m) => m.id === d.module)) errors.push(`${file}: 未知 module ${d.module}`);
  const html = renderMarkdown(parsed.content);
  const plain = plainTextFromMarkdown(parsed.content);
  const chars = (plain.match(/[\u4e00-\u9fff]/g) || []).length;
  if (chars < 900) warnings.push(`${file}: 中文正文仅 ${chars} 字，可能偏薄`);
  if (/TODO|待补|TBD|PLACEHOLDER/i.test(parsed.content)) errors.push(`${file}: 含有占位文本`);
  lessons.push({
    id: d.id,
    module: d.module,
    order: Number(d.order) || 0,
    title: d.title,
    subtitle: d.subtitle,
    minutes: Number(d.minutes) || 12,
    stars: Number(d.stars) || 1,
    priority: d.priority || 'normal',
    tags: Array.isArray(d.tags) ? d.tags : [],
    prerequisites: Array.isArray(d.prerequisites) ? d.prerequisites : [],
    sourceRefs: Array.isArray(d.sourceRefs) ? d.sourceRefs : [],
    objectives: Array.isArray(d.objectives) ? d.objectives : [],
    formulas: Array.isArray(d.formulas) ? d.formulas : [],
    html,
    plain,
    chars,
    file
  });
}
for (const lesson of lessons) {
  for (const pre of lesson.prerequisites) {
    if (!ids.has(pre)) warnings.push(`${lesson.id}: 先修 ${pre} 不存在`);
  }
}
for (const mod of modules) {
  mod.lessons = lessons.filter((l) => l.module === mod.id).sort((a, b) => a.order - b.order);
  if (!mod.lessons.length) warnings.push(`模块 ${mod.id} 没有课程`);
}
const orderMap = new Map(modules.map((m) => [m.id, m.order]));
const flat = lessons.slice().sort((a, b) => (orderMap.get(a.module) - orderMap.get(b.module)) || (a.order - b.order));
flat.forEach((l, i) => { l.seq = i + 1; });
for (let i = 0; i < flat.length; i++) {
  flat[i].prev = i > 0 ? flat[i - 1].id : null;
  flat[i].next = i < flat.length - 1 ? flat[i + 1].id : null;
}
const formulas = flat.flatMap((l) => (l.formulas || []).map((f, i) => ({
  id: `${l.id}-f${i + 1}`,
  lessonId: l.id,
  module: l.module,
  name: f.name || '公式',
  expr: f.expr || '',
  note: f.note || '',
  texHtml: ''
})));
const manifest = {
  generatedAt: new Date().toISOString(),
  stats: {
    modules: modules.length,
    lessons: flat.length,
    minutes: flat.reduce((s, l) => s + l.minutes, 0),
    chars: flat.reduce((s, l) => s + l.chars, 0),
    formulas: formulas.length
  },
  modules: modules.map((m) => ({ ...m, lessons: m.lessons.map((l) => l.id) })),
  lessons: Object.fromEntries(flat.map((l) => [l.id, l])),
  order: flat.map((l) => l.id),
  formulas
};
fs.writeFileSync(path.join(outDir, 'content.json'), JSON.stringify(manifest, null, 2));
console.log(JSON.stringify({ ok: errors.length === 0, stats: manifest.stats, errors, warnings }, null, 2));
if (errors.length) process.exit(1);
