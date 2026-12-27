import katex from 'katex';

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function renderTex(tex, displayMode) {
  return katex.renderToString(tex.trim(), { displayMode, throwOnError: false, strict: 'ignore', output: 'htmlAndMathml' });
}
export function richText(raw, opts = {}) {
  let text = String(raw ?? '');
  const math = [];
  text = text.replace(/\\\[([\s\S]*?)\\\]/g, (_, tex) => {
    math.push(`<div class="math-block">${renderTex(tex, true)}</div>`);
    return `\u0000M${math.length - 1}\u0000`;
  });
  text = text.replace(/\\\(([\s\S]*?)\\\)/g, (_, tex) => {
    math.push(`<span class="math-inline">${renderTex(tex, false)}</span>`);
    return `\u0000M${math.length - 1}\u0000`;
  });
  let safe = escapeHtml(text);
  safe = safe.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  safe = safe.replace(/`([^`]+)`/g, '<code>$1</code>');
  safe = safe.replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br>');
  safe = `<p>${safe}</p>`;
  safe = safe.replace(/\u0000M(\d+)\u0000/g, (_, i) => math[Number(i)] || '');
  if (opts.inline) safe = safe.replace(/^<p>|<\/p>$/g, '').replace(/<br>/g, ' ');
  return safe;
}
export function plainText(raw) {
  return String(raw ?? '').replace(/\\\(|\\\)|\\\[|\\\]/g, '').replace(/\*\*|`/g, '').replace(/\s+/g, ' ').trim();
}
export function formulaInline(expr) {
  return renderTex(expr, false);
}
export function renderDisplay(expr) {
  return renderTex(expr, true);
}
export function hydrateMath(root) {
  if (!root) return;
  root.querySelectorAll('.tex-inline, .tex-block').forEach((el) => {
    const tex = el.dataset.tex || '';
    try { el.innerHTML = renderTex(tex, el.classList.contains('tex-block')); }
    catch { el.textContent = tex; }
  });
}
