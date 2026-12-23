/**
 * 2027 Wrapped — 카드 3장 (내 2027 키워드 / 좋은 달·조심할 달 / 일·돈·연애).
 *
 * 전부 규칙 엔진 계산값이다 (flow.ts 의 세운·월운 점수). LLM 은 부르지 않는다.
 * 공유 링크와 카드 이미지에는 생년월일 대신 계산이 끝난 숫자 몇 개만 짧은 코드로 담는다.
 * 같은 사주면 같은 코드 → 같은 카드.
 */
import { BRANCHES, SIPSHIN, STEMS, type Branch, type Sipshin, type Stem } from './constants';
import { getSipshin } from './sipshin';
import { monthFlow, yearFlow, yearPillarOf, type FlowDomain, type FlowInput, type FlowTone } from './flow';
import { SEUN_PHRASE } from './plain-flow';
import { GRADE_PHRASE, TONE_GRADE } from './writing-standard';

export const WRAPPED_YEAR = 2027;
/** 이 기기에서 내가 만든 카드 코드 (내 카드면 저장·보내기, 남의 카드면 "내 것도 보기") */
export const WRAPPED_MINE_KEY = 'saju:wrapped-mine';

const TONES: readonly FlowTone[] = ['대길', '길', '평', '주의'];
export type WrappedDomain = Exclude<FlowDomain, 'total'>;
export const WRAPPED_DOMAINS: readonly WrappedDomain[] = ['love', 'money', 'career'];

export interface WrappedData {
  year: number;
  /** 내 일주 (60갑자) */
  stem: Stem;
  branch: Branch;
  /** 그해 천간이 내 일간에게 무엇인지 */
  sipshin: Sipshin;
  tone: FlowTone;
  score: number;
  /** 총운 좋은 달 2개 (달 순서) · 조심할 달 1개 */
  best: [number, number];
  worst: number;
  /** 분야별 그해 분위기 + 제일 좋은 달 */
  domains: Record<WrappedDomain, { tone: FlowTone; month: number }>;
}

/** 사주 흐름 입력 → 2027 카드 데이터 */
export function wrappedOf(inp: FlowInput, dayBranch: Branch, year = WRAPPED_YEAR): WrappedData {
  const y = yearFlow(inp, year, 1)[0];
  const months = monthFlow(inp, year);
  const ranked = (d: FlowDomain) =>
    [...months].sort((a, b) => b.scores[d] - a.scores[d] || (a.month ?? 0) - (b.month ?? 0));
  const top = ranked('total');
  const best = [top[0].month!, top[1].month!].sort((a, b) => a - b) as [number, number];
  const worst = top[top.length - 1].month!;
  const domains = {} as WrappedData['domains'];
  for (const d of WRAPPED_DOMAINS) domains[d] = { tone: y.tone[d], month: ranked(d)[0].month! };
  return {
    year,
    stem: inp.dayStem,
    branch: dayBranch,
    sipshin: getSipshin(inp.dayStem, yearPillarOf(year).stem),
    tone: y.tone.total,
    score: y.scores.total,
    best, worst, domains,
  };
}

// ── 짧은 코드 ──
// 일주번호_십신_톤_점수_좋은달-좋은달_조심할달_연애톤-달_재물톤-달_일톤-달
// 예) 23_6_1_68_3-9_6_2-5_1-11_0-4  (주소 마지막 칸에 점이 있으면 파일로 오해받을 수 있어 _ 를 쓴다)

function gzNo(stem: Stem, branch: Branch): number {
  const s = STEMS.indexOf(stem), b = BRANCHES.indexOf(branch);
  for (let n = 0; n < 60; n++) if (n % 10 === s && n % 12 === b) return n + 1;
  return 0;
}

export function wrappedCode(w: WrappedData): string {
  const t = (x: FlowTone) => TONES.indexOf(x);
  return [
    gzNo(w.stem, w.branch), SIPSHIN.indexOf(w.sipshin), t(w.tone), w.score,
    `${w.best[0]}-${w.best[1]}`, w.worst,
    ...WRAPPED_DOMAINS.map(d => `${t(w.domains[d].tone)}-${w.domains[d].month}`),
  ].join('_');
}

