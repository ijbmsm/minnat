/**
 * 운 흐름 엔진 — 해마다·달마다·날마다 "총운·연애·재물·일" 점수를 계산으로 낸다. 순수 함수 (IO 없음).
 *
 * 왜 따로 만들었나: 예전엔 연애·직업 풀이의 "인연이 들어오는 해" 같은 시기를 AI 가 세운 두 해만 보고
 * 지어냈다. 같은 사주를 다시 풀면 연도가 바뀌었다 (2026-12-16 사용자 피드백). 이제 시기는 이 파일이
 * 정하고, AI 는 여기 나온 연도만 쓴다. 화면의 흐름 그래프·달력도 같은 점수를 본다.
 *
 * 점수 구성 (0~100, 50 = 보통):
 *   1) 오행 — 들어오는 운의 천간(40%)·지지(60%) 오행이 용신이면 +, 희신(용신을 돕는 오행) 조금 +,
 *      기신이면 −, 구신(기신을 돕는 오행) 조금 −. 용신이 없는 중화 사주는 원국에 적은 오행이 +.
 *   2) 십신 — 영역마다 반기는 십신이 다르다. 연애: 배우자성(여 관성·남 재성), 재물: 재성·식상
 *      (신강일수록 +, 신약이면 재다신약이라 덜 +), 일: 관성·인성·식상 (신강약에 따라 다르게).
 *   3) 원국과의 합충 — 일지(배우자 자리) 합은 연애 +, 충은 연애 −. 월지(일하는 자리) 충은 일 −.
 *      천간합(운의 천간이 일간과 합)은 연애 +.
 *   4) 층 — 한 해 점수엔 그해 대운이 30%, 한 달엔 그해가 35%, 하루엔 그달이 40% 섞인다.
 *
 * 전통 명리의 일반 원칙을 단순화한 점수라 "참고용 흐름"이다. 단정 표현은 화면·AI 쪽에서 막는다.
 */
import {
  STEMS, BRANCHES, STEM_DATA, BRANCH_DATA, GENERATES,
  type Element, type Stem, type Branch, type Sipshin,
} from './constants';
import { getSipshin, getBranchSipshin } from './sipshin';
import type { ChartFacts } from './chart';
import type { YongSinResult, BodyStrength } from './advanced';

export type FlowDomain = 'total' | 'love' | 'money' | 'career';
export const FLOW_DOMAINS: readonly FlowDomain[] = ['total', 'career', 'money', 'love']; // 화면 순서 = 총운 · 일 · 돈 · 연애 (writing-standard DOMAIN_NAMES)
export const FLOW_DOMAIN_LABEL: Record<FlowDomain, string> = {
  total: '총운', love: '연애', money: '돈', career: '일',
};

export type FlowTone = '대길' | '길' | '평' | '주의';

export interface FlowReason {
  text:  string;
  delta: number;
}

export interface FlowPoint {
  /** 'Y2027' · 'M2027-03' · 'D2027-03-14' · 'L3' (대운 순번) */
  key:     string;
  year:    number;
  month?:  number;
  day?:    number;
  stem:    Stem;
  branch:  Branch;
  scores:  Record<FlowDomain, number>;
  /** 영역별로 점수를 가장 크게 움직인 이유 (최대 2개, 쉬운 말) */
  reasons: Record<FlowDomain, FlowReason[]>;
  tone:    Record<FlowDomain, FlowTone>;
}

/** 흐름 계산에 필요한 원국 정보 — ChartFacts 와 SajuFactSheet 양쪽에서 만들 수 있게 최소로. */
export interface FlowInput {
  dayStem:      Stem;
  /** 원국 지지 (궁 이름과 함께) */
  branches:     Array<{ palace: '년' | '월' | '일' | '시'; branch: Branch }>;
  bodyStrength: BodyStrength;
  yongSin:      Pick<YongSinResult, 'yongsin' | 'gisin'>;
  /** 오행 세력 비율 (중화 사주의 보완 오행 판단) */
  ratios:       Record<Element, number>;
  /** 원국에 정관이 있는지 (상관견관 판단) */
  hasJeonggwan: boolean;
  daeun:        Array<{ startYear: number; stem: Stem; branch: Branch }>;
  sex:          'male' | 'female';
  /**
   * 지금 짝이 있는지 — 점수는 그대로, 연애 이유 문장만 바뀐다 ("인연이 들어오기 쉬워요" → "부부 사이에 믿음이 쌓이기 쉬워요").
   * 없으면 예전 문장 그대로다. 2026-12-24 플랜 P3
   */
  partner?:     'dating' | 'married';
}

export function flowInputFromChart(chart: ChartFacts, sex: 'male' | 'female', partner?: 'dating' | 'married'): FlowInput {
  return {
    ...(partner ? { partner } : {}),
    dayStem:      chart.fp.day.stem,
    branches:     chart.pillars.map(p => ({ palace: p.palace, branch: p.branch })),
    bodyStrength: chart.advanced.bodyStrength,
    yongSin:      chart.advanced.yongSin,
    ratios:       chart.advanced.strengths.ratios,
    hasJeonggwan: (chart.tenGodCounts['정관'] ?? 0) > 0,
    daeun:        chart.daeun.map(d => ({ startYear: d.startYear, stem: d.stem, branch: d.branch })),
    sex,
  };
}

