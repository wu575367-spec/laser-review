const FONT = `font-family="'Noto Sans SC','PingFang SC','Microsoft YaHei',sans-serif"`;
const c = {
  ink: 'var(--ink)', muted: 'var(--muted)', line: 'var(--line)', primary: 'var(--primary)', accent: 'var(--accent)', primarySoft: 'var(--primary-soft)',
  cyan: '#0891b2', amber: '#d97706', rose: '#e11d48', violet: '#7c3aed', green: '#059669', paper: 'var(--surface)'
};

function fig(key, inner, caption, w = 720, h = 260) {
  return `<figure class="diagram" data-diagram="${key}"><div class="diagram-scroll"><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${caption}" ${FONT}>${inner}</svg></div><figcaption>${caption}</figcaption></figure>`;
}
function arrowDefs(id = 'arr') {
  return `<defs><marker id="${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor"/></marker><marker id="${id}-open" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10" fill="none" stroke="currentColor" stroke-width="2"/></marker></defs>`;
}
function energyLevels(x, y, gap = 80, w = 150, upperLabel = 'E₂', lowerLabel = 'E₁') {
  return `<line x1="${x}" y1="${y}" x2="${x + w}" y2="${y}" stroke="${c.ink}" stroke-width="3"/><line x1="${x}" y1="${y + gap}" x2="${x + w}" y2="${y + gap}" stroke="${c.ink}" stroke-width="3"/><text x="${x + w + 8}" y="${y + 5}" font-size="18" fill="${c.ink}">${upperLabel}</text><text x="${x + w + 8}" y="${y + gap + 5}" font-size="18" fill="${c.ink}">${lowerLabel}</text>`;
}
function wavy(x, y, len = 34, color = c.rose, up = true) {
  const d = `M ${x} ${y} q 5 -8 10 0 t 10 0 t 10 0 t 10 0 t 10 0`;
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="2.8" stroke-linecap="round" ${up ? '' : `transform="rotate(180 ${x + len / 2} ${y})"`}/>`;
}

const builders = {
  'three-process': () => fig('three-process', `
    ${arrowDefs('tp')}
    <g transform="translate(20,20)">
      <rect width="210" height="210" rx="18" fill="var(--surface-2)"/>
      <text x="105" y="28" text-anchor="middle" font-size="18" font-weight="700" fill="${c.ink}">① 自发辐射</text>
      ${energyLevels(24, 62, 92, 112)}
      <circle cx="62" cy="62" r="9" fill="${c.rose}"/><circle cx="90" cy="62" r="9" fill="${c.rose}"/>
      <path d="M75 74 C 66 98, 95 112, 80 145" fill="none" stroke="${c.rose}" stroke-width="2.6" stroke-dasharray="5 4" marker-end="url(#tp)"/>
      ${wavy(103, 113, 32, c.rose)}<text x="118" y="154" font-size="14" fill="${c.muted}">方向随机</text>
      <text x="105" y="192" text-anchor="middle" font-size="14" fill="${c.muted}">无外来光子诱导</text>
    </g>
    <g transform="translate(250,20)">
      <rect width="210" height="210" rx="18" fill="var(--surface-2)"/>
      <text x="105" y="28" text-anchor="middle" font-size="18" font-weight="700" fill="${c.ink}">② 受激吸收</text>
      ${energyLevels(24, 62, 92, 112)}
      <circle cx="76" cy="154" r="9" fill="${c.primary}"/>
      ${wavy(27, 128, 32, c.amber)}
      <path d="M68 140 C 55 108, 86 92, 75 74" fill="none" stroke="${c.primary}" stroke-width="2.8" marker-end="url(#tp)"/>
      <text x="105" y="192" text-anchor="middle" font-size="14" fill="${c.muted}">吸收光子 → 上能级</text>
    </g>
    <g transform="translate(480,20)">
      <rect width="220" height="210" rx="18" fill="var(--surface-2)"/>
      <text x="110" y="28" text-anchor="middle" font-size="18" font-weight="700" fill="${c.ink}">③ 受激辐射</text>
      ${energyLevels(24, 62, 92, 112)}
      <circle cx="78" cy="62" r="9" fill="${c.rose}"/>
      ${wavy(18, 100, 30, c.amber)}
      <path d="M62 76 C 54 103, 78 120, 69 145" fill="none" stroke="${c.rose}" stroke-width="2.8" marker-end="url(#tp)"/>
      ${wavy(72, 112, 34, c.rose)}${wavy(72, 128, 34, c.rose)}
      <text x="112" y="192" text-anchor="middle" font-size="14" fill="${c.muted}">1 个进 → 2 个同调出</text>
    </g>`, '三种基本辐射过程。先看入射光子是否存在：没有诱导、方向随机的是自发辐射；低能级吸收光子的是受激吸收；入射光子“带队”产生同调光子的是受激辐射。', 720, 250),

  'three-four-level': () => fig('three-four-level', `
    ${arrowDefs('tf')}
    <g transform="translate(20,15)">
      <rect width="325" height="240" rx="18" fill="var(--surface-2)"/>
      <text x="162" y="28" text-anchor="middle" font-size="18" font-weight="700" fill="${c.ink}">三能级：下能级就是基态</text>
      <line x1="55" y1="190" x2="205" y2="190" stroke="${c.ink}" stroke-width="3"/><text x="213" y="195" font-size="17">E₁ 基态</text>
      <line x1="55" y1="128" x2="205" y2="128" stroke="${c.ink}" stroke-width="3"/><text x="213" y="133" font-size="17">E₂ 激光上能级</text>
      <line x1="55" y1="58" x2="205" y2="58" stroke="${c.ink}" stroke-width="3"/><text x="213" y="63" font-size="17">E₃ 泵浦带</text>
      <path d="M80 180 L80 70" stroke="${c.amber}" stroke-width="3" marker-end="url(#tf)"/><text x="92" y="112" font-size="14" fill="${c.amber}">泵浦</text>
      <path d="M130 70 L130 122" stroke="${c.cyan}" stroke-width="3" stroke-dasharray="5 4" marker-end="url(#tf)"/><text x="142" y="94" font-size="14" fill="${c.cyan}">快速弛豫</text>
      <path d="M174 128 L174 180" stroke="${c.rose}" stroke-width="3.2" marker-end="url(#tf)"/><text x="184" y="158" font-size="14" fill="${c.rose}">激光</text>
      <text x="162" y="224" text-anchor="middle" font-size="14" fill="${c.muted}">要抽走 > 50% 基态粒子 → 阈值高</text>
    </g>
    <g transform="translate(375,15)">
      <rect width="325" height="240" rx="18" fill="var(--surface-2)"/>
      <text x="162" y="28" text-anchor="middle" font-size="18" font-weight="700" fill="${c.ink}">四能级：下能级可被快速排空</text>
      <line x1="45" y1="200" x2="185" y2="200" stroke="${c.ink}" stroke-width="3"/><text x="193" y="205" font-size="17">E₀ 基态</text>
      <line x1="45" y1="156" x2="185" y2="156" stroke="${c.ink}" stroke-width="3"/><text x="193" y="161" font-size="17">E₁ 激光下能级</text>
      <line x1="45" y1="104" x2="185" y2="104" stroke="${c.ink}" stroke-width="3"/><text x="193" y="109" font-size="17">E₂ 激光上能级</text>
      <line x1="45" y1="52" x2="185" y2="52" stroke="${c.ink}" stroke-width="3"/><text x="193" y="57" font-size="17">E₃ 泵浦带</text>
      <path d="M68 190 L68 64" stroke="${c.amber}" stroke-width="3" marker-end="url(#tf)"/><text x="78" y="126" font-size="14" fill="${c.amber}">泵浦</text>
      <path d="M108 64 L108 98" stroke="${c.cyan}" stroke-width="3" stroke-dasharray="5 4" marker-end="url(#tf)"/>
      <path d="M144 104 L144 150" stroke="${c.rose}" stroke-width="3.2" marker-end="url(#tf)"/><text x="154" y="134" font-size="14" fill="${c.rose}">激光</text>
      <path d="M108 162 L108 194" stroke="${c.cyan}" stroke-width="3" stroke-dasharray="5 4" marker-end="url(#tf)"/><text x="119" y="182" font-size="14" fill="${c.cyan}">快速排空</text>
      <text x="162" y="228" text-anchor="middle" font-size="14" fill="${c.muted}">下能级几乎空着 → 很容易反转</text>
    </g>`, '三能级与四能级对比。看激光下能级：三能级的下能级是基态，必须抽走一半以上粒子；四能级的下能级不是基态，并能快速排空，所以更容易实现反转。', 720, 270),

  'laser-cavity': () => fig('laser-cavity', `
    ${arrowDefs('lc')}
    <rect x="0" y="0" width="720" height="250" rx="18" fill="var(--surface-2)"/>
    <rect x="168" y="88" width="384" height="74" rx="12" fill="var(--primary-soft)" stroke="${c.primary}" stroke-width="2"/>
    <text x="360" y="117" text-anchor="middle" font-size="18" font-weight="700" fill="${c.ink}">增益介质（已粒子数反转）</text>
    <text x="360" y="143" text-anchor="middle" font-size="15" fill="${c.muted}">受激辐射让往返的光不断“复制”</text>
    <rect x="136" y="58" width="18" height="132" rx="6" fill="${c.ink}"/><text x="145" y="42" text-anchor="middle" font-size="16" fill="${c.ink}">全反镜</text>
    <rect x="566" y="58" width="18" height="132" rx="6" fill="${c.ink}" opacity=".72"/><text x="575" y="42" text-anchor="middle" font-size="16" fill="${c.ink}">输出镜</text>
    <path d="M188 170 H548" stroke="${c.rose}" stroke-width="3" marker-end="url(#lc)"/><path d="M548 82 H188" stroke="${c.rose}" stroke-width="3" marker-end="url(#lc)"/>
    <text x="360" y="202" text-anchor="middle" font-size="14" fill="${c.muted}">光在腔内往返：增益 ≥ 全部损耗，才能起振</text>
    <path d="M574 125 H675" stroke="${c.primary}" stroke-width="7" stroke-linecap="round" opacity=".9"/><path d="M574 125 H675" stroke="${c.rose}" stroke-width="2.5" stroke-linecap="round"/>
    <text x="650" y="105" text-anchor="middle" font-size="16" font-weight="700" fill="${c.primary}">激光输出</text>
    <path d="M280 228 L320 180 M440 228 L400 180" stroke="${c.amber}" stroke-width="3" marker-end="url(#lc)"/><text x="360" y="234" text-anchor="middle" font-size="15" fill="${c.amber}">泵浦能量输入</text>
  `, '激光谐振腔示意。泵浦把能量送入增益介质；受激辐射提供增益；两块反射镜让光往返形成正反馈；输出镜让一部分光透出成为激光。', 720, 250),

  'gaussian-profile': () => fig('gaussian-profile', `
    ${arrowDefs('gp')}
    <rect width="720" height="250" rx="18" fill="var(--surface-2)"/>
    <line x1="55" y1="125" x2="665" y2="125" stroke="${c.muted}" stroke-width="1.5" stroke-dasharray="5 5"/>
    <path d="M60 124 C 180 124, 235 36, 360 36 C 485 36, 540 124, 660 124" fill="none" stroke="${c.primary}" stroke-width="3.2"/>
    <path d="M60 126 C 180 126, 235 214, 360 214 C 485 214, 540 126, 660 126" fill="none" stroke="${c.primary}" stroke-width="3.2"/>
    <path d="M60 124 C 180 124, 235 36, 360 36 C 485 36, 540 124, 660 124 L660 126 C 540 126, 485 214, 360 214 C 235 214, 180 126, 60 126Z" fill="${c.primary}" opacity=".08"/>
    <line x1="360" y1="45" x2="360" y2="205" stroke="${c.rose}" stroke-width="2" stroke-dasharray="4 4"/>
    <text x="360" y="232" text-anchor="middle" font-size="16" fill="${c.rose}">束腰 w₀ 最小，波前是平面</text>
    <line x1="220" y1="65" x2="220" y2="185" stroke="${c.cyan}" stroke-width="2"/><text x="210" y="56" text-anchor="end" font-size="15" fill="${c.cyan}">−z_R</text>
    <line x1="500" y1="65" x2="500" y2="185" stroke="${c.cyan}" stroke-width="2"/><text x="510" y="56" text-anchor="start" font-size="15" fill="${c.cyan}">+z_R</text>
    <text x="500" y="232" text-anchor="middle" font-size="14" fill="${c.muted}">w = √2 w₀</text>
    <text x="612" y="54" text-anchor="middle" font-size="15" fill="${c.ink}">远场发散 θ ≈ λ/(πw₀)</text>
  `, '高斯光束包络。束腰最细，向两侧传播时光斑变宽；在瑞利长度 z_R 处光斑增大为 √2 倍。束腰越细，远场发散越快。', 720, 250),

  'stability-map': () => fig('stability-map', `
    ${arrowDefs('sm')}
    <rect width="720" height="250" rx="18" fill="var(--surface-2)"/>
    <line x1="360" y1="30" x2="360" y2="218" stroke="${c.muted}" stroke-width="1.8"/><line x1="60" y1="124" x2="670" y2="124" stroke="${c.muted}" stroke-width="1.8"/>
    <text x="678" y="128" font-size="16" fill="${c.muted}">g₁</text><text x="368" y="27" font-size="16" fill="${c.muted}">g₂</text>
    <path d="M360 124 C 400 46, 438 46, 478 124 C 438 202, 400 202, 360 124 Z" fill="${c.green}" opacity=".13" stroke="${c.green}" stroke-width="2"/>
    <path d="M360 124 C 320 46, 282 46, 242 124 C 282 202, 320 202, 360 124 Z" fill="${c.green}" opacity=".13" stroke="${c.green}" stroke-width="2"/>
    <path d="M60 36 Q 360 72 660 214" fill="none" stroke="${c.rose}" stroke-width="2.4" stroke-dasharray="7 5"/><path d="M660 36 Q 360 72 60 214" fill="none" stroke="${c.rose}" stroke-width="2.4" stroke-dasharray="7 5"/>
    <text x="515" y="63" font-size="15" fill="${c.green}" font-weight="700">稳定：0 &lt; g₁g₂ &lt; 1</text>
    <text x="470" y="180" font-size="15" fill="${c.muted}">双曲边界 g₁g₂ = 1</text>
    <circle cx="360" cy="124" r="5" fill="${c.rose}"/><text x="375" y="146" font-size="14" fill="${c.rose}">(0,0) 共焦临界</text>
    <circle cx="500" cy="124" r="5" fill="${c.amber}"/><text x="510" y="146" font-size="14" fill="${c.amber}">(1,1) 平平临界</text>
  `, '稳定性相图。横轴 g₁、纵轴 g₂；两个绿色叶形区域满足 0 < g₁g₂ < 1，是稳定腔。边界 g₁g₂ = 0 或 1 是临界腔。', 720, 250),

  'gain-curve': () => fig('gain-curve', `
    ${arrowDefs('gc')}
    <rect width="720" height="240" rx="18" fill="var(--surface-2)"/>
    <g transform="translate(35,20)">
      <text x="150" y="20" text-anchor="middle" font-size="17" font-weight="700" fill="${c.ink}">均匀加宽</text>
      <line x1="30" y1="175" x2="300" y2="175" stroke="${c.muted}" stroke-width="1.5"/><line x1="30" y1="175" x2="30" y2="40" stroke="${c.muted}" stroke-width="1.5"/>
      <path d="M35 170 C 95 35, 225 35, 285 170" fill="none" stroke="${c.primary}" stroke-width="3"/>
      <path d="M35 170 C 95 94, 225 94, 285 170" fill="none" stroke="${c.rose}" stroke-width="3" stroke-dasharray="6 4"/>
      <text x="155" y="60" font-size="14" fill="${c.primary}">小信号 g₀(ν)</text><text x="174" y="114" font-size="14" fill="${c.rose}">强光：整条下压</text>
      <text x="155" y="207" text-anchor="middle" font-size="14" fill="${c.muted}">g = g₀ / (1 + I/Iₛ)</text>
    </g>
    <g transform="translate(385,20)">
      <text x="150" y="20" text-anchor="middle" font-size="17" font-weight="700" fill="${c.ink}">非均匀加宽</text>
      <line x1="30" y1="175" x2="300" y2="175" stroke="${c.muted}" stroke-width="1.5"/><line x1="30" y1="175" x2="30" y2="40" stroke="${c.muted}" stroke-width="1.5"/>
      <path d="M35 170 C 95 35, 225 35, 285 170" fill="none" stroke="${c.primary}" stroke-width="3"/>
      <path d="M165 175 C 160 108, 175 84, 187 84 C 199 84, 214 108, 209 175" fill="none" stroke="${c.rose}" stroke-width="3" stroke-dasharray="6 4"/>
      <circle cx="187" cy="87" r="4" fill="${c.rose}"/><text x="206" y="74" font-size="14" fill="${c.rose}">烧孔</text>
      <text x="150" y="207" text-anchor="middle" font-size="14" fill="${c.muted}">g = g₀ / √(1 + I/Iₛ)</text>
    </g>
  `, '均匀与非均匀加宽饱和对比。均匀加宽中所有原子共享同一增益库，强光使整条曲线一起下压；非均匀加宽中强光只耗尽共振的那部分原子，在增益曲线上烧出一个孔。', 720, 240),

  'qswitch-sequence': () => fig('qswitch-sequence', `
    ${arrowDefs('qs')}
    <rect width="720" height="250" rx="18" fill="var(--surface-2)"/>
    <line x1="55" y1="200" x2="675" y2="200" stroke="${c.muted}" stroke-width="1.8" marker-end="url(#qs)"/><text x="678" y="220" text-anchor="end" font-size="14" fill="${c.muted}">时间 →</text>
    <line x1="55" y1="200" x2="55" y2="35" stroke="${c.muted}" stroke-width="1.8"/><text x="62" y="36" font-size="14" fill="${c.muted}">能量 / 光强</text>
    <rect x="55" y="35" width="390" height="165" fill="${c.amber}" opacity=".06"/>
    <path d="M60 190 C 140 186, 250 90, 430 66" fill="none" stroke="${c.amber}" stroke-width="3.5"/><text x="230" y="94" font-size="15" fill="${c.amber}">反转粒子数 / 储能 ↑</text>
    <path d="M60 195 C 170 195, 320 194, 444 193" fill="none" stroke="${c.cyan}" stroke-width="3"/><text x="180" y="220" font-size="15" fill="${c.cyan}">低 Q：损耗大，暂不出光</text>
    <line x1="445" y1="42" x2="445" y2="202" stroke="${c.rose}" stroke-width="2.5" stroke-dasharray="6 4"/><text x="445" y="30" text-anchor="middle" font-size="15" font-weight="700" fill="${c.rose}">Q 开关打开</text>
    <path d="M445 190 C 460 188, 468 72, 485 58 C 503 78, 510 181, 535 195 C 565 202, 640 198, 670 199" fill="none" stroke="${c.rose}" stroke-width="3.4"/>
    <text x="500" y="50" text-anchor="middle" font-size="15" fill="${c.rose}">ns 巨脉冲</text>
    <text x="590" y="184" text-anchor="middle" font-size="14" fill="${c.muted}">高 Q：阈值骤降</text>
  `, '调 Q 时序。先保持低 Q（高损耗）让泵浦积累反转储能；在适当时刻迅速提高 Q，阈值骤降，储能以纳秒级巨脉冲释放。', 720, 250),

  'modelock-trains': () => fig('modelock-trains', `
    ${arrowDefs('ml')}
    <rect width="720" height="250" rx="18" fill="var(--surface-2)"/>
    <text x="36" y="36" font-size="17" font-weight="700" fill="${c.ink}">相位随机：光强忽高忽低</text>
    <line x1="36" y1="122" x2="684" y2="122" stroke="${c.muted}" stroke-width="1.3"/>
    <path d="M38 108 C 60 104, 68 62, 88 98 S 118 140, 140 110 S 180 72, 204 114 S 245 138, 270 98 S 308 56, 340 110 S 375 136, 405 104 S 450 86, 476 115 S 520 131, 550 104 S 600 70, 628 112 S 658 128, 682 105" fill="none" stroke="${c.violet}" stroke-width="2.5"/>
    <text x="36" y="172" font-size="17" font-weight="700" fill="${c.ink}">相位锁定：周期性超短脉冲</text>
    <line x1="36" y1="222" x2="684" y2="222" stroke="${c.muted}" stroke-width="1.3"/>
    <path d="M38 220 H84 L90 220 L96 164 L102 220 H226 L232 220 L238 164 L244 220 H368 L374 220 L380 164 L386 220 H510 L516 220 L522 164 L528 220 H652 L658 220 L664 164 L670 220 H684" fill="none" stroke="${c.rose}" stroke-width="2.7" stroke-linejoin="round"/>
    <text x="680" y="236" text-anchor="end" font-size="14" fill="${c.muted}">相邻脉冲间隔 = 2nL/c</text>
  `, '锁模前后对比。上方各纵模相位随机，叠加后光强起伏；下方把相邻纵模相位差锁定，所有模式周期性同相叠加，形成间隔由腔长决定的超短脉冲序列。', 720, 250),

  'modulation-chain': () => fig('modulation-chain', `
    ${arrowDefs('mc')}
    <rect width="720" height="230" rx="18" fill="var(--surface-2)"/>
    <g font-size="16" text-anchor="middle" fill="${c.ink}">
      <rect x="35" y="72" width="118" height="64" rx="12" fill="${c.paper}" stroke="${c.primary}" stroke-width="2"/><text x="94" y="100">起偏器</text><text x="94" y="121" font-size="13" fill="${c.muted}">只留一个方向</text>
      <rect x="200" y="64" width="166" height="80" rx="12" fill="${c.primarySoft}" stroke="${c.primary}" stroke-width="2"/><text x="283" y="96">电光晶体</text><text x="283" y="120" font-size="13" fill="${c.muted}">电压 → 相位延迟 δ</text>
      <rect x="413" y="72" width="118" height="64" rx="12" fill="${c.paper}" stroke="${c.primary}" stroke-width="2"/><text x="472" y="100">检偏器</text><text x="472" y="121" font-size="13" fill="${c.muted}">偏振 → 光强</text>
      <rect x="580" y="72" width="105" height="64" rx="12" fill="${c.rose}" opacity=".12" stroke="${c.rose}" stroke-width="2"/><text x="632" y="100">已调光</text><text x="632" y="121" font-size="13" fill="${c.rose}">I ∝ 1 − cos δ</text>
    </g>
    <path d="M94 139 V182 H283 V148" fill="none" stroke="${c.amber}" stroke-width="2.5"/><text x="188" y="203" text-anchor="middle" font-size="15" fill="${c.amber}">外加调制电压 V(t)</text>
    <line x1="10" y1="104" x2="34" y2="104" stroke="${c.rose}" stroke-width="4"/><path d="M153 104 H199" stroke="${c.rose}" stroke-width="4" marker-end="url(#mc)"/><path d="M366 104 H412" stroke="${c.rose}" stroke-width="4" marker-end="url(#mc)"/><path d="M531 104 H579" stroke="${c.rose}" stroke-width="4" marker-end="url(#mc)"/><path d="M685 104 H716" stroke="${c.rose}" stroke-width="4" marker-end="url(#mc)"/>
    <text x="360" y="34" text-anchor="middle" font-size="18" font-weight="700" fill="${c.ink}">电光强度调制：把“偏振旋转”翻译成“明暗变化”</text>
  `, '电光强度调制器结构。起偏器先把光变成线偏振；电光晶体在电压下产生与电压有关的相位延迟；检偏器把偏振态变化转换为输出光强变化。', 720, 230),

  'faraday-isolator': () => fig('faraday-isolator', `
    ${arrowDefs('fi')}
    <rect width="720" height="250" rx="18" fill="var(--surface-2)"/>
    <text x="30" y="34" font-size="17" font-weight="700" fill="${c.green}">正向：顺利通过</text>
    <path d="M32 92 H665" stroke="${c.green}" stroke-width="3" marker-end="url(#fi)"/>
    <rect x="128" y="66" width="105" height="52" rx="10" fill="${c.paper}" stroke="${c.primary}" stroke-width="2"/><text x="180" y="98" text-anchor="middle" font-size="15">起偏器 0°</text>
    <rect x="288" y="60" width="160" height="64" rx="10" fill="${c.primarySoft}" stroke="${c.primary}" stroke-width="2"/><text x="368" y="87" text-anchor="middle" font-size="15">法拉第旋转器</text><text x="368" y="108" text-anchor="middle" font-size="13" fill="${c.muted}">磁场 → 旋转 +45°</text>
    <rect x="505" y="66" width="110" height="52" rx="10" fill="${c.paper}" stroke="${c.primary}" stroke-width="2"/><text x="560" y="98" text-anchor="middle" font-size="15">检偏器 45°</text>
    <text x="368" y="154" text-anchor="middle" font-size="14" fill="${c.muted}">出射偏振 = 45°，与检偏器透光轴一致</text>
    <text x="30" y="192" font-size="17" font-weight="700" fill="${c.rose}">反向：被挡住</text>
    <path d="M665 222 H225" stroke="${c.rose}" stroke-width="3" marker-end="url(#fi)"/>
    <rect x="505" y="202" width="110" height="42" rx="10" fill="${c.paper}" stroke="${c.muted}" stroke-width="1.6"/><text x="560" y="229" text-anchor="middle" font-size="14">反向经过检偏器</text>
    <rect x="288" y="196" width="160" height="56" rx="10" fill="${c.primarySoft}" stroke="${c.primary}" stroke-width="2"/><text x="368" y="219" text-anchor="middle" font-size="14">同向再转 +45°</text><text x="368" y="239" text-anchor="middle" font-size="13" fill="${c.muted}">总共 90°</text>
    <rect x="128" y="205" width="105" height="44" rx="10" fill="${c.rose}" opacity=".14" stroke="${c.rose}" stroke-width="2"/><text x="180" y="232" text-anchor="middle" font-size="14" fill="${c.rose}">回到起偏器：阻断</text>
  `, '法拉第隔离器。正向光先通过 0° 起偏器，法拉第介质把偏振转 +45°，正好通过 45° 检偏器；反射光反向回来时，因法拉第旋转的非互易性仍同向转 +45°，总旋转 90°，被起偏器挡住。', 720, 250),

  'shg-levels': () => fig('shg-levels', `
    ${arrowDefs('sh')}
    <rect width="720" height="240" rx="18" fill="var(--surface-2)"/>
    <g transform="translate(35,15)">
      <line x1="70" y1="190" x2="260" y2="190" stroke="${c.ink}" stroke-width="3"/><text x="270" y="195" font-size="17">基态</text>
      <line x1="70" y1="54" x2="260" y2="54" stroke="${c.muted}" stroke-width="2" stroke-dasharray="6 5"/><text x="270" y="59" font-size="16" fill="${c.muted}">虚能级</text>
      <path d="M105 184 V140" stroke="${c.primary}" stroke-width="3" marker-end="url(#sh)"/><path d="M128 184 V140" stroke="${c.primary}" stroke-width="3" marker-end="url(#sh)"/>
      <path d="M105 132 V64" stroke="${c.amber}" stroke-width="3" marker-end="url(#sh)"/><path d="M128 132 V64" stroke="${c.amber}" stroke-width="3" marker-end="url(#sh)"/>
      <path d="M215 64 V184" stroke="${c.rose}" stroke-width="4" marker-end="url(#sh)"/>
      <text x="115" y="112" text-anchor="middle" font-size="14" fill="${c.amber}">2ω 光子</text><text x="236" y="122" font-size="14" fill="${c.rose}">2ω 输出</text>
      <text x="160" y="225" text-anchor="middle" font-size="14" fill="${c.muted}">两个 ω 光子 → 一个 2ω 光子</text>
    </g>
    <g transform="translate(380,40)">
      <text x="150" y="22" text-anchor="middle" font-size="17" font-weight="700" fill="${c.ink}">相位匹配：沿途产生的 2ω 要同相叠加</text>
      <path d="M10 68 H300" stroke="${c.primary}" stroke-width="3" marker-end="url(#sh)"/><text x="305" y="74" font-size="15" fill="${c.primary}">kω</text>
      <path d="M10 105 H300" stroke="${c.rose}" stroke-width="3" marker-end="url(#sh)"/><text x="305" y="111" font-size="15" fill="${c.rose}">k₂ω</text>
      <path d="M10 143 H300" stroke="${c.green}" stroke-width="3" marker-end="url(#sh)"/><text x="305" y="149" font-size="15" fill="${c.green}">2kω</text>
      <text x="150" y="183" text-anchor="middle" font-size="15" fill="${c.muted}">匹配：k₂ω = 2kω ⇔ n(2ω) = n(ω)</text>
    </g>
  `, '倍频能级与相位匹配。两个基频光子经虚能级合成一个二倍频光子，波长减半；要让晶体各处产生的倍频光同相叠加，必须满足 Δk = 2kω − k₂ω = 0，等价于两种频率的折射率相等。', 720, 240),

  'fiber-structure': () => fig('fiber-structure', `
    ${arrowDefs('fb')}
    <rect width="720" height="250" rx="18" fill="var(--surface-2)"/>
    <g transform="translate(32,25)">
      <circle cx="110" cy="100" r="92" fill="var(--primary-soft)" stroke="${c.primary}" stroke-width="2"/>
      <circle cx="110" cy="100" r="55" fill="var(--paper)" stroke="${c.primary}" stroke-width="2.5"/>
      <circle cx="110" cy="100" r="46" fill="${c.cyan}" opacity=".22"/>
      <text x="110" y="99" text-anchor="middle" font-size="16" font-weight="700">纤芯 n₁</text><text x="110" y="117" text-anchor="middle" font-size="13" fill="${c.muted}">高折射率</text>
      <text x="110" y="170" text-anchor="middle" font-size="15" fill="${c.primary}">包层 n₂ &lt; n₁</text>
      <text x="110" y="224" text-anchor="middle" font-size="14" fill="${c.muted}">截面：光被限制在纤芯</text>
    </g>
    <g transform="translate(285,20)">
      <text x="190" y="22" text-anchor="middle" font-size="17" font-weight="700" fill="${c.ink}">纵剖面：全反射把光“折返”前进</text>
      <rect x="20" y="64" width="360" height="68" fill="${c.primarySoft}" stroke="${c.primary}" stroke-width="2"/><rect x="20" y="84" width="360" height="28" fill="${c.cyan}" opacity=".25"/>
      <path d="M30 98 L105 70 L180 126 L255 70 L330 126 L385 95" fill="none" stroke="${c.rose}" stroke-width="3"/>
      <line x1="20" y1="64" x2="20" y2="164" stroke="${c.muted}" stroke-width="1.5"/><text x="20" y="184" font-size="14" fill="${c.muted}">入射端</text>
      <text x="190" y="210" text-anchor="middle" font-size="14" fill="${c.muted}">全反射条件：入射角 &gt; 临界角 θ_c，sin θ_c = n₂/n₁</text>
      <path d="M20 44 L90 44 M20 44 L20 64" stroke="${c.amber}" stroke-width="2.5"/><text x="58" y="36" text-anchor="middle" font-size="14" fill="${c.amber}">NA 决定接收角</text>
    </g>
  `, '光纤结构与传光原理。纤芯折射率略高于包层，光在纤芯—包层界面发生全反射而向前传播；数值孔径 NA 越大，可接收的入射光锥越宽。', 720, 250),

  'semiconductor-structure': () => fig('semiconductor-structure', `
    ${arrowDefs('ss')}
    <rect width="720" height="250" rx="18" fill="var(--surface-2)"/>
    <text x="360" y="32" text-anchor="middle" font-size="18" font-weight="700" fill="${c.ink}">双异质结：同时限制载流子与光</text>
    <rect x="90" y="62" width="170" height="106" rx="8" fill="${c.violet}" opacity=".14" stroke="${c.violet}" stroke-width="2"/><text x="175" y="104" text-anchor="middle" font-size="17" font-weight="700">p 型包层</text><text x="175" y="128" text-anchor="middle" font-size="14" fill="${c.muted}">宽带隙、低折射率</text>
    <rect x="260" y="62" width="200" height="106" rx="8" fill="${c.rose}" opacity=".15" stroke="${c.rose}" stroke-width="2"/><text x="360" y="100" text-anchor="middle" font-size="17" font-weight="700">有源层</text><text x="360" y="124" text-anchor="middle" font-size="14" fill="${c.muted}">窄带隙、高折射率</text><text x="360" y="146" text-anchor="middle" font-size="13" fill="${c.rose}">电子 + 空穴 → 复合发光</text>
    <rect x="460" y="62" width="170" height="106" rx="8" fill="${c.primary}" opacity=".12" stroke="${c.primary}" stroke-width="2"/><text x="545" y="104" text-anchor="middle" font-size="17" font-weight="700">n 型包层</text><text x="545" y="128" text-anchor="middle" font-size="14" fill="${c.muted}">宽带隙、低折射率</text>
    <path d="M105 186 H300" stroke="${c.violet}" stroke-width="3" marker-end="url(#ss)"/><text x="200" y="211" font-size="15" fill="${c.violet}">空穴注入 →</text>
    <path d="M620 186 H420" stroke="${c.primary}" stroke-width="3" marker-end="url(#ss)"/><text x="520" y="211" font-size="15" fill="${c.primary}">← 电子注入</text>
    <path d="M360 52 V44" stroke="${c.rose}" stroke-width="4"/><path d="M360 44 L330 30 M360 44 L390 30" stroke="${c.rose}" stroke-width="3" marker-end="url(#ss)"/><text x="360" y="20" text-anchor="middle" font-size="13" fill="${c.rose}">端面出光</text>
  `, '双异质结半导体激光器。窄带隙有源层夹在两层宽带隙、低折射率的包层中：势垒把电子和空穴限制在有源层，折射率差形成波导把光场也限制在有源区。', 720, 250),

  'edfa-chain': () => fig('edfa-chain', `
    ${arrowDefs('ed')}
    <rect width="720" height="230" rx="18" fill="var(--surface-2)"/>
    <path d="M25 112 H675" stroke="${c.rose}" stroke-width="3.4" marker-end="url(#ed)"/><text x="26" y="91" font-size="15" fill="${c.rose}">1550 nm 信号光</text>
    <rect x="178" y="82" width="120" height="60" rx="12" fill="${c.primarySoft}" stroke="${c.primary}" stroke-width="2"/><text x="238" y="109" text-anchor="middle" font-size="15">WDM 合波</text><text x="238" y="129" text-anchor="middle" font-size="13" fill="${c.muted}">信号 + 泵浦</text>
    <rect x="320" y="74" width="160" height="76" rx="14" fill="${c.rose}" opacity=".13" stroke="${c.rose}" stroke-width="2"/><text x="400" y="103" text-anchor="middle" font-size="16" font-weight="700">掺铒光纤 EDF</text><text x="400" y="126" text-anchor="middle" font-size="13" fill="${c.muted}">Er³⁺ 受激辐射放大</text>
    <rect x="522" y="82" width="110" height="60" rx="12" fill="${c.paper}" stroke="${c.muted}" stroke-width="2"/><text x="577" y="109" text-anchor="middle" font-size="15">隔离器</text><text x="577" y="129" text-anchor="middle" font-size="13" fill="${c.muted}">挡反射</text>
    <path d="M70 194 H238 V150" fill="none" stroke="${c.amber}" stroke-width="2.7" marker-end="url(#ed)"/><text x="110" y="217" font-size="15" fill="${c.amber}">980 / 1480 nm 泵浦</text>
    <text x="400" y="44" text-anchor="middle" font-size="16" font-weight="700" fill="${c.ink}">全光放大：光进 → 光出，不经过电转换</text>
  `, '掺铒光纤放大器。1550 nm 信号光与 980/1480 nm 泵浦光经 WDM 合波进入掺铒光纤，Er³⁺ 粒子数反转后通过受激辐射放大信号，输出端用隔离器阻挡反射。', 720, 230)
};

export function diagramHtml(key) {
  const fn = builders[key];
  return fn ? fn() : `<div class="callout callout-warn"><div class="callout-head">图示加载失败</div><div class="callout-body"><p>未知图示：${key}</p></div></div>`;
}
export const diagramKeys = Object.keys(builders);