const CODE_RE = /^(\d{1,2})_(\d)_([0-3])_(\d{1,2})_(\d{1,2})-(\d{1,2})_(\d{1,2})_([0-3])-(\d{1,2})_([0-3])-(\d{1,2})_([0-3])-(\d{1,2})$/;

/** 코드 → 카드 데이터. 이상한 값이면 null (카드 문구는 우리 표에서만 나온다) */
export function parseWrappedCode(code: string | null | undefined, year = WRAPPED_YEAR): WrappedData | null {
  const m = CODE_RE.exec((code ?? '').trim());
  if (!m) return null;
  const n = m.slice(1).map(Number);
  const [gz, ss, tone, score, b1, b2, worst, lt, lm, mt, mm, ct, cm] = n;
  const month = (x: number) => x >= 1 && x <= 12;
  if (gz < 1 || gz > 60 || ss > 9 || score > 99) return null;
  if (![b1, b2, worst, lm, mm, cm].every(month) || b1 >= b2) return null;
  return {
    year,
    stem: STEMS[(gz - 1) % 10],
    branch: BRANCHES[(gz - 1) % 12],
    sipshin: SIPSHIN[ss],
    tone: TONES[tone],
    score,
    best: [b1, b2],
    worst,
    domains: {
      love: { tone: TONES[lt], month: lm },
      money: { tone: TONES[mt], month: mm },
      career: { tone: TONES[ct], month: cm },
    },
  };
}

// ── 카드 문구 (화면·이미지 공용) ──

/** 그해 키워드 — 짧고 가볍게 */
export const WRAPPED_KEYWORD: Record<Sipshin, string> = {
  비견: '마이웨이',
  겁재: '승부욕',
  식신: '손맛',
  상관: '입담',
  편재: '판 키우기',
  정재: '모으기',
  편관: '책임감',
  정관: '자리 잡기',
  편인: '파고들기',
  정인: '배움',
};

/** 그해 총운 한 단어 */
export const WRAPPED_TONE_WORD: Record<FlowTone, string> = {
  대길: GRADE_PHRASE['아주 좋음'].year,
  길: GRADE_PHRASE['좋음'].year,
  평: GRADE_PHRASE['보통'].year,
  주의: GRADE_PHRASE['조심'].year,
};

/** 분야별 칸에 붙는 말 */
export const WRAPPED_DOMAIN_TONE: Record<FlowTone, string> = TONE_GRADE;

export const WRAPPED_DOMAIN_LABEL: Record<WrappedDomain, string> = { love: '연애', money: '돈', career: '일' };
/** 화면에 늘어놓는 순서 (일 · 돈 · 연애). 코드 순서(WRAPPED_DOMAINS)는 그대로 둔다 */
export const WRAPPED_DOMAIN_ORDER: readonly WrappedDomain[] = ['career', 'money', 'love'];

export function wrappedLines(w: WrappedData) {
  return {
    kicker: `${w.year} 정미년`,
    keyword: WRAPPED_KEYWORD[w.sipshin],
    phrase: SEUN_PHRASE[w.sipshin],
    toneWord: WRAPPED_TONE_WORD[w.tone],
    bestLine: `${w.best[0]}월 · ${w.best[1]}월`,
    worstLine: `${w.worst}월`,
    monthsNote: `좋은 달엔 약속을 잡고, ${w.worst}월엔 한 템포 쉬어 가는 게 좋아요.`,
  };
}

/** 카드 n 장(1~3)의 OG 이미지 경로 */
export function wrappedOgPath(code: string, n: 1 | 2 | 3, fmt: 'og' | 'story' = 'og'): string {
  const q = new URLSearchParams({ variant: 'wrapped', w: code, n: String(n), fmt, v: '1' });
  return `/api/saju/og?${q.toString()}`;
}

export function wrappedPagePath(code: string): string {
  return `/saju/2027/${code}`;
}
