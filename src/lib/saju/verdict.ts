/**
 * 판정 한 곳 — 날·달·해에 대해 "좋다 / 보통이다 / 조심이다" 를 말하는 문구·색·이름표는 전부 여기서 나온다. 순수 함수, IO 없음.
 *
 * 왜 (2026-12-24 사용자 비평 3차, 플랜 P1):
 *   오늘 하루를 세 군데가 따로 판정했다 — 일진 편 "평소대로 지내기 좋은 하루"(합·충만 봄) / 오늘 카드 "75 좋음, 작게 시도해 보기 좋은 날"(점수) /
 *   AI 글 "에너지 4/5". 달력은 칸과 범례를 다른 농도로 칠해서 "좋음" 칸이 범례의 "조심" 만큼 연했다.
 *   "좋음"(등급)과 "좋은 달"(상위 둘)이 다른 말인데 같은 낱말을 썼고, 34점·35점 중 34점만 "조심할 달" 이라고 불렀다.
 *
 * 규칙:
 *   1) 판정은 점수 등급(flow.toneOf) 하나다. 합·충 같은 관계는 판정이 아니라 "이유" 다.
 *   2) 등급 말(아주 좋음·좋음·보통·조심)은 점수에서만, 순위 말(가장 높은·가장 낮은)은 순서에서만 나온다. 둘을 섞어 부르지 않는다.
 *   3) 색·농도는 toneFill 하나. 칸과 범례가 같은 값을 쓴다.
 *
 * 화면 문구가 들어 있다 → copy-rules 검사 대상. AI 지시문(prompt.ts)도 energyOf 를 여기서 읽는다.
 */
import type { FlowTone } from './flow';
import { GRADE_PHRASE, TONE_GRADE } from './writing-standard';

// ── 1. 하루의 판정 ───────────────────────────────────────────────────────────

/** 오늘 화면의 큰 제목 — 등급 하나에 제목 하나 */
export const DAY_TITLE: Record<FlowTone, string> = {
  대길: '미뤄 둔 일을 밀어붙이기 좋은 하루',
  길:   '작게 시도해 보기 좋은 하루',
  평:   '평소 리듬대로 보내기 좋은 하루',
  주의: '큰 결정은 하루 미뤄도 괜찮은 하루',
};

/** 오늘 카드의 한 줄 — 제목과 같은 말 */
export const DAY_LINE: Record<FlowTone, string> = {
  대길: '오늘은 미뤄 둔 일을 밀어붙이기 좋은 날이에요.',
  길:   '작게 시도해 보기 좋은 날이에요.',
  평:   '평소 리듬대로 보내기 좋은 날이에요.',
  주의: '큰 결정은 하루 미뤄도 괜찮은 날이에요.',
};

/** AI 글 머리표의 "에너지 n/5" — 등급과 같은 경계에서 나온다 (조심만 둘로 나눈다) */
export function energyOf(total: number, tone: FlowTone): 1 | 2 | 3 | 4 | 5 {
  if (tone === '대길') return 5;
  if (tone === '길') return 4;
  if (tone === '평') return 3;
  return total >= 30 ? 2 : 1;
}

export type DayRelation = 'yukhap' | 'samhap' | 'chung' | 'neutral';

/**
 * 오늘 날의 아랫글자와 내 일지의 관계 — 판정이 아니라 이유 한 줄.
 * 예전에는 여기서 "하던 대로 지내기 좋은 날" 같은 결론을 따로 냈다. 이제 결론은 DAY_TITLE 이 맡고, 이 줄은 무엇이 보이는지만 말한다.
 * tag 는 두 간지 사이에 찍는 표식 — 걸리는 것이 없으면 찍지 않는다 ("무난" 도장이 또 하나의 판정으로 읽혔다).
 */