/** SajuFactSheet 모양(구조적으로 같은 필드)에서 만든다 — prompt.ts 용. 순환 import 를 피하려고 타입을 풀어 씀. */
export function flowInputFromFacts(fs: {
  dayMaster: { stem: Stem };
  pillars: Array<{ palace: '년' | '월' | '일' | '시'; branch: Branch }>;
  bodyStrength: BodyStrength;
  advanced: { yongSin: Pick<YongSinResult, 'yongsin' | 'gisin'>; strengths: { ratios: Record<Element, number> } };
  tenGodCounts: Partial<Record<Sipshin, number>>;
  daeun: Array<{ startYear: number; stem: Stem; branch: Branch }>;
}, sex: 'male' | 'female', partner?: 'dating' | 'married'): FlowInput {
  return {
    ...(partner ? { partner } : {}),
    dayStem:      fs.dayMaster.stem,
    branches:     fs.pillars.map(p => ({ palace: p.palace, branch: p.branch })),
    bodyStrength: fs.bodyStrength,
    yongSin:      fs.advanced.yongSin,
    ratios:       fs.advanced.strengths.ratios,
    hasJeonggwan: (fs.tenGodCounts['정관'] ?? 0) > 0,
    daeun:        fs.daeun.map(d => ({ startYear: d.startYear, stem: d.stem, branch: d.branch })),
    sex,
  };
}

// ── 간지 계산 (설기표 없이) ──

const mod = (n: number, m: number) => ((n % m) + m) % m;

function gzOf(stemIdx: number, branchIdx: number): number {
  for (let g = 0; g < 60; g++) if (g % 10 === stemIdx && g % 12 === branchIdx) return g;
  throw new Error('invalid stem/branch parity');
}

export function yearPillarOf(year: number): { stem: Stem; branch: Branch } {
  const gz = mod(year - 4, 60);
  return { stem: STEMS[gz % 10], branch: BRANCHES[gz % 12] };
}

/**
 * 양력 y년 m월 "대부분을 차지하는" 월주 — 그달 15일 기준.
 * 절입(소한·입춘·경칩…)은 해마다 4~8일이라 15일은 늘 그달 절기 안이다. 1월은 아직 지난해(입춘 전).
 */
export function monthPillarOf(year: number, month: number): { stem: Stem; branch: Branch } {
  const sajuYear = month === 1 ? year - 1 : year;
  const yearStemIdx = mod(sajuYear - 4, 10);
  const branchIdx = month % 12;                 // 1월=축, 2월=인 … 12월=자
  const fromIn = mod(branchIdx - 2, 12);         // 인월부터 몇 번째
  const stemIdx = mod((yearStemIdx % 5) * 2 + 2 + fromIn, 10); // 오호둔
  return { stem: STEMS[stemIdx], branch: BRANCHES[branchIdx] };
}

