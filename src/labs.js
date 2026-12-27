const fmt = (x, d = 2) => Number.isFinite(x) ? x.toFixed(d) : '—';

function labShell(key, title, subtitle, body, footer = '') {
  return `<section class="lab" data-lab="${key}" aria-label="${title}">
    <div class="lab-head"><div><div class="eyebrow">互动实验室</div><h3>${title}</h3><p>${subtitle}</p></div><span class="lab-badge">拖动 / 点按试试</span></div>
    ${body}${footer ? `<div class="lab-foot">${footer}</div>` : ''}
  </section>`;
}
function range(id, label, min, max, step, value, unit = '') {
  return `<label class="lab-control"><span class="lab-control-head"><span>${label}</span><strong data-out="${id}">${value}${unit}</strong></span><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" data-unit="${unit}"></label>`;
}
function number(id, label, value, unit = '', attrs = '') {
  return `<label class="lab-control"><span class="lab-control-head"><span>${label}</span></span><div class="lab-input-wrap"><input id="${id}" type="number" value="${value}" ${attrs}><span>${unit}</span></div></label>`;
}
function select(id, label, options, value) {
  return `<label class="lab-control"><span class="lab-control-head"><span>${label}</span></span><select id="${id}">${options.map(([v, t]) => `<option value="${v}" ${String(v) === String(value) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
}
function updateRangeOut(root, id) {
  const input = root.querySelector('#' + id);
  const out = root.querySelector(`[data-out="${id}"]`);
  if (input && out) out.textContent = input.value + (input.dataset.unit || '');
}

export function mountLab(el, key) {
  const fn = builders[key];
  if (!fn) { el.innerHTML = `<div class="callout callout-warn"><div class="callout-body">未知实验：${key}</div></div>`; return; }
  fn(el);
}

const builders = {
  units(el) {
    el.innerHTML = labShell('units', '数量级换算台', '把波长、频率、光子能量和 dB 放在同一张“单位地图”上。', `
      <div class="lab-grid two">
        <div class="lab-panel">
          <div class="lab-panel-title">① 一个光子带多少能量？</div>
          ${select('u-lam', '波长', [['632.8', '632.8 nm · He-Ne 红光'], ['1064', '1064 nm · Nd:YAG 红外'], ['532', '532 nm · 绿光'], ['1550', '1550 nm · 光纤通信'], ['10600', '10.6 μm · CO₂ 中红外']], '1064')}
          <div class="readout-grid">
            <div><span>频率 ν</span><strong id="u-nu">—</strong></div>
            <div><span>光子能量 E</span><strong id="u-ev">—</strong></div>
            <div><span>能量（J）</span><strong id="u-j">—</strong></div>
          </div>
          <p class="lab-hint">越“蓝”的光，单个光子能量越高；1064 nm 约 1.17 eV，532 nm 恰好约 2.33 eV。</p>
        </div>
        <div class="lab-panel">
          <div class="lab-panel-title">② dB 不是“百分比”本身</div>
          ${range('u-db', '总损耗 αL', 0, 30, 0.5, 10, ' dB')}
          <div class="readout-grid">
            <div><span>剩余功率比例</span><strong id="u-ratio">—</strong></div>
            <div><span>每 3 dB 约</span><strong>功率减半</strong></div>
            <div><span>功率倍数</span><strong id="u-factor">—</strong></div>
          </div>
          <p class="lab-hint">公式：P_out/P_in = 10^(−损耗dB/10)。所以 10 dB 只剩 10%，20 dB 只剩 1%。</p>
        </div>
      </div>`);
    const lam = el.querySelector('#u-lam'), db = el.querySelector('#u-db');
    const calc = () => {
      const nm = Number(lam.value);
      const lambda = nm * 1e-9;
      const nu = 299792458 / lambda;
      const j = 6.62607015e-34 * nu;
      el.querySelector('#u-nu').textContent = nu >= 1e12 ? `${fmt(nu / 1e12, 1)} THz` : `${fmt(nu / 1e15, 1)} PHz`;
      el.querySelector('#u-ev').textContent = `${fmt(j / 1.602176634e-19, 2)} eV`;
      el.querySelector('#u-j').textContent = `${(j).toExponential(2)} J`;
      const loss = Number(db.value);
      const ratio = Math.pow(10, -loss / 10);
      el.querySelector('#u-ratio').textContent = `${fmt(ratio * 100, ratio < 0.01 ? 3 : 1)}%`;
      el.querySelector('#u-factor').textContent = `× ${ratio.toPrecision(3)}`;
      updateRangeOut(el, 'u-db');
    };
    lam.addEventListener('change', calc); db.addEventListener('input', calc); calc();
  },

  gaussian(el) {
    el.innerHTML = labShell('gaussian', '高斯光束实验台', '改变束腰和波长，观察光斑怎样变粗、波前怎样弯曲。', `
      <div class="lab-grid two">
        <div class="lab-controls">
          ${range('g-w0', '束腰半径 w₀', 0.1, 1.0, 0.05, 0.4, ' mm')}
          ${select('g-lam', '波长 λ', [['632.8', '632.8 nm · He-Ne'], ['1064', '1064 nm · Nd:YAG'], ['532', '532 nm · 倍频绿光']], '1064')}
          ${range('g-zeta', '观察位置 z / z_R', 0, 4, 0.05, 1, ' × z_R')}
          <div class="preset-row"><button class="preset-btn" data-preset="tight">细束腰</button><button class="preset-btn" data-preset="wide">粗束腰</button><button class="preset-btn" data-preset="rayleigh">z = z_R</button></div>
        </div>
        <div class="lab-panel lab-plot"><svg id="g-svg" viewBox="0 0 520 250" role="img" aria-label="高斯光束包络"></svg></div>
      </div>
      <div class="readout-grid four">
        <div><span>瑞利长度 z_R</span><strong id="g-zr">—</strong></div>
        <div><span>远场半角 θ</span><strong id="g-theta">—</strong></div>
        <div><span>此处光斑 w(z)</span><strong id="g-w">—</strong></div>
        <div><span>波前曲率半径 R(z)</span><strong id="g-r">—</strong></div>
      </div>`, '记住三个锚点：束腰处 w=w₀、R=∞；z=z_R 处 w=√2w₀、R=2z_R；越远越像圆锥，w≈θz。');
    const w0i = el.querySelector('#g-w0'), lami = el.querySelector('#g-lam'), zetai = el.querySelector('#g-zeta'), svg = el.querySelector('#g-svg');
    const calc = () => {
      updateRangeOut(el, 'g-w0'); updateRangeOut(el, 'g-zeta');
      const w0 = Number(w0i.value) * 1e-3, lam = Number(lami.value) * 1e-9, zeta = Number(zetai.value);
      const zR = Math.PI * w0 * w0 / lam;
      const z = zeta * zR;
      const wz = w0 * Math.sqrt(1 + zeta * zeta);
      const theta = lam / (Math.PI * w0);
      const R = z === 0 ? Infinity : z * (1 + 1 / (zeta * zeta));
      el.querySelector('#g-zr').textContent = zR >= 1 ? `${fmt(zR, 2)} m` : `${fmt(zR * 100, 1)} cm`;
      el.querySelector('#g-theta').textContent = `${fmt(theta * 1e3, 3)} mrad · ${fmt(theta * 180 / Math.PI, 3)}°`;
      el.querySelector('#g-w').textContent = `${fmt(wz * 1e3, 3)} mm`;
      el.querySelector('#g-r').textContent = Number.isFinite(R) ? `${fmt(R, 2)} m` : '∞（平面波前）';
      // Draw envelope over ζ ∈ [-4, 4], normalised to the largest radius shown.
      const zmax = 4, maxW = w0 * Math.sqrt(1 + zmax * zmax);
      const X = (zz) => 260 + (zz / zmax) * 228;
      const Y = (ww) => 125 - (ww / maxW) * 92;
      const pts = [];
      for (let i = 0; i <= 80; i++) {
        const zz = -zmax + (8 * i) / 80;
        pts.push(`${X(zz).toFixed(1)},${Y(w0 * Math.sqrt(1 + zz * zz)).toFixed(1)}`);
      }
      const top = pts.join(' ');
      const bottom = pts.slice().reverse().map((p) => { const [x, y] = p.split(','); return `${x},${(250 - Number(y)).toFixed(1)}`; }).join(' ');
      const curX = X(zeta), curTop = Y(wz), curBottom = 250 - curTop;
      svg.innerHTML = `
        <defs><linearGradient id="gfill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--primary)" stop-opacity=".2"/><stop offset=".5" stop-color="var(--primary)" stop-opacity=".04"/><stop offset="1" stop-color="var(--primary)" stop-opacity=".2"/></linearGradient></defs>
        <line x1="20" y1="125" x2="505" y2="125" stroke="var(--line)" stroke-dasharray="5 5"/>
        <polygon points="${top} ${bottom}" fill="url(#gfill)"/>
        <polyline points="${top}" fill="none" stroke="var(--primary)" stroke-width="3"/><polyline points="${bottom}" fill="none" stroke="var(--primary)" stroke-width="3"/>
        <line x1="${curX}" y1="${curTop}" x2="${curX}" y2="${curBottom}" stroke="var(--rose)" stroke-width="2.5"/>
        <circle cx="${curX}" cy="${curTop}" r="4.5" fill="var(--rose)"/><circle cx="${curX}" cy="${curBottom}" r="4.5" fill="var(--rose)"/>
        <line x1="260" y1="28" x2="260" y2="222" stroke="var(--cyan)" stroke-width="1.8" stroke-dasharray="4 4"/>
        <text x="260" y="242" text-anchor="middle" font-size="13" fill="var(--cyan)">束腰 z=0</text>
        <text x="${Math.min(curX + 8, 460)}" y="${Math.max(curTop - 8, 18)}" font-size="13" fill="var(--rose)">z=${fmt(z, 2)} m</text>
        <text x="18" y="24" font-size="13" fill="var(--muted)">光斑包络（示意，纵向已按最大值缩放）</text>`;
    };
    w0i.addEventListener('input', calc); lami.addEventListener('change', calc); zetai.addEventListener('input', calc);
    el.querySelectorAll('.preset-btn').forEach((b) => b.addEventListener('click', () => {
      const p = b.dataset.preset;
      if (p === 'tight') { w0i.value = '0.15'; zetai.value = '2'; }
      if (p === 'wide') { w0i.value = '0.8'; zetai.value = '2'; }
      if (p === 'rayleigh') { zetai.value = '1'; }
      calc();
    }));
    calc();
  },

  cavity(el) {
    el.innerHTML = labShell('cavity', '谐振腔稳定性判别器', '输入腔长与两镜曲率半径，立刻判断稳定、临界还是非稳。', `
      <div class="lab-grid two">
        <div class="lab-controls">
          ${number('c-L', '腔长 L', '0.5', 'm', 'min="0.05" max="5" step="0.05"')}
          ${number('c-R1', '镜 1 曲率半径 R₁', '1.0', 'm', 'min="-8" max="8" step="0.1"')}
          ${number('c-R2', '镜 2 曲率半径 R₂', '2.0', 'm', 'min="-8" max="8" step="0.1"')}
          <p class="lab-hint">符号约定：凹面镜朝腔内为正，凸面镜为负；平面镜填 <strong>0</strong>（程序按 R=∞ 处理）。</p>
          <div class="preset-row"><button class="preset-btn" data-cav="confocal">对称共焦</button><button class="preset-btn" data-cav="plano">平凹</button><button class="preset-btn" data-cav="concentric">共心</button><button class="preset-btn" data-cav="convex">凹凸</button></div>
        </div>
        <div class="lab-panel lab-plot"><svg id="c-svg" viewBox="0 0 420 300" role="img" aria-label="稳定性相图"></svg></div>
      </div>
      <div class="readout-grid four">
        <div><span>g₁ = 1 − L/R₁</span><strong id="c-g1">—</strong></div>
        <div><span>g₂ = 1 − L/R₂</span><strong id="c-g2">—</strong></div>
        <div><span>g₁g₂</span><strong id="c-prod">—</strong></div>
        <div><span>结论</span><strong id="c-result" class="result-pill">—</strong></div>
      </div>`, '严格稳定：0 < g₁g₂ < 1。g₁g₂=0 或 1 是临界腔（共焦、共心、平平都在边界上）；g₁g₂<0 或 >1 是非稳腔。');
    const L = el.querySelector('#c-L'), R1 = el.querySelector('#c-R1'), R2 = el.querySelector('#c-R2'), svg = el.querySelector('#c-svg');
    const calc = () => {
      const l = Number(L.value), r1 = Number(R1.value), r2 = Number(R2.value);
      if (!(l > 0) || !Number.isFinite(r1) || !Number.isFinite(r2)) return;
      const g1 = r1 === 0 ? 1 : 1 - l / r1;
      const g2 = r2 === 0 ? 1 : 1 - l / r2;
      const prod = g1 * g2;
      let label = '非稳腔', cls = 'bad';
      if (Math.abs(prod) < 1e-9 || Math.abs(prod - 1) < 1e-9) { label = '临界腔'; cls = 'warn'; }
      else if (prod > 0 && prod < 1) { label = '稳定腔'; cls = 'good'; }
      el.querySelector('#c-g1').textContent = fmt(g1, 3);
      el.querySelector('#c-g2').textContent = fmt(g2, 3);
      el.querySelector('#c-prod').textContent = fmt(prod, 3);
      const res = el.querySelector('#c-result'); res.textContent = label; res.className = `result-pill ${cls}`;
      // Fixed [-3,3] window, with hyperbolic boundary g1*g2=1.
      const W = 420, H = 300, cx = 210, cy = 150, sx = 58, sy = 42;
      const px = (g) => cx + g * sx, py = (g) => cy - g * sy;
      let stable = '';
      for (const sign of [1, -1]) {
        const a = [], b = [];
        for (let i = 1; i <= 100; i++) {
          const g = 3 * i / 100;
          const h = 1 / g;
          if (h <= 3) { a.push(`${px(sign * g)},${py(h)}`); b.push(`${px(sign * g)},${py(-h)}`); }
        }
        if (a.length) stable += `<polygon points="${px(sign * 0.001)},${cy} ${a.join(' ')} ${px(sign * 0.001)},${cy}" fill="var(--green)" opacity=".09"/><polyline points="${a.join(' ')}" fill="none" stroke="var(--green)" stroke-width="2" opacity=".7"/><polyline points="${b.join(' ')}" fill="none" stroke="var(--green)" stroke-width="2" opacity=".7"/>`;
      }
      const x = Math.max(-3.6, Math.min(3.6, g1)), y = Math.max(-3.3, Math.min(3.3, g2));
      const dotX = Math.max(25, Math.min(395, px(x))), dotY = Math.max(20, Math.min(280, py(y)));
      svg.innerHTML = `
        <rect x="0" y="0" width="420" height="300" rx="14" fill="var(--surface-2)"/>
        ${stable}
        <line x1="20" y1="${cy}" x2="400" y2="${cy}" stroke="var(--muted)" stroke-width="1.5"/><line x1="${cx}" y1="16" x2="${cx}" y2="286" stroke="var(--muted)" stroke-width="1.5"/>
        <text x="400" y="${cy + 20}" font-size="14" fill="var(--muted)" text-anchor="end">g₁</text><text x="${cx + 8}" y="22" font-size="14" fill="var(--muted)">g₂</text>
        <text x="${px(1)}" y="${cy + 20}" text-anchor="middle" font-size="13" fill="var(--muted)">1</text><text x="${cx - 8}" y="${py(1) + 5}" text-anchor="end" font-size="13" fill="var(--muted)">1</text>
        <circle cx="${px(0)}" cy="${cy}" r="4" fill="var(--rose)"/><text x="${px(0) + 8}" y="${cy + 20}" font-size="13" fill="var(--rose)">(0,0) 共焦</text>
        <circle cx="${dotX}" cy="${dotY}" r="8" fill="var(--primary)" stroke="var(--paper)" stroke-width="3"/>
        <text x="${dotX + 12}" y="${dotY - 10}" font-size="13" font-weight="700" fill="var(--primary)">当前 (${fmt(g1, 2)}, ${fmt(g2, 2)})</text>
        <text x="20" y="290" font-size="12" fill="var(--muted)">绿色区域：0 &lt; g₁g₂ &lt; 1</text>`;
    };
    [L, R1, R2].forEach((i) => i.addEventListener('input', calc));
    el.querySelectorAll('.preset-btn').forEach((b) => b.addEventListener('click', () => {
      const p = b.dataset.cav;
      const set = (l, r1, r2) => { L.value = l; R1.value = r1; R2.value = r2; calc(); };
      if (p === 'confocal') set('0.5', '0.5', '0.5');
      if (p === 'plano') set('0.5', '0', '1.0');
      if (p === 'concentric') set('0.5', '0.25', '0.25');
      if (p === 'convex') set('0.5', '1.0', '-1.0');
    }));
    calc();
  },

  gain(el) {
    el.innerHTML = labShell('gain', '增益饱和对照台', '同一束强光打进两种介质：一个整条曲线被压低，一个只烧出一个孔。', `
      <div class="lab-grid two">
        <div class="lab-controls">
          ${range('gn-x', '归一化光强 I / Iₛ', 0, 8, 0.1, 3, '')}
          <div class="segmented" role="group" aria-label="加宽类型"><button class="active" data-mode="uniform">均匀加宽</button><button data-mode="inhom">非均匀加宽</button></div>
          <div class="readout-grid two-col">
            <div><span>归一化增益 g / g₀</span><strong id="gn-ratio">—</strong></div>
            <div><span>若 g₀ = 8 m⁻¹</span><strong id="gn-g">—</strong></div>
          </div>
        </div>
        <div class="lab-panel lab-plot"><svg id="gn-svg" viewBox="0 0 520 260" role="img" aria-label="增益饱和曲线"></svg></div>
      </div>`, '均匀加宽：g=g₀/(1+I/Iₛ)，强光下整条曲线一起饱和。非均匀加宽：g=g₀/√(1+I/Iₛ)，只耗尽共振原子，在曲线上烧孔，所以下降更慢。');
    let mode = 'uniform';
    const xi = el.querySelector('#gn-x'), svg = el.querySelector('#gn-svg');
    const calc = () => {
      updateRangeOut(el, 'gn-x');
      const x = Number(xi.value);
      const ratio = mode === 'uniform' ? 1 / (1 + x) : 1 / Math.sqrt(1 + x);
      el.querySelector('#gn-ratio').textContent = fmt(ratio, 3);
      el.querySelector('#gn-g').textContent = `${fmt(8 * ratio, 2)} m⁻¹`;
      const X = (v) => 42 + (v / 520) * 470, Y = (v) => 230 - v * 190;
      const g0 = [], sat = [];
      for (let i = 0; i <= 60; i++) { const u = i / 60; g0.push(`${X(u).toFixed(1)},${Y(1).toFixed(1)}`); }
      if (mode === 'uniform') {
        for (let i = 0; i <= 60; i++) { const u = i / 60; sat.push(`${X(u).toFixed(1)},${Y(1 / (1 + 0.28 * u * u)).toFixed(1)}`); }
      } else {
        for (let i = 0; i <= 60; i++) { const u = i / 60; const hole = Math.exp(-Math.pow((u - 0.5) / 0.09, 2)); sat.push(`${X(u).toFixed(1)},${Y(1 - (1 - ratio) * hole).toFixed(1)}`); }
      }
      svg.innerHTML = `
        <rect width="520" height="260" rx="14" fill="var(--surface-2)"/>
        <line x1="42" y1="230" x2="510" y2="230" stroke="var(--muted)" stroke-width="1.4"/><line x1="42" y1="230" x2="42" y2="25" stroke="var(--muted)" stroke-width="1.4"/>
        <text x="270" y="252" text-anchor="middle" font-size="13" fill="var(--muted)">频率 ν（相对位置）</text><text x="14" y="130" transform="rotate(-90 14 130)" text-anchor="middle" font-size="13" fill="var(--muted)">增益 g(ν)</text>
        <polyline points="${g0.join(' ')}" fill="none" stroke="var(--muted)" stroke-width="2" stroke-dasharray="6 5"/>
        <polyline points="${sat.join(' ')}" fill="none" stroke="${mode === 'uniform' ? 'var(--rose)' : 'var(--amber)'}" stroke-width="3.5"/>
        <text x="54" y="48" font-size="13" fill="var(--muted)">虚线：小信号 g₀</text>
        <text x="${mode === 'uniform' ? 265 : 330}" y="68" font-size="14" fill="${mode === 'uniform' ? 'var(--rose)' : 'var(--amber)'}">${mode === 'uniform' ? '整条增益曲线一起下压' : '只在共振频率附近烧孔'}</text>
        <line x1="${X(0.5)}" y1="${Y(ratio)}" x2="${X(0.5)}" y2="${Y(1)}" stroke="var(--primary)" stroke-width="1.4" stroke-dasharray="3 3"/>
        <circle cx="${X(0.5)}" cy="${Y(ratio)}" r="5" fill="var(--primary)"/>`;
    };
    xi.addEventListener('input', calc);
    el.querySelectorAll('.segmented button').forEach((b) => b.addEventListener('click', () => {
      mode = b.dataset.mode; el.querySelectorAll('.segmented button').forEach((x) => x.classList.toggle('active', x === b)); calc();
    }));
    calc();
  },

  qswitch(el) {
    el.innerHTML = labShell('qswitch', '调 Q 时序模拟器', '先把泵浦积累的反转“存起来”，再猛地把 Q 开关打开。', `
      <div class="lab-grid two">
        <div class="lab-controls">
          ${range('q-n0', '初始反转 / 阈值反转', 1.2, 5, 0.1, 3, ' ×')}
          <div class="q-stage" id="q-stage">
            <div class="q-stage-item active" data-stage="store"><span>1</span><strong>低 Q 储能</strong><small>损耗大，不出光</small></div>
            <div class="q-arrow">→</div>
            <div class="q-stage-item" data-stage="release"><span>2</span><strong>高 Q 释放</strong><small>阈值骤降，巨脉冲</small></div>
          </div>
          <div class="preset-row"><button class="preset-btn primary" id="q-open">打开 Q 开关</button><button class="preset-btn" id="q-reset">重置</button></div>
          <div class="readout-grid two-col">
            <div><span>剩余反转比例</span><strong id="q-left">100%</strong></div>
            <div><span>峰值光子数（相对）</span><strong id="q-peak">—</strong></div>
          </div>
        </div>
        <div class="lab-panel lab-plot"><svg id="q-svg" viewBox="0 0 520 260" role="img" aria-label="调Q脉冲波形"></svg></div>
      </div>`, '模拟采用无量纲速率方程：dN/dt=−Nφ，dφ/dt=(N−1)φ。它不复现具体器件的纳秒数值，但能看清“先储能、后释放”的因果顺序。');
    const n0i = el.querySelector('#q-n0'), openBtn = el.querySelector('#q-open'), resetBtn = el.querySelector('#q-reset'), svg = el.querySelector('#q-svg');
    let sim = null, raf = 0, startTime = 0;
    const draw = (idx, opened) => {
      if (!sim) return;
      const { ns, phis, maxPhi } = sim;
      const W = 520, H = 260, x0 = 48, x1 = 500, y0 = 220, yTop = 35;
      const X = (i) => x0 + (i / (ns.length - 1)) * (x1 - x0);
      const Yphi = (p) => y0 - (p / maxPhi) * (y0 - yTop);
      const Yn = (n) => y0 - (Math.min(n, 5) / 5) * (y0 - yTop);
      const pPts = [], nPts = [];
      for (let i = 0; i <= idx; i++) { pPts.push(`${X(i).toFixed(1)},${Yphi(phis[i]).toFixed(1)}`); nPts.push(`${X(i).toFixed(1)},${Yn(ns[i]).toFixed(1)}`); }
      const cur = Math.min(idx, ns.length - 1);
      svg.innerHTML = `
        <rect width="520" height="260" rx="14" fill="var(--surface-2)"/>
        <line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y0}" stroke="var(--muted)" stroke-width="1.4"/><line x1="${x0}" y1="${y0}" x2="${x0}" y2="22" stroke="var(--muted)" stroke-width="1.4"/>
        <text x="${(x0+x1)/2}" y="250" text-anchor="middle" font-size="13" fill="var(--muted)">时间（归一化）</text>
        <line x1="${x0}" y1="${Yn(1)}" x2="${x1}" y2="${Yn(1)}" stroke="var(--muted)" stroke-dasharray="4 5" opacity=".5"/><text x="${x1-6}" y="${Yn(1)-5}" text-anchor="end" font-size="12" fill="var(--muted)">阈值 N=1</text>
        <polyline points="${nPts.join(' ')}" fill="none" stroke="var(--amber)" stroke-width="3"/><polyline points="${pPts.join(' ')}" fill="none" stroke="var(--rose)" stroke-width="3.3"/>
        <circle cx="${X(cur)}" cy="${Yphi(phis[cur])}" r="5" fill="var(--rose)"/><circle cx="${X(cur)}" cy="${Yn(ns[cur])}" r="4" fill="var(--amber)"/>
        <text x="58" y="42" font-size="13" fill="var(--amber)">— 反转粒子数 N</text><text x="58" y="60" font-size="13" fill="var(--rose)">— 光子数 φ</text>
        ${opened ? `<line x1="${X(sim.switchIndex)}" y1="24" x2="${X(sim.switchIndex)}" y2="${y0}" stroke="var(--primary)" stroke-width="1.6" stroke-dasharray="4 4"/><text x="${X(sim.switchIndex)+7}" y="32" font-size="12" fill="var(--primary)">Q 打开</text>` : `<text x="270" y="100" text-anchor="middle" font-size="15" fill="var(--muted)">低 Q 阶段：φ≈0，反转 N 已积累</text>`}`;
    };
    const setup = () => {
      cancelAnimationFrame(raf);
      const n0 = Number(n0i.value);
      updateRangeOut(el, 'q-n0');
      // Low-Q storage: a short flat trace ending at the current initial inversion.
      const ns = [], phis = [];
      const pre = 80;
      for (let i = 0; i < pre; i++) { ns.push(n0); phis.push(0); }
      sim = { ns, phis, maxPhi: 0.001, switchIndex: pre, n0 };
      el.querySelector('#q-left').textContent = '100%'; el.querySelector('#q-peak').textContent = '—';
      openBtn.disabled = false; el.querySelectorAll('.q-stage-item').forEach((x) => x.classList.toggle('active', x.dataset.stage === 'store'));
      draw(ns.length - 1, false);
    };
    const open = () => {
      if (!sim) return;
      openBtn.disabled = true;
      el.querySelectorAll('.q-stage-item').forEach((x) => x.classList.toggle('active', x.dataset.stage === 'release'));
      let N = sim.n0, phi = 1e-4;
      const dt = 0.004, steps = 1800;
      for (let i = 0; i < steps; i++) {
        const dN = -N * phi;
        const dphi = (N - 1) * phi;
        N += dN * dt; phi += dphi * dt;
        if (N < 0.01) N = 0.01; if (phi < 1e-9) phi = 1e-9;
        sim.ns.push(N); sim.phis.push(phi);
      }
      sim.maxPhi = Math.max(...sim.phis, 1e-4);
      const peak = sim.maxPhi;
      el.querySelector('#q-peak').textContent = `≈ ${fmt(peak / 1e-4, 0)} 倍种子`;
      startTime = performance.now();
      const total = sim.ns.length - 1;
      const tick = (now) => {
        const prog = Math.min(1, (now - startTime) / 1600);
        const eased = prog < 0.5 ? 2 * prog * prog : 1 - Math.pow(-2 * prog + 2, 2) / 2;
        const idx = Math.round(eased * total);
        draw(idx, true);
        el.querySelector('#q-left').textContent = `${fmt((sim.ns[idx] / sim.n0) * 100, 1)}%`;
        if (prog < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    n0i.addEventListener('input', setup); openBtn.addEventListener('click', open); resetBtn.addEventListener('click', setup);
    setup();
  },

  modelock(el) {
    el.innerHTML = labShell('modelock', '锁模相位叠加器', '让 3～15 个纵模从“各唱各的”变成“踩同一个鼓点”。', `
      <div class="lab-grid two">
        <div class="lab-controls">
          ${range('m-n', '纵模数 N', 3, 15, 1, 7, ' 个')}
          <div class="segmented" role="group" aria-label="相位状态"><button class="active" data-mode="random">相位随机</button><button data-mode="locked">相位锁定</button></div>
          <div class="readout-grid two-col">
            <div><span>峰值 / 平均光强</span><strong id="m-peak">—</strong></div>
            <div><span>脉冲间隔</span><strong>2nL / c</strong></div>
          </div>
          <p class="lab-hint">相位锁定时，所有模式在同一个瞬间同相叠加，峰值光强约是平均值的 N 倍；N 越大，脉冲越窄。</p>
        </div>
        <div class="lab-panel lab-plot"><svg id="m-svg" viewBox="0 0 520 260" role="img" aria-label="多模叠加光强"></svg></div>
      </div>`, '真实锁模还要求各纵模振幅、增益带宽和色散满足条件；这里用等幅、等间隔的简化模型展示“相位锁定 → 周期性脉冲”的核心。');
    let mode = 'locked';
    const ni = el.querySelector('#m-n'), svg = el.querySelector('#m-svg');
    const calc = () => {
      updateRangeOut(el, 'm-n');
      const N = Number(ni.value), samples = 420;
      const phases = Array.from({ length: N }, (_, k) => mode === 'locked' ? 0 : ((Math.sin(k * 12.9898 + 78.233) * 43758.5453) % 1 + 1) % 1 * Math.PI * 2);
      const vals = [];
      for (let s = 0; s < samples; s++) {
        const tau = s / samples; // one round trip
        let re = 0, im = 0;
        for (let k = 0; k < N; k++) { const a = 2 * Math.PI * k * tau + phases[k]; re += Math.cos(a); im += Math.sin(a); }
        vals.push((re * re + im * im) / N); // average intensity normalised to mean = N
      }
      const peak = Math.max(...vals);
      el.querySelector('#m-peak').textContent = `${fmt(peak, 1)} ×`;
      const W = 520, H = 260, x0 = 36, x1 = 504, y0 = 224, yTop = 32;
      const X = (i) => x0 + (i / (samples - 1)) * (x1 - x0), Y = (v) => y0 - Math.min(v / Math.max(peak, N * 0.5), 1) * (y0 - yTop);
      const pts = vals.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
      svg.innerHTML = `
        <rect width="520" height="260" rx="14" fill="var(--surface-2)"/>
        <line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y0}" stroke="var(--muted)" stroke-width="1.4"/><line x1="${x0}" y1="${y0}" x2="${x0}" y2="22" stroke="var(--muted)" stroke-width="1.4"/>
        <line x1="${x0}" y1="${Y(1)}" x2="${x1}" y2="${Y(1)}" stroke="var(--muted)" stroke-dasharray="4 5" opacity=".55"/><text x="${x1-4}" y="${Y(1)-5}" text-anchor="end" font-size="12" fill="var(--muted)">平均光强 = 1</text>
        <polyline points="${pts}" fill="none" stroke="${mode === 'locked' ? 'var(--rose)' : 'var(--violet)'}" stroke-width="2.8" stroke-linejoin="round"/>
        <text x="${(x0+x1)/2}" y="248" text-anchor="middle" font-size="13" fill="var(--muted)">时间（一个往返周期 T = 2nL/c）</text>
        <text x="54" y="42" font-size="14" font-weight="700" fill="${mode === 'locked' ? 'var(--rose)' : 'var(--violet)'}">${mode === 'locked' ? '各纵模相位差固定 → 周期性窄脉冲' : '各纵模相位随机 → 强度起伏、无稳定脉冲'}</text>`;
    };
    ni.addEventListener('input', calc);
    el.querySelectorAll('.segmented button').forEach((b) => b.addEventListener('click', () => {
      mode = b.dataset.mode; el.querySelectorAll('.segmented button').forEach((x) => x.classList.toggle('active', x === b)); calc();
    }));
    calc();
  },

  fiber(el) {
    el.innerHTML = labShell('fiber', '光纤 NA 与单模判别器', '调一调纤芯半径、折射率和波长，看 V 怎样跨过 2.405。', `
      <div class="lab-grid two">
        <div class="lab-controls">
          ${number('f-n1', '纤芯折射率 n₁', '1.465', '', 'min="1.40" max="1.55" step="0.001"')}
          ${number('f-n2', '包层折射率 n₂', '1.460', '', 'min="1.38" max="1.54" step="0.001"')}
          ${range('f-a', '纤芯半径 a', 2, 30, 0.5, 4.1, ' μm')}
          ${select('f-lam', '波长 λ', [['0.85', '850 nm'], ['1.31', '1310 nm'], ['1.55', '1550 nm']], '1.31')}
        </div>
        <div class="lab-panel lab-plot"><svg id="f-svg" viewBox="0 0 520 250" role="img" aria-label="光纤 V 参数"></svg></div>
      </div>
      <div class="readout-grid four">
        <div><span>数值孔径 NA</span><strong id="f-na">—</strong></div>
        <div><span>归一化频率 V</span><strong id="f-v">—</strong></div>
        <div><span>最大接收半角（空气）</span><strong id="f-angle">—</strong></div>
        <div><span>模式判断</span><strong id="f-mode" class="result-pill">—</strong></div>
      </div>`, '阶跃光纤：NA=√(n₁²−n₂²)，V=(2πa/λ)NA。V<2.405 时只能传播一个基模；V 越大，允许的模式越多。');
    const n1 = el.querySelector('#f-n1'), n2 = el.querySelector('#f-n2'), ai = el.querySelector('#f-a'), lam = el.querySelector('#f-lam'), svg = el.querySelector('#f-svg');
    const calc = () => {
      updateRangeOut(el, 'f-a');
      const a1 = Number(n1.value), a2 = Number(n2.value), rad = Number(ai.value), lm = Number(lam.value);
      if (!(a1 > a2)) { el.querySelector('#f-na').textContent = '需 n₁ > n₂'; el.querySelector('#f-v').textContent = '—'; el.querySelector('#f-mode').textContent = '参数无效'; return; }
      const na = Math.sqrt(a1 * a1 - a2 * a2);
      const V = 2 * Math.PI * rad / lm * na;
      const angle = Math.asin(Math.min(1, na)) * 180 / Math.PI;
      el.querySelector('#f-na').textContent = fmt(na, 4);
      el.querySelector('#f-v').textContent = fmt(V, 2);
      el.querySelector('#f-angle').textContent = `${fmt(angle, 1)}°`;
      const mode = el.querySelector('#f-mode'); mode.textContent = V < 2.405 ? '单模' : '多模'; mode.className = `result-pill ${V < 2.405 ? 'good' : 'warn'}`;
      const W = 520, H = 250, x0 = 48, x1 = 500, y0 = 205, yTop = 36;
      const vmax = 8, X = (v) => x0 + (Math.min(v, vmax) / vmax) * (x1 - x0), yThresh = 2.405;
      svg.innerHTML = `
        <rect width="520" height="250" rx="14" fill="var(--surface-2)"/>
        <line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y0}" stroke="var(--muted)" stroke-width="1.4"/><line x1="${x0}" y1="${y0}" x2="${x0}" y2="24" stroke="var(--muted)" stroke-width="1.4"/>
        <rect x="${x0}" y="${yTop}" width="${X(yThresh)-x0}" height="${y0-yTop}" fill="var(--green)" opacity=".09"/>
        <line x1="${X(yThresh)}" y1="${yTop}" x2="${X(yThresh)}" y2="${y0}" stroke="var(--green)" stroke-width="2" stroke-dasharray="5 4"/>
        <text x="${X(yThresh)+6}" y="${yTop+16}" font-size="13" fill="var(--green)">V=2.405 单模边界</text>
        <line x1="${X(V)}" y1="${y0}" x2="${X(V)}" y2="${yTop}" stroke="${V < yThresh ? 'var(--green)' : 'var(--amber)'}" stroke-width="4" stroke-linecap="round"/>
        <circle cx="${X(V)}" cy="${yTop}" r="6" fill="${V < yThresh ? 'var(--green)' : 'var(--amber)'}"/>
        <text x="${X(V)+8}" y="${yTop+36}" font-size="14" font-weight="700" fill="${V < yThresh ? 'var(--green)' : 'var(--amber)'}">V = ${fmt(V, 2)}</text>
        <text x="${(x0+x1)/2}" y="235" text-anchor="middle" font-size="13" fill="var(--muted)">归一化频率 V（窗口 0–8）</text>
        <text x="${x0}" y="20" font-size="13" fill="var(--muted)">左绿区：V &lt; 2.405</text>`;
    };
    [n1, n2, ai].forEach((x) => x.addEventListener('input', calc)); lam.addEventListener('change', calc); calc();
  },

  shg(el) {
    el.innerHTML = labShell('shg', '倍频相位匹配实验台', '晶体不是越长越好：相位失配时，沿途产生的倍频光会“走走停停、互相抵消”。', `
      <div class="lab-grid two">
        <div class="lab-controls">
          ${range('sh-dk', '相位失配 Δk', 0, 300, 5, 100, ' m⁻¹')}
          ${range('sh-L', '晶体长度 L', 0.2, 5, 0.1, 1.0, ' cm')}
          <div class="readout-grid two-col">
            <div><span>相干长度 L_c = π/|Δk|</span><strong id="sh-lc">—</strong></div>
            <div><span>归一化效率 sinc²(ΔkL/2)</span><strong id="sh-eff">—</strong></div>
          </div>
        </div>
        <div class="lab-panel lab-plot"><svg id="sh-svg" viewBox="0 0 520 250" role="img" aria-label="倍频效率随晶体长度变化"></svg></div>
      </div>`, '小信号近似下：η ∝ I_ω L² d_eff² sinc²(ΔkL/2)。Δk=0 时效率随 L² 增长；有失配时，长度增加会让效率周期起伏，甚至回到零。');
    const dki = el.querySelector('#sh-dk'), Li = el.querySelector('#sh-L'), svg = el.querySelector('#sh-svg');
    const sinc = (x) => Math.abs(x) < 1e-9 ? 1 : Math.sin(x) / x;
    const calc = () => {
      updateRangeOut(el, 'sh-dk'); updateRangeOut(el, 'sh-L');
      const dk = Number(dki.value), Lcm = Number(Li.value), L = Lcm / 100;
      const lc = dk > 0 ? Math.PI / dk : Infinity;
      const arg = dk * L / 2, eff = sinc(arg) ** 2;
      el.querySelector('#sh-lc').textContent = Number.isFinite(lc) ? `${fmt(lc * 100, 1)} cm` : '∞（完美匹配）';
      el.querySelector('#sh-eff').textContent = `${fmt(eff * 100, 1)}%`;
      const W = 520, H = 250, x0 = 46, x1 = 500, y0 = 205, yTop = 30, maxL = 5;
      const X = (l) => x0 + (l / maxL) * (x1 - x0), Y = (e) => y0 - e * (y0 - yTop);
      const pts = [];
      for (let i = 0; i <= 240; i++) { const l = (i / 240) * maxL; pts.push(`${X(l).toFixed(1)},${Y(sinc(dk * l / 100 / 2) ** 2).toFixed(1)}`); }
      svg.innerHTML = `
        <rect width="520" height="250" rx="14" fill="var(--surface-2)"/>
        <line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y0}" stroke="var(--muted)" stroke-width="1.4"/><line x1="${x0}" y1="${y0}" x2="${x0}" y2="22" stroke="var(--muted)" stroke-width="1.4"/>
        <text x="${(x0+x1)/2}" y="236" text-anchor="middle" font-size="13" fill="var(--muted)">晶体长度 L（cm）</text><text x="15" y="112" transform="rotate(-90 15 112)" text-anchor="middle" font-size="13" fill="var(--muted)">归一化效率</text>
        <line x1="${x0}" y1="${Y(1)}" x2="${x1}" y2="${Y(1)}" stroke="var(--muted)" stroke-dasharray="4 5" opacity=".45"/><text x="${x1-4}" y="${Y(1)+16}" text-anchor="end" font-size="12" fill="var(--muted)">100%</text>
        <polyline points="${pts.join(' ')}" fill="none" stroke="var(--cyan)" stroke-width="3.2"/>
        <line x1="${X(Lcm)}" y1="${y0}" x2="${X(Lcm)}" y2="${Y(eff)}" stroke="var(--rose)" stroke-width="2"/><circle cx="${X(Lcm)}" cy="${Y(eff)}" r="6" fill="var(--rose)"/>
        <text x="${Math.min(X(Lcm)+9, 370)}" y="${Math.max(Y(eff)-8, 22)}" font-size="14" font-weight="700" fill="var(--rose)">L=${fmt(Lcm, 1)} cm → ${fmt(eff*100,1)}%</text>`;
    };
    [dki, Li].forEach((x) => x.addEventListener('input', calc)); calc();
  },

  semiconductor(el) {
    el.innerHTML = labShell('semiconductor', '半导体激光器小实验', '禁带宽度决定“颜色”，温度却会抬高阈值电流。', `
      <div class="lab-grid two">
        <div class="lab-controls">
          ${range('sc-eg', '禁带宽度 E_g', 0.7, 2.2, 0.01, 1.42, ' eV')}
          ${range('sc-T', '工作温度（相对 25°C）', -40, 120, 1, 25, ' °C')}
          <div class="readout-grid two-col">
            <div><span>近似发光波长 λ≈1.24/E_g</span><strong id="sc-lam">—</strong></div>
            <div><span>阈值电流倍数（示意）</span><strong id="sc-ith">—</strong></div>
          </div>
        </div>
        <div class="lab-panel lab-plot"><svg id="sc-svg" viewBox="0 0 520 250" role="img" aria-label="半导体波长与温度特性"></svg></div>
      </div>`, '波长公式：λ(μm)≈1.24/E_g(eV)。温度示意取 T_c=110 K、25°C 时阈值电流为 1；实际器件的 T_c 与阈值差异很大，别把倍数当器件参数。');
    const egi = el.querySelector('#sc-eg'), Ti = el.querySelector('#sc-T'), svg = el.querySelector('#sc-svg');
    const calc = () => {
      updateRangeOut(el, 'sc-eg'); updateRangeOut(el, 'sc-T');
      const eg = Number(egi.value), temp = Number(Ti.value);
      const lam = 1.24 / eg * 1000;
      const Tk = temp + 273.15, T0 = 298.15, Tc = 110;
      const factor = Math.exp((Tk - T0) / Tc);
      el.querySelector('#sc-lam').textContent = `${fmt(lam, 0)} nm`;
      el.querySelector('#sc-ith').textContent = `${fmt(factor, 2)} ×`;
      const W = 520, H = 250, x0 = 48, x1 = 500, y0 = 204, yTop = 34;
      const X = (t) => x0 + ((t + 40) / 160) * (x1 - x0), Y = (v) => y0 - (Math.min(v, 4) / 4) * (y0 - yTop);
      const pts = [];
      for (let i = 0; i <= 100; i++) { const t = -40 + 160 * i / 100; pts.push(`${X(t).toFixed(1)},${Y(Math.exp((t + 273.15 - 298.15) / Tc)).toFixed(1)}`); }
      svg.innerHTML = `
        <rect width="520" height="250" rx="14" fill="var(--surface-2)"/>
        <line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y0}" stroke="var(--muted)" stroke-width="1.4"/><line x1="${x0}" y1="${y0}" x2="${x0}" y2="22" stroke="var(--muted)" stroke-width="1.4"/>
        <text x="${(x0+x1)/2}" y="236" text-anchor="middle" font-size="13" fill="var(--muted)">温度（°C）</text><text x="15" y="110" transform="rotate(-90 15 110)" text-anchor="middle" font-size="13" fill="var(--muted)">I_th / I_th(25°C)</text>
        <polyline points="${pts.join(' ')}" fill="none" stroke="var(--amber)" stroke-width="3.2"/>
        <line x1="${X(temp)}" y1="${y0}" x2="${X(temp)}" y2="${Y(factor)}" stroke="var(--rose)" stroke-width="2"/><circle cx="${X(temp)}" cy="${Y(factor)}" r="6" fill="var(--rose)"/>
        <text x="${Math.min(X(temp)+9, 340)}" y="${Math.max(Y(factor)-8, 24)}" font-size="14" font-weight="700" fill="var(--rose)">${temp}°C → ${fmt(factor,2)}×</text>
        <text x="62" y="48" font-size="14" fill="var(--primary)">E_g = ${fmt(eg,2)} eV → λ ≈ ${fmt(lam,0)} nm</text>`;
    };
    [egi, Ti].forEach((x) => x.addEventListener('input', calc)); calc();
  }
};

export const labKeys = Object.keys(builders);
