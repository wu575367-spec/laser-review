import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const content = JSON.parse(fs.readFileSync(path.join(root, 'src/generated/content.json'), 'utf8'));
const fills = JSON.parse(fs.readFileSync(path.join(root, 'src/generated/fills.json'), 'utf8'));
const practice = JSON.parse(fs.readFileSync(path.join(root, 'src/generated/practice.json'), 'utf8'));
const outline = fs.readFileSync(path.join(root, 'content/sources/part1-outline.md'), 'utf8');
const expectedOutline = new Set([...outline.matchAll(/^### (\d+)\.(\d+)/gm)].map((m) => `${m[1]}.${m[2]}`));
const coveredOutline = new Set();
for (const l of Object.values(content.lessons)) {
  const line = (l.sourceRefs || []).join('；');
  for (const m of line.matchAll(/(\d+)\.(\d+)(?:\s*[–—\-~]\s*(?:(\d+)\.)?(\d+))?/g)) {
    const a = Number(m[1]), b = Number(m[2]);
    if (m[4]) {
      const end = Number(m[4]);
      for (let y = b; y <= end; y++) coveredOutline.add(`${a}.${y}`);
    } else coveredOutline.add(`${a}.${b}`);
  }
}
const missingOutline = [...expectedOutline].filter((x) => !coveredOutline.has(x));
if (missingOutline.length) problems.push(`提纲章节未被课程引用: ${missingOutline.join(', ')}`);
const expected = [
  'p01','p02','p03','p04','l01','l02','l03','l04','l05',
  'c01','c02','c03','c04','c05','c06','c07',
  'g01','g02','g03','g04','g05','g06','g07','g08','g09','g10',
  't01','t02','t03','t04','t05','t06',
  'd01','d02','d03','d04','d05'
];
const problems = [];
for (const id of expected) {
  if (!content.lessons[id]) problems.push(`缺少课程 ${id}`);
}
for (const id of content.order) {
  const l = content.lessons[id];
  if (l.chars < 1000) problems.push(`${id}: 正文偏短 ${l.chars}`);
  if (!l.formulas.length) problems.push(`${id}: 无公式卡`);
  if (/TODO|待补|PLACEHOLDER|TBD/i.test(l.plain)) problems.push(`${id}: 占位文本`);
  if (l.html.includes('{{')) problems.push(`${id}: 未解析的占位符`);
  if (l.html.includes('::: ')) problems.push(`${id}: 未闭合提示块`);
}
for (const l of Object.values(content.lessons)) {
  for (const p of l.prerequisites) if (!content.lessons[p]) problems.push(`${l.id}: 先修 ${p} 不存在`);
}
const allFill = fills.groups.flatMap((g) => g.questions);
if (allFill.length !== 240) problems.push(`填空数量 ${allFill.length} != 240`);
for (const q of allFill) {
  if (!q.answerRaw) problems.push(`${q.id}: 无答案`);
  if (q.blanks < 1) problems.push(`${q.id}: 未识别空格`);
}
const specialQ = practice.specials.flatMap((s) => s.groups.flatMap((g) => g.questions));
const paperQ = practice.papers.flatMap((p) => p.sections.flatMap((s) => s.questions));
for (const q of [...specialQ, ...paperQ]) {
  if (!q.answerRaw) problems.push(`${q.id}: 无答案`);
  if (q.type === 'choice') {
    if (!/^[A-D]$/.test(q.answer || '')) problems.push(`${q.id}: 答案键无效 ${q.answer}`);
    if (q.options.length !== 4) problems.push(`${q.id}: 选项数 ${q.options.length}`);
  }
}
const stats = {
  lessons: content.stats.lessons, modules: content.modules.length, formulas: content.stats.formulas,
  chars: content.stats.chars, minutes: content.stats.minutes,
  outlineSections: expectedOutline.size, outlineSectionsCovered: [...expectedOutline].filter((x) => coveredOutline.has(x)).length,
  specialQuestions: specialQ.length, paperQuestions: paperQ.length, fillQuestions: allFill.length,
  problems
};
console.log(JSON.stringify({ ok: problems.length === 0, ...stats }, null, 2));
if (problems.length) process.exit(1);