/** 양력 날짜의 일진 (율리우스 적일 기준, engine 의 DAY_PILLAR_OFFSET 과 같은 49) */
export function dayPillarOf(year: number, month: number, day: number): { stem: Stem; branch: Branch } {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  const jdn = day + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
  const gz = mod(jdn + 49, 60);
  return { stem: STEMS[gz % 10], branch: BRANCHES[gz % 12] };
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

// ── 관계 표 ──

const YUKHAP: readonly [Branch, Branch][] = [['자','축'],['인','해'],['묘','술'],['진','유'],['사','신'],['오','미']];
const CHUNG:  readonly [Branch, Branch][] = [['자','오'],['축','미'],['인','신'],['묘','유'],['진','술'],['사','해']];
const SAMHAP: readonly Branch[][] = [['신','자','진'],['인','오','술'],['사','유','축'],['해','묘','미']];
const STEM_HAP: readonly [Stem, Stem][] = [['갑','기'],['을','경'],['병','신'],['정','임'],['무','계']];
const DOHWA_BRANCHES = new Set<Branch>(['자','오','묘','유']);
const YEOKMA_BRANCHES = new Set<Branch>(['인','신','사','해']);

const pairIn = (pairs: readonly (readonly [string, string])[], a: string, b: string) =>
  pairs.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
const samhapWith = (a: Branch, b: Branch) => a !== b && SAMHAP.some(t => t.includes(a) && t.includes(b));

/** 오행을 친구에게 말하듯 */
export const ELEMENT_PLAIN: Record<Element, string> = { 목: '나무', 화: '불', 토: '흙', 금: '쇠', 수: '물' };

/**
 * 오행 이유 문장의 뒷부분 — 그 기운이 들어오면 실제로 뭐가 달라지는지.
 * 2026-12-22 외부 검토: "부담스러운 불(화) 기운이 커져요" 는 해설서 말투에 무섭고 부정확하다.
 * 무엇이 커지는지 대신 사람이 겪는 일로 말한다. 한 문장에 "기운" 은 한 번만 (copy-rules.ts).
 */
/** 받침 있으면 "과", 없으면 "와" — "불과 흙", "나무와 물" */
export function josaGwa(word: string): string {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 !== 0 ? '과' : '와';
}

const ELEMENT_GOOD: Record<Element, string> = {
  목: '새로 시작하기 편해요',
  화: '움직이기가 한결 가벼워요',
  토: '마음이 차분히 자리 잡혀요',
  금: '정리하고 마무리하기 편해요',
  수: '머리가 맑아지고 여유가 생겨요',
};
const ELEMENT_BAD: Record<Element, string> = {
  목: '일을 자꾸 벌이기 쉬워요',
  화: '마음이 조금 앞서기 쉬워요',
  토: '몸과 마음이 무거워지기 쉬워요',
  금: '말끝이 날카로워지기 쉬워요',
  수: '생각이 길어지기 쉬워요',
};

// ── 점수 ──

interface Raw {
  base:    number;
  adj:     Record<FlowDomain, number>;
  reasons: Record<FlowDomain, FlowReason[]>;
}

function elementFavor(inp: FlowInput, el: Element): number {
  const { yongsin, gisin } = inp.yongSin;
  if (yongsin) {
    if (el === yongsin) return 1;
    if (gisin && el === gisin) return -1;
    if (GENERATES[el] === yongsin) return 0.5;
    if (gisin && GENERATES[el] === gisin) return -0.5;
    return 0;
  }
  // 중화: 원국에 적은 오행이 반갑고 많은 오행은 부담
  const r = inp.ratios[el] ?? 0.2;
  return Math.max(-0.6, Math.min(0.6, (0.2 - r) * 3));
}

const SPOUSE_STARS: Record<'male' | 'female', readonly Sipshin[]> = {
  female: ['정관', '편관'],
  male:   ['정재', '편재'],
};

type Table = Partial<Record<Sipshin, number>>;
const MONEY: Record<BodyStrength, Table> = {
  strong:  { 정재: 14, 편재: 16, 식신: 8, 상관: 6, 비견: -6, 겁재: -10, 정인: -3, 편인: -3 },
  neutral: { 정재: 11, 편재: 11, 식신: 6, 상관: 4, 비견: -4, 겁재: -8 },
  weak:    { 정재: 5, 편재: 4, 비견: 3, 겁재: -2, 정인: 4, 편인: 3, 식신: -3, 상관: -4, 편관: -3 },
};
const CAREER: Record<BodyStrength, Table> = {
  strong:  { 정관: 14, 편관: 12, 식신: 6, 상관: 4, 정재: 6, 편재: 6, 정인: -2, 편인: -2 },
  neutral: { 정관: 12, 편관: 8, 정인: 6, 편인: 4, 식신: 4, 상관: 3, 정재: 4, 편재: 4 },
  weak:    { 정인: 12, 편인: 9, 정관: 6, 편관: -4, 비견: 5, 겁재: 2, 식신: -4, 상관: -5, 정재: -4, 편재: -4 },
};

/** 십신을 영역별 쉬운 말로 */
const SIPSHIN_PLAIN: Record<'love' | 'money' | 'career', Partial<Record<Sipshin, [string, string]>>> = {
  // [플러스일 때, 마이너스일 때]
  love: {
    정관: ['진지한 인연이 들어오기 쉬워요(정관)', ''],
    편관: ['강하게 끌리는 사람이 나타나기 쉬워요(편관)', ''],
    정재: ['편안하고 안정적인 인연이 들어오기 쉬워요(정재)', ''],
    편재: ['설레는 만남이 생기기 쉬워요(편재)', ''],
    식신: ['표현이 부드러워져 매력이 잘 보여요(식신)', ''],
    상관: ['', '말이 날카로워져 다툼이 잦기 쉬워요(상관)'],
    겁재: ['', '경쟁자나 주변 간섭이 끼기 쉬워요(겁재)'],
    비견: ['', '내 고집이 세져 맞춰 주기 어려워요(비견)'],
  },
  money: {
    정재: ['월급처럼 꾸준한 돈이 들어오는 흐름(정재)', '돈은 보이는데 지키기 버거워요(정재)'],
    편재: ['부수입이 생길 여지가 커지는 흐름(편재)', '큰돈 욕심이 부담이 되기 쉬워요(편재)'],
    식신: ['재주가 돈으로 이어지는 흐름(식신)', '하고 싶은 일에 돈이 새기 쉬워요(식신)'],
    상관: ['아이디어가 수입이 되는 흐름(상관)', '씀씀이가 커지기 쉬워요(상관)'],
    비견: ['함께 버는 힘이 생겨요(비견)', '나눠 가질 사람이 늘어요(비견)'],
    겁재: ['', '돈이 새거나 빌려줄 일이 생기기 쉬워요(겁재)'],
    정인: ['도움 줄 사람·문서 운(정인)', '돈보다 공부·준비에 마음이 가요(정인)'],
    편인: ['기댈 데가 생겨요(편인)', '돈 흐름이 굼떠지기 쉬워요(편인)'],
    편관: ['', '나갈 돈·책임이 늘기 쉬워요(편관)'],
  },
  career: {
    정관: ['자리·인정 얘기가 나오기 쉬운 흐름(정관)', '조직 규칙이 답답하게 느껴져요(정관)'],
    편관: ['큰 책임·도전 기회(편관)', '압박과 책임이 무겁기 쉬워요(편관)'],
    정인: ['배움·자격·윗사람 도움(정인)', '준비만 길어지기 쉬워요(정인)'],
    편인: ['전문 기술을 쌓기 좋은 흐름(편인)', '생각만 많아지기 쉬워요(편인)'],
    식신: ['실력을 보여 주기 좋은 흐름(식신)', '일을 벌이다 힘이 빠지기 쉬워요(식신)'],
    상관: ['새 방식·독립 시도에 힘이 붙어요(상관)', '윗사람과 부딪히기 쉬워요(상관)'],
    정재: ['성과가 보상으로 이어져요(정재)', '일이 많아 지치기 쉬워요(정재)'],
    편재: ['판을 키울 기회(편재)', '벌인 일이 버거워지기 쉬워요(편재)'],
    비견: ['동료·협업 힘이 생겨요(비견)', ''],
    겁재: ['경쟁에서 힘이 붙어요(겁재)', ''],
  },
};

/**
 * 짝이 있는 사람의 연애 문장 — 새 사람이 들어온다는 말을 지금 사람과의 얘기로 읽는다 (마이너스 문장은 원래 것 그대로).
 * 솔로가 보면 황당하고 기혼이 보면 웃을 일이 아니라는 지적 (2026-12-24 사용자 비평 3차: 새해 운세 3월 "연인·배우자와" ↔ 12월 "끌리는 사람이 나타나").
 */
const LOVE_PARTNERED: Record<'dating' | 'married', Partial<Record<Sipshin, string>>> = {
  dating: {
    정관: '만나는 사람과 사이가 진지해지기 쉬워요(정관)',
    편관: '만나는 사람에게 마음이 세게 끌리기 쉬워요(편관)',
    정재: '만나는 사람과 편안하고 안정되기 쉬워요(정재)',
    편재: '만나는 사람과 설레는 일이 생기기 쉬워요(편재)',
  },
  married: {
    정관: '부부 사이에 믿음이 쌓이기 쉬워요(정관)',
    편관: '부부 사이에 감정이 세게 오가기 쉬워요(편관)',
    정재: '부부 사이가 편안하고 안정되기 쉬워요(정재)',
    편재: '부부 사이에 설렘이 다시 살아나기 쉬워요(편재)',
  },
};

function plainFor(domain: 'love' | 'money' | 'career', s: Sipshin, delta: number, partner?: 'dating' | 'married'): string {
  if (domain === 'love' && partner && delta >= 0 && LOVE_PARTNERED[partner][s]) return LOVE_PARTNERED[partner][s]!;
  const pair = SIPSHIN_PLAIN[domain][s];
  if (!pair) return '';
  return delta >= 0 ? pair[0] : pair[1];
}

function push(r: Raw, d: FlowDomain, delta: number, text: string) {
  if (!delta) return;
  r.adj[d] += delta;
  if (text) r.reasons[d].push({ text, delta });
}

/** 운 기둥 하나(대운·세운·월운·일진)가 이 원국에 주는 원점수 */
function scoreRaw(inp: FlowInput, stem: Stem, branch: Branch): Raw {
  const r: Raw = {
    base: 50,
    adj: { total: 0, love: 0, money: 0, career: 0 },
    reasons: { total: [], love: [], money: [], career: [] },
  };
  const sEl = STEM_DATA[stem].element;
  const bEl = BRANCH_DATA[branch].element;

  // 1) 오행
  const fS = elementFavor(inp, sEl);
  const fB = elementFavor(inp, bEl);
  const elDelta = 22 * (0.4 * fS + 0.6 * fB);
  r.base += elDelta;
  const elText = (() => {
    const strongest = Math.abs(fB) >= Math.abs(fS) ? { f: fB, el: bEl } : { f: fS, el: sEl };
    if (strongest.f >= 0.5) return `필요한 ${ELEMENT_PLAIN[strongest.el]}(${strongest.el}) 기운이 들어와서 ${ELEMENT_GOOD[strongest.el]}`;
    if (strongest.f <= -0.5) return `${ELEMENT_PLAIN[strongest.el]}(${strongest.el}) 기운이 세게 잡혀서 ${ELEMENT_BAD[strongest.el]}`;
    return '';
  })();
  if (elText) for (const d of FLOW_DOMAINS) r.reasons[d].push({ text: elText, delta: elDelta });

  // 2) 십신
  const ssS = getSipshin(inp.dayStem, stem);
  const ssB = getBranchSipshin(inp.dayStem, branch);
  const both: Array<[Sipshin, number]> = [[ssS, 1], [ssB, 0.8]];

  const spouse = SPOUSE_STARS[inp.sex];
  for (const [ss, w] of both) {
    let love = 0;
    if (spouse.includes(ss)) love = ss.startsWith('정') ? 14 : 11;
    else if (ss === '식신') love = 4;
    else if (ss === '상관' && inp.sex === 'female') love = -6;
    else if (ss === '겁재' && inp.sex === 'male') love = -6;
    else if (ss === '비견') love = -2;
    push(r, 'love', Math.round(love * w), plainFor('love', ss, love, inp.partner));

    const money = MONEY[inp.bodyStrength][ss] ?? 0;
    push(r, 'money', Math.round(money * w), plainFor('money', ss, money));

    let career = CAREER[inp.bodyStrength][ss] ?? 0;
    if (ss === '상관' && inp.hasJeonggwan) career = -6; // 상관견관
    push(r, 'career', Math.round(career * w),
      ss === '상관' && inp.hasJeonggwan ? '윗사람·규칙과 부딪히기 쉬워요(상관견관)' : plainFor('career', ss, career));
  }

  // 3) 원국과의 합충
  const at = (palace: '년' | '월' | '일' | '시') => inp.branches.find(b => b.palace === palace)?.branch;
  const dayB = at('일');
  const monthB = at('월');
  const yearB = at('년');
  if (dayB) {
    if (pairIn(YUKHAP, branch, dayB)) {
      push(r, 'love', 12, '가까운 사람과 마음이 잘 맞아 사이가 깊어지기 쉬워요');
      push(r, 'total', 3, '');
    } else if (samhapWith(branch, dayB)) {
      push(r, 'love', 5, '가까운 사람과 손발이 잘 맞아요');
    }
    if (pairIn(CHUNG, branch, dayB)) {
      // 짝이 있는 사람에게 "사이가 크게 바뀔 수 있다" 는 헤어짐으로 읽힌다 — 부딪히기 쉽다는 사실까지만 말한다
      push(r, 'love', -10, inp.partner ? '가까운 사람과 부딪히기 쉬워서 큰 얘기는 서두르지 않는 게 좋아요' : '가까운 사람과 부딪혀서 사이가 크게 바뀔 수 있어요');
      push(r, 'total', -4, '내 자리(일지)가 흔들려서 이사나 관계 변화가 생기기 쉬워요');
    }
  }
  if (monthB) {
    if (pairIn(CHUNG, branch, monthB)) {
      push(r, 'career', -8, '일하는 자리(월지)와 부딪혀서 이직이나 부서 이동 같은 변화가 생기기 쉬워요');
      push(r, 'total', -3, '');
    } else if (pairIn(YUKHAP, branch, monthB)) {
      push(r, 'career', 6, '일하는 자리(월지)와 잘 맞아서 자리 잡기 좋아요');
    }
  }
  if (yearB && pairIn(CHUNG, branch, yearB)) push(r, 'total', -2, '집안이나 바깥 환경에 변동이 생기기 쉬워요');

  if (pairIn(STEM_HAP, stem, inp.dayStem)) push(r, 'love', 8, '나와 잘 맞는 흐름이라 마음이 한 사람에게 묶이기 쉬워요(일간 합)');
  if (DOHWA_BRANCHES.has(branch)) push(r, 'love', 5, '사람을 끄는 힘이 세져요(도화)');
  if (YEOKMA_BRANCHES.has(branch)) push(r, 'career', 3, '이동·출장·이직 얘기가 생기기 쉬워요(역마)');

  // 영역 보정은 ±30 안에서
  for (const d of ['love', 'money', 'career'] as const) r.adj[d] = Math.max(-30, Math.min(30, r.adj[d]));
  return r;
}

function finalize(raw: Raw): Record<FlowDomain, number> {
  const { base, adj } = raw;
  return {
    love:   base + adj.love,
    money:  base + adj.money,
    career: base + adj.career,
    // 총운 = 바탕 + 총운 보정 + 세 분야 보정의 평균. 2026-12-24 까지는 평균의 절반(/6)이라, 세 분야가 모두 오른 날
    // 총점이 셋 다보다 낮게 나왔다 (연애 73·돈 73·일 78 인데 총점 68). 사용자 결정으로 평균(/3)으로 바꿨다.
    // 바꾸면 report2027-percentile.ts 표를 다시 만든다 (scripts/report2027-percentile.ts)
    total:  base + adj.total + (adj.love + adj.money + adj.career) / 3,
  };
}

const clamp = (n: number) => Math.max(3, Math.min(97, Math.round(n)));

export function toneOf(score: number): FlowTone {
  if (score >= 78) return '대길';
  if (score >= 62) return '길';
  if (score >= 42) return '평';
  return '주의';
}

function topReasons(list: FlowReason[]): FlowReason[] {
  const seen = new Set<string>();
  return [...list]
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .filter(r => (seen.has(r.text) ? false : (seen.add(r.text), true)))
    .slice(0, 2)
    .map(r => ({ text: r.text, delta: Math.round(r.delta) }));
}

/** 운 하나 + 바탕 층(대운·그해·그달)을 섞어 FlowPoint 로 */
function point(
  inp: FlowInput,
  key: string,
  when: { year: number; month?: number; day?: number },
  p: { stem: Stem; branch: Branch },
  under?: { scores: Record<FlowDomain, number>; weight: number },
): FlowPoint {
  const raw = scoreRaw(inp, p.stem, p.branch);
  const own = finalize(raw);
  const scores = {} as Record<FlowDomain, number>;
  const tone = {} as Record<FlowDomain, FlowTone>;
  const reasons = {} as Record<FlowDomain, FlowReason[]>;
  for (const d of FLOW_DOMAINS) {
    const v = under ? own[d] * (1 - under.weight) + under.scores[d] * under.weight : own[d];
    scores[d] = clamp(v);
    tone[d] = toneOf(scores[d]);
    reasons[d] = topReasons(raw.reasons[d]);
  }
  return { key, ...when, stem: p.stem, branch: p.branch, scores, reasons, tone };
}

/** 대운 하나의 점수 (인생 그래프) */
export function lifeFlow(inp: FlowInput): FlowPoint[] {
  return inp.daeun.map((d, i) => point(inp, `L${i + 1}`, { year: d.startYear }, d));
}

function daeunScoresFor(inp: FlowInput, year: number): Record<FlowDomain, number> | undefined {
  const d = inp.daeun.find(x => x.startYear <= year && year < x.startYear + 10);
  return d ? finalize(scoreRaw(inp, d.stem, d.branch)) : undefined;
}

/** 해마다 (세운 70% + 그해 대운 30%) */
export function yearFlow(inp: FlowInput, from: number, count: number): FlowPoint[] {
  return Array.from({ length: count }, (_, i) => {
    const y = from + i;
    const du = daeunScoresFor(inp, y);
    return point(inp, `Y${y}`, { year: y }, yearPillarOf(y), du ? { scores: du, weight: 0.3 } : undefined);
  });
}

/** 한 해 열두 달 (월운 65% + 그해 35%) */
export function monthFlow(inp: FlowInput, year: number): FlowPoint[] {
  const yr = yearFlow(inp, year, 1)[0];
  return Array.from({ length: 12 }, (_, i) => {
    const m = i + 1;
    return point(inp, `M${year}-${String(m).padStart(2, '0')}`, { year, month: m }, monthPillarOf(year, m),
      { scores: yr.scores, weight: 0.35 });
  });
}

/** 한 달 날마다 (일진 60% + 그달 40%) */
export function dayFlow(inp: FlowInput, year: number, month: number): FlowPoint[] {
  const mo = monthFlow(inp, year)[month - 1];
  return Array.from({ length: daysInMonth(year, month) }, (_, i) => {
    const d = i + 1;
    return point(inp, `D${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      { year, month, day: d }, dayPillarOf(year, month, d), { scores: mo.scores, weight: 0.4 });
  });
}

/** 영역별 가장 좋은 해 n개 (점수 높은 순, 같으면 이른 해) */
export function peakYears(points: FlowPoint[], domain: FlowDomain, n = 2): FlowPoint[] {
  return [...points].sort((a, b) => b.scores[domain] - a.scores[domain] || a.year - b.year).slice(0, n);
}

/**
 * "좋은 해·조심할 해" — 풀이(AI)와 화면이 같은 연도를 보도록 한 곳에서 고른다.
 * 11·12월이면 올해는 몇 주 안 남아 내년부터 10년 중에서 고른다.
 */
export function flowPeaks(inp: FlowInput, thisYear: number, monthNow: number): {
  from: number;
  years: FlowPoint[];
  best: Record<FlowDomain, number[]>;
  worst: Record<FlowDomain, number>;
} {
  const from = monthNow >= 11 ? thisYear + 1 : thisYear;
  const years = yearFlow(inp, from, 10);
  const best = {} as Record<FlowDomain, number[]>;
  const worst = {} as Record<FlowDomain, number>;
  for (const d of FLOW_DOMAINS) {
    best[d] = peakYears(years, d, 2).map(p => p.year);
    worst[d] = [...years].sort((a, b) => a.scores[d] - b.scores[d] || a.year - b.year)[0].year;
  }
  return { from, years, best, worst };
}

/** 풀이마다 받는 재료의 범위 — 연애운은 연애만, 직업운은 일·돈만, 종합은 전체 흐름만, 오늘은 올해·내년 한 줄만 */
export type FlowLens = 'all' | 'full' | 'love' | 'career' | 'today';
const LENS_DOMAINS: Record<FlowLens, FlowDomain[]> = {
  all: ['total', 'love', 'money', 'career'], full: ['total'], love: ['love'], career: ['career', 'money'], today: ['total'],
};
const SCORE_KO: Record<FlowDomain, string> = { total: '총운', love: '연애', money: '재물', career: '일' };
const YEAR_KO: Record<FlowDomain, string> = { total: '전체가', love: '연애가', money: '재물이', career: '일이' };

/**
 * AI 프롬프트용 — 앞으로 10년 점수와 정해진 "좋은 해"·"좋은 달". 같은 사주면 언제 풀어도 같은 연도가 나온다.
 *
 * lens (2026-12-24): 예전엔 네 풀이가 전부 같은 표(네 분야 × 10년 + 네 분야의 좋은 달)를 받아서, 어느 풀이를 열어도
 * "6월 조심 / 8월 부수입 / 11·12월 / 2031·2032년" 이 되풀이됐다 (사용자 비평: "따로 산 풀이가 같은 말", "재탕").
 * 풀이마다 자기 분야의 재료만 받는다 — 같은 사실을 여러 풀이가 말할 수 없게 재료를 나눈다. 숫자는 같은 계산이라 서로 어긋나지 않는다.
 */
export function flowPromptBlock(inp: FlowInput, thisYear: number, monthNow: number, lens: FlowLens = 'all'): string {
  const domains = LENS_DOMAINS[lens];
  const years = yearFlow(inp, thisYear, lens === 'today' ? 2 : 11);
  const { best, worst, from } = flowPeaks(inp, thisYear, monthNow);
  const lines = years.map(p =>
    `  ${p.year}년(${p.stem}${p.branch}): ${domains.map(d => `${SCORE_KO[d]} ${p.scores[d]}`).join(' · ')}`);
  const head = '[운 흐름 — 엔진이 계산한 점수. 0~100, 50=보통. 78 이상 아주 좋음 · 62 이상 좋음 · 42 이상 보통 · 그 아래 조심]';
  if (lens === 'today') return [head, ...lines].join('\n');
  const yrs = (a: number[]) => a.map(y => `${y}년`).join(', ');
  // 가장 낮은 해가 "조심" 등급(42 미만, toneOf)일 때만 조심할 해라고 부른다. 화면은 47점을 "보통" 이라고 그리는데
  // 글이 "조심할 해" 라고 겁을 주면 둘이 다른 말을 한다 (2026-12-24 사용자 비평).
  const low = (d: FlowDomain) => {
    const y = worst[d];
    const sc = years.find(p => p.year === y)?.scores[d] ?? 50;
    return toneOf(sc) === '주의'
      ? `조심할 해: ${y}년`
      : `${from}년부터 10년 중 가장 낮은 해: ${y}년 (등급은 보통 — "속도를 늦추는 해" 라고만 불러. "가장 낮은 해" 라고 쓰지 마 — 위 표의 지난 해가 더 낮을 수 있다. "조심할 해는 아니다" 처럼 이 구분을 글에 설명하지도 마)`;
  };
  const elsewhere = lens === 'full'
    ? ['  (연애·일·돈의 해, 그리고 모든 달은 여기 없다 — 연애운·직업운·새해 운세가 다룬다. 이 풀이는 해와 10년 단위의 전체 흐름으로만 말하고, 달 이름이나 분야별 연도를 지어내지 마.)']
    : lens === 'love' ? ['  (일·돈의 해와 달은 여기 없다 — 이 풀이는 연애만 말한다.)']
    : lens === 'career' ? ['  (연애의 해와 달은 여기 없다 — 이 풀이는 일과 돈만 말한다.)'] : [];
  return [
    head,
    ...lines,
    '[정해진 시기 — 시기를 말할 땐 이 연도만 써]',
    ...domains.map(d => `  ${YEAR_KO[d]} 가장 좋은 해: ${yrs(best[d])} / ${low(d)}`),
    // 종합은 달을 받지 않는다 — 해와 10년 단위만 말한다. 달은 새해 운세·연애운·직업운의 몫 (2026-12-24 플랜 P3 상품의 계약)
    ...(lens === 'full' ? [] : monthPickLines(inp, from, domains, lens === 'love' || lens === 'career')),
    ...elsewhere,
  ].join('\n');
}

/**
 * 올해 섹션용 — 올해 들어온 기운(쉬운 말)과 올해 남은 달. 엔진 계산값.
 * 2026-12-16: 친구 풀이의 "올해" 섹션이 차트에 묶인 문장 없이 "마무리 잘 해" 같은 말로만 채워졌다.
 * 연말이라 [정해진 달] 은 내년 것이라 쓸 게 없었다 — 올해 몫의 근거를 따로 준다.
 */
export function thisYearPromptBlock(inp: FlowInput, year: number, monthNow: number): string {
  const yr = yearFlow(inp, year, 1)[0];
  const stemEl = STEM_DATA[yr.stem].element;
  const branchEl = BRANCH_DATA[yr.branch].element;
  const els = stemEl === branchEl
    ? `${ELEMENT_PLAIN[stemEl]} 기운`
    : `${ELEMENT_PLAIN[stemEl]}${josaGwa(ELEMENT_PLAIN[stemEl])} ${ELEMENT_PLAIN[branchEl]} 기운`;
  const why = (p: FlowPoint, d: FlowDomain) => plainReason(p, d) || '큰 움직임 없음';
  const rest = monthFlow(inp, year).slice(Math.max(0, monthNow - 1));
  return [
    `[올해 ${year}년 — "올해" 섹션은 여기서 근거를 하나 이상 골라 문장에 넣어]`,
    `  올해 들어온 기운: ${els}`,
    `  올해 전체: ${why(yr, 'total')} / 일: ${why(yr, 'career')} / 돈: ${why(yr, 'money')} / 연애: ${why(yr, 'love')}`,
    `  올해 남은 달: ${rest.map(p => `${p.month}월(${why(p, 'total')})`).join(', ')}`,
  ].join('\n');
}

/** 종합 풀이 "한 해" 편이 다루는 해 — 11·12월이면 다음 해 (flowPeaks 와 같은 규칙) */
export function yearAheadOf(thisYear: number, monthNow: number): number {
  return monthNow >= 11 ? thisYear + 1 : thisYear;
}

/** 상반기·하반기 — 그해 열두 달 전체 점수를 여섯 달씩 평균 낸 것. 화면 그림과 AI 재료가 같이 쓴다 */
export function halfYear(inp: FlowInput, year: number): HalfYear {
  return halfYearOf(monthFlow(inp, year).map(p => p.scores.total));
}
export interface HalfYear { first: { score: number; tone: FlowTone }; second: { score: number; tone: FlowTone }; better: 'first' | 'second' | 'even' }
/** 열두 달 전체 점수에서 */
export function halfYearOf(ms: number[]): HalfYear {
  const avg = (a: number[]) => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
  const f = avg(ms.slice(0, 6)), s = avg(ms.slice(6));
  return {
    first: { score: f, tone: toneOf(f) }, second: { score: s, tone: toneOf(s) },
    better: Math.abs(f - s) < 4 ? 'even' : f > s ? 'first' : 'second',
  };
}

/**
 * 종합 풀이 "한 해" 편의 재료 — 해 단위와 상·하반기까지만. 달 이름은 넘기지 않는다 (달은 새해 운세가 다룬다).
 * 예전 "올해"·"내년" 두 편을 대신한다 (2026-12-24 플랜 P3).
 */
export function yearAheadPromptBlock(inp: FlowInput, thisYear: number, monthNow: number): string {
  const year = yearAheadOf(thisYear, monthNow);
  const [yr, next] = yearFlow(inp, year, 2);
  const stemEl = STEM_DATA[yr.stem].element;
  const branchEl = BRANCH_DATA[yr.branch].element;
  const els = stemEl === branchEl
    ? `${ELEMENT_PLAIN[stemEl]} 기운`
    : `${ELEMENT_PLAIN[stemEl]}${josaGwa(ELEMENT_PLAIN[stemEl])} ${ELEMENT_PLAIN[branchEl]} 기운`;
  const why = (p: FlowPoint, d: FlowDomain) => plainReason(p, d) || '큰 움직임 없음';
  const G: Record<FlowTone, string> = { 대길: '아주 좋음', 길: '좋음', 평: '보통', 주의: '조심' };
  const h = halfYear(inp, year);
  const half = h.better === 'even' ? '상반기와 하반기가 비슷하다 — 어느 쪽이 낫다고 하지 마'
    : h.better === 'first' ? '상반기가 하반기보다 낫다 — 벌일 일은 상반기에, 하반기는 다지는 쪽으로'
    : '하반기가 상반기보다 낫다 — 상반기는 준비하고, 벌일 일은 하반기에';
  return [
    `[한 해 — "한 해" 섹션은 ${year}년을 다룬다${year !== thisYear ? ` (올해 ${thisYear}년은 몇 주 남지 않았다 — 올해 얘기로 채우지 마)` : ''}. 여기 적힌 것만 근거로 써]`,
    `  ${year}년 등급: ${G[yr.tone.total]}`,
    `  ${year}년에 들어오는 기운: ${els}`,
    `  ${year}년 전체: ${why(yr, 'total')}`,
    `  상반기·하반기: ${half}`,
    `  그다음 ${next.year}년 등급: ${G[next.tone.total]}`,
    '  달 이름은 여기 없다. 이 풀이에서는 달을 말하지 않는다.',
  ].join('\n');
}

const DOMAIN_KO: Record<FlowDomain, string> = { total: '전체', love: '연애', money: '돈', career: '일' };

/** 이유 문구에서 괄호 속 명리 용어를 뺀다 — 풀이 본문에 용어가 새지 않게. */
function plainReason(p: FlowPoint, d: FlowDomain): string {
  return plainText(p.reasons[d][0]?.text ?? '');
}

/**
 * 이유 문장을 화면에 그릴 때 — 괄호 속 명리 용어("(정관)", "(화)", "(일지)")를 뺀다.
 * 엔진 문장에는 괄호를 남겨 둔다 (AI 프롬프트가 쓰는 자료). 사람이 보는 곳은 전부 이걸 거친다.
 */
export function plainText(t: string): string {
  return t.replace(/\s*\([^)]*\)/g, '').replace(/\s{2,}/g, ' ').trim();
}

/**
 * 한 해 안에서 영역별 "좋은 달 2개·조심할 달 1개" — 엔진 계산값.
 * 2026-12-16 사용자 피드백("당연한 말이 너무 많다"): 연도만으로는 문장이 뭉뚱그려져서,
 * 풀이가 달 단위로 "언제 무슨 일" 을 말할 수 있게 정해진 달을 준다. 같은 사주면 같은 달.
 */
export function monthPicks(inp: FlowInput, year: number): Record<FlowDomain, { best: FlowPoint[]; worst: FlowPoint }> {
  const months = monthFlow(inp, year);
  const out = {} as Record<FlowDomain, { best: FlowPoint[]; worst: FlowPoint }>;
  for (const d of FLOW_DOMAINS) {
    const best = [...months].sort((a, b) => b.scores[d] - a.scores[d] || (a.month ?? 0) - (b.month ?? 0)).slice(0, 2)
      .sort((a, b) => (a.month ?? 0) - (b.month ?? 0));
    // 가장 낮은 점수가 동점이면 늦은 달 — 2027 카드·새해 운세(wrapped.ts, report2027.ts)와 같은 규칙 (2026-12-24 엔진 일치 검사: 13.7% 가 다른 달을 봤다)
    const worst = [...months].sort((a, b) => a.scores[d] - b.scores[d] || (b.month ?? 0) - (a.month ?? 0))[0];
    out[d] = { best, worst };
  }
  return out;
}

function monthPickLines(inp: FlowInput, year: number, domains: readonly FlowDomain[] = FLOW_DOMAINS, more = false): string[] {
  const picks = monthPicks(inp, year);
  const months = monthFlow(inp, year);
  const fmt = (p: FlowPoint, d: FlowDomain) => {
    const why = plainReason(p, d);
    return why ? `${p.month}월(${why})` : `${p.month}월`;
  };
  // 자기 분야만 다루는 풀이(연애운·직업운)는 좋은 달 둘 말고도 "좋음" 등급(62 이상)인 달을 둘까지 더 받는다 —
  // 새해 운세가 "3월도 좋은 때" 라고 하는데 연애운은 11·12월만 알아서 서로 다른 말을 했다
  const extra = (d: FlowDomain) => {
    if (!more) return '';
    const got = new Set(picks[d].best.map(p => p.month));
    const rest = months.filter(p => !got.has(p.month) && p.scores[d] >= 62)
      .sort((a, b) => b.scores[d] - a.scores[d] || (a.month ?? 0) - (b.month ?? 0)).slice(0, 2)
      .sort((a, b) => (a.month ?? 0) - (b.month ?? 0));
    return rest.length ? ` / 그 밖에 좋은 달 ${rest.map(p => fmt(p, d)).join(', ')}` : '';
  };
  return [
    `[정해진 달 — ${year}년 안에서 달을 말할 땐 이 달만 써. 괄호는 그 달에 실제로 생기는 일]`,
    ...domains.map(d =>
      `  ${DOMAIN_KO[d]}: 좋은 달 ${picks[d].best.map(p => fmt(p, d)).join(', ')}${extra(d)} / 조심할 달 ${fmt(picks[d].worst, d)}`),
  ];
}

/**
 * 공개 공유 화면처럼 성별이 없을 때 — 대운 방향으로 되짚는다.
 * 양년생 남자·음년생 여자는 순행(월주 다음 간지), 그 반대는 역행이다.
 */
export function sexFromDaeun(fp: {
  year: { stem: Stem };
  month: { gz: number };
  daeun: Array<{ pillar: { gz: number } }>;
}): 'male' | 'female' | null {
  const first = fp.daeun[0];
  if (!first) return null;
  const forward = first.pillar.gz === (fp.month.gz + 1) % 60;
  const yangYear = STEMS.indexOf(fp.year.stem) % 2 === 0;
  return forward === yangYear ? 'male' : 'female';
}

/** 그날 열두 시진 (시주 60% + 그날 40%). 子시는 그날 밤 11시~다음 날 1시로 본다. */
export function hourFlow(inp: FlowInput, year: number, month: number, day: number): Array<FlowPoint & { hourRange: string }> {
  const dp = dayFlow(inp, year, month)[day - 1];
  const dayStemIdx = STEMS.indexOf(dp.stem);
  return BRANCHES.map((b, i) => {
    const stem = STEMS[mod((dayStemIdx % 5) * 2 + i, 10)]; // 오서둔
    const p = point(inp, `H${year}-${month}-${day}-${i}`, { year, month, day }, { stem, branch: b },
      { scores: dp.scores, weight: 0.4 });
    return { ...p, hourRange: BRANCH_DATA[b].hourRange };
  });
}

/** 60갑자 번호 (0=갑자) */
export function gzIndex(stem: Stem, branch: Branch): number {
  return gzOf(STEMS.indexOf(stem), BRANCHES.indexOf(branch));
}