export const DAY_RELATION_REASON: Record<DayRelation, { tag: string | null; line: string }> = {
  yukhap:  { tag: '합', line: '오늘 날의 아랫글자가 내 속마음 자리와 짝을 이뤄요(합). 같이 정할 일을 꺼내면 말이 잘 통하는 날이에요.' },
  samhap:  { tag: '합', line: '오늘 날의 아랫글자가 내 속마음 자리와 한편이 돼요(합). 하던 일에 손이 잘 붙는 날이에요.' },
  chung:   { tag: '충', line: '오늘 날의 아랫글자가 내 속마음 자리와 마주 서요(충). 마음이 급해지기 쉬우니 서두르는 것만 살피는 게 좋아요.' },
  neutral: { tag: null, line: '오늘 날의 아랫글자와 내 속마음 자리 사이에 걸리는 것이 없어요.' },
};

// ── 2. 색 ────────────────────────────────────────────────────────────────────

/**
 * 등급 → 먹 농도 (0~1). 달력 칸·범례·작은 견본이 같이 쓴다.
 * 조심은 "더 연한 칸" 이 아니라 "빈 칸 + 점선 테두리" 로 그린다 — 연한 순서로만 나누면 보통과 조심이 구별되지 않았다.
 */
export const TONE_DENSITY: Record<FlowTone, number> = { 대길: 0.4, 길: 0.22, 평: 0.08, 주의: 0 };

export interface ToneFill { background: string; border: string }

/** ink 는 먹색(CSS 색 값). 칸과 범례가 이 함수 하나로 칠한다 */
export function toneFill(tone: FlowTone, ink: string): ToneFill {
  const pct = (a: number) => `color-mix(in srgb, ${ink} ${Math.round(a * 1000) / 10}%, transparent)`;
  if (tone === '주의') return { background: 'transparent', border: `1px dashed ${pct(0.55)}` };
  return { background: pct(TONE_DENSITY[tone]), border: '1px solid transparent' };
}

// ── 3. 등급 말과 순위 말 ─────────────────────────────────────────────────────

export type Unit = 'year' | 'month' | 'day';
const UNIT_KO: Record<Unit, string> = { year: '해', month: '달', day: '날' };

/** 순위 말 — 점수가 가장 높은 것. "좋은 달"(등급) 과 다른 말이다 */
export function topLabel(unit: Unit, count = 1): string {
  return count >= 2 ? `가장 높은 두 ${UNIT_KO[unit]}` : `가장 높은 ${UNIT_KO[unit]}`;
}

/**
 * 가장 낮은 것의 이름 — 그 점수가 조심 등급일 때만 "조심할 달", 아니면 "가장 낮은 달".
 * 47점(보통)인 해를 "조심할 해" 라고 부르면 화면의 등급과 다른 말이 된다.
 */
export function lowLabel(unit: Unit, tone: FlowTone): string {
  return tone === '주의' ? GRADE_PHRASE['조심'][unit] : `가장 낮은 ${UNIT_KO[unit]}`;
}

/** 조심 등급인 것 전부 — "조심할 달" 은 순위 하나가 아니라 등급에 든 달 모두다 (34점만 부르고 35점은 빼던 것) */
export function cautionOnes<T extends { tone: FlowTone }>(items: T[]): T[] {
  return items.filter(x => x.tone === '주의');
}

/** 점수 옆 이름표 — 무슨 점수인지와 등급을 늘 같이 적는다 ("일 86 · 아주 좋음") */
export function scoreTag(domainLabel: string, score: number, tone: FlowTone): string {
  return `${domainLabel} ${score} · ${TONE_GRADE[tone]}`;
}

// ── 4. 비율 ──────────────────────────────────────────────────────────────────

/**
 * 합이 꼭 100 이 되는 반올림 (큰 나머지 순서로 1씩 나눠 준다).
 * 따로따로 반올림하면 38 + 25 + 25 + 13 = 101 이 나온다 — 더해 보는 사람에게는 계산이 틀린 서비스다.
 */
export function roundShares(values: number[], total = 100): number[] {
  const sum = values.reduce((a, b) => a + b, 0);
  if (sum <= 0) return values.map(() => 0);
  const exact = values.map(v => (v / sum) * total);
  const out = exact.map(Math.floor);
  let rest = total - out.reduce((a, b) => a + b, 0);
  const order = exact.map((v, i) => ({ i, frac: v - Math.floor(v) })).sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const { i } of order) { if (rest <= 0) break; out[i] += 1; rest -= 1; }
  return out;
}
