export const EXAM_DATE = '2026-12-30';

export const planTasks = [
  {
    id: 'd27-eve',
    date: '12 月 27 日 · 今晚',
    slot: '约 3 小时',
    title: '先搭地基，再点亮第一束激光',
    detail: '零基础预备 4 节 + 激光如何产生 5 节。先把“光子—能级—反转—阈值”这条主线串起来，再完成专项一。',
    lessons: ['p01', 'p02', 'p03', 'p04', 'l01', 'l02', 'l03', 'l04', 'l05'],
    practice: 'special-1',
    practiceLabel: '专项一 · 激光基本原理',
    minutes: 180,
    tone: 'rose'
  },
  {
    id: 'd28-am',
    date: '12 月 28 日 · 上午',
    slot: '约 3 小时',
    title: '攻克光腔、高斯光束与选模',
    detail: '这是计算题第一座大山：稳定判据、纵模间隔、w(z)、z_R、θ、q 参数。每道例题先遮住答案自己写一遍。',
    lessons: ['c01', 'c02', 'c03', 'c04', 'c05', 'c06', 'c07'],
    practice: 'special-2',
    practiceLabel: '专项二 · 谐振腔与高斯光束',
    minutes: 180,
    tone: 'violet'
  },
  {
    id: 'd28-pm',
    date: '12 月 28 日 · 下午',
    slot: '约 2.5 小时',
    title: '把加宽、烧孔、饱和与模式竞争讲顺',
    detail: '先分清均匀/非均匀，再记两条饱和公式；把阈值、纵模数、模式竞争和弛豫振荡连成因果链。',
    lessons: ['g01', 'g02', 'g03', 'g04', 'g05', 'g06'],
    practice: 'special-3',
    practiceLabel: '专项三 · 谱线加宽、增益与振荡',
    minutes: 150,
    tone: 'amber'
  },
  {
    id: 'd28-eve',
    date: '12 月 28 日 · 晚上',
    slot: '约 2.5 小时',
    title: '放大器、调 Q 与锁模：从连续到巨脉冲',
    detail: '记住调 Q 管“腔损耗/Q 值”，锁模管“纵模相位”。两条线不要混，公式和单位要能自己写。',
    lessons: ['g07', 'g08', 'g09', 'g10'],
    practice: 'special-4',
    practiceLabel: '专项四 · 放大、调 Q 与锁模',
    minutes: 150,
    tone: 'orange'
  },
  {
    id: 'd29-am',
    date: '12 月 29 日 · 上午',
    slot: '约 3 小时',
    title: '调制、稳频与非线性：学会“控制光”',
    detail: '电光/声光/磁光三套结构要会画；稳频抓参考谱线和闭环；倍频抓相位匹配与 sinc²。',
    lessons: ['t01', 't02', 't03', 't04', 't05', 't06'],
    practice: 'special-5',
    practiceLabel: '专项五 · 调制、稳频与非线性',
    minutes: 180,
    tone: 'cyan'
  },
  {
    id: 'd29-pm',
    date: '12 月 29 日 · 下午',
    slot: '约 2.5 小时',
    title: '光纤与典型器件：抓住 NA、V、损耗、色散',
    detail: '光纤计算题优先拿分；器件题用“波长—特点—应用”三列表记忆，半导体抓双异质结、阈值、DFB/VCSEL。',
    lessons: ['d01', 'd02', 'd03', 'd04', 'd05'],
    practice: 'special-6',
    practiceLabel: '专项六 · 光纤传输与典型器件',
    minutes: 150,
    tone: 'green'
  },
  {
    id: 'd29-eve',
    date: '12 月 29 日 · 晚上',
    slot: '90 分钟 + 复盘',
    title: '综合卷一：按考试节奏完整做一遍',
    detail: '限时 90 分钟，先做会做的，计算题写公式和单位。交卷后只做一件事：把错题对应的知识点重新讲一遍。',
    lessons: [],
    practice: 'paper-1',
    practiceLabel: '综合卷一 · 限时模考',
    minutes: 120,
    tone: 'blue'
  },
  {
    id: 'd30-final',
    date: '12 月 30 日 · 考前',
    slot: '轻量速记，不碰新难题',
    title: '只看错题本、公式卡和高频易错填空',
    detail: '不再开新坑。过一遍公式速查、填空第 7 组和错题本；如果还有余力，做综合卷二的错题回炉。',
    lessons: [],
    practice: 'fills:7',
    practiceLabel: '填空第 7 组 · 高频易错',
    minutes: 60,
    tone: 'ink'
  }
];

export function shanghaiDateKey(d = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
  const o = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${o.year}-${o.month}-${o.day}`;
}
export function daysUntilExam(d = new Date()) {
  const today = shanghaiDateKey(d);
  const a = Date.UTC(...today.split('-').map((x, i) => i === 1 ? Number(x) - 1 : Number(x)));
  const b = Date.UTC(2026, 11, 30);
  return Math.round((b - a) / 86400000);
}
export function currentPlanTask(d = new Date()) {
  const key = shanghaiDateKey(d);
  if (key < '2026-12-27') return planTasks[0];
  if (key === '2026-12-27') return planTasks[0];
  if (key === '2026-12-28') {
    const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Shanghai', hour: '2-digit', hour12: false }).format(d));
    return hour < 12 ? planTasks[1] : hour < 18 ? planTasks[2] : planTasks[3];
  }
  if (key === '2026-12-29') {
    const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Shanghai', hour: '2-digit', hour12: false }).format(d));
    return hour < 12 ? planTasks[4] : hour < 18 ? planTasks[5] : planTasks[6];
  }
  if (key === '2026-12-30') return planTasks[7];
  return planTasks[7];
}
export function examStatus(d = new Date()) {
  const days = daysUntilExam(d);
  if (days > 1) return { days, label: `还有 ${days} 天`, note: '按 12 月 30 日开考倒排' };
  if (days === 1) return { days, label: '还有 1 天', note: '明天考试：只做回炉，不开新坑' };
  if (days === 0) return { days, label: '今天考试', note: '稳住，先拿会做的分' };
  return { days: 0, label: '考试已开始', note: '把这份复习站留作长期回看' };
}
