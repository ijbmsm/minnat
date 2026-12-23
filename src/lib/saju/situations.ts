/**
 * 상황별 궁합 + 술자리 역할 — 규칙 엔진만 쓴다 (LLM 없음).
 *
 * 상황별 궁합: 같은 두 사람을 관계 가중치만 바꿔 다시 잰다.
 *   술자리 = 친구 궁합, 같이 일하면 = 동료 궁합, 같이 살면 = 가족 궁합.
 *   compareCharts 는 이 세 관계에서 일주(일간·일지)와 오행 비율만 보므로 단톡방 멤버 정보로도 계산된다.
 *
 * 술자리 역할: 일간 오행을 기준으로 오행 비율을 십신 묶음으로 나눠 제일 센 묶음 하나를 고른다.
 *   식상 = 분위기 메이커, 재성 = 총무, 비겁 = 2차 가자는 사람, 관성·인성 = 택시 잡아 주는 사람.
 *   가중치는 1965~2005년 생일 3천 개에서 네 역할이 고르게(각 약 25%) 나오도록 맞췄다.
 */
import { compareCharts, type CompatLevel, type CompatRelation } from './compat';
import { CONTROLS, ELEMENTS, GENERATES, STEM_DATA, type Branch, type Element, type Stem } from './constants';
import type { FourPillars } from './engine';
import { iljuCard } from './ilju';

/** 상황별 궁합·역할 계산에 필요한 한 사람 정보 (생년월일 없음) */
export interface DayFacts {
  stem: Stem;
  branch: Branch;
  ratios: Record<Element, number>;
}

export type SituationKey = 'drink' | 'work' | 'live';

export const SITUATIONS: { key: SituationKey; relation: CompatRelation; label: string }[] = [
  { key: 'drink', relation: 'friend',   label: '술자리' },
  { key: 'work',  relation: 'coworker', label: '같이 일하면' },
  { key: 'live',  relation: 'family',   label: '같이 살면' },
];

const SITUATION_LINE: Record<SituationKey, Record<CompatLevel, string>> = {
  drink: {
    '천생연분': '둘이 남으면 마지막 손님이에요.',
    '좋음':     '안주 고르는 데 1분이면 끝나요.',
    '보통':     '1차까지는 딱 좋아요.',
    '노력 필요': '둘 사이에 한 명 앉히는 게 좋아요.',
    '주의':     '계산할 때 한 번은 부딪히기 쉬워요.',
  },
  work: {
    '천생연분': '말 안 해도 일이 나눠져요.',
    '좋음':     '회의가 짧게 끝나요.',
    '보통':     '역할만 정하면 굴러가요.',
    '노력 필요': '엇갈리기 쉬워서 말보다 문서로 정하는 게 좋아요.',
    '주의':     '같은 일을 둘이 따로 해 와요.',
  },
  live: {
    '천생연분': '냉장고 칸까지 알아서 나눠요.',
    '좋음':     '불 끄는 시간이 비슷해요.',
    '보통':     '설거지 당번만 정해 두면 싸울 일이 없어요.',
    '노력 필요': '방문은 닫아 두는 게 편해요.',
    '주의':     '리모컨은 두 개 사 두는 게 좋아요.',
  },
};

export interface Situation {
  key: SituationKey;
  label: string;
  pct: number;
  level: CompatLevel;
  line: string;
}

function asPillars(m: DayFacts): FourPillars {
  return { day: { stem: m.stem, branch: m.branch } } as unknown as FourPillars;
}

/** 술자리·같이 일하면·같이 살면 — 순서는 SITUATIONS 그대로 */
export function situationsOf(x: DayFacts, y: DayFacts): Situation[] {
  return SITUATIONS.map(({ key, relation, label }) => {
    const an = compareCharts(asPillars(x), asPillars(y), x.ratios, y.ratios, { relation });
    const pct = Math.max(0, Math.min(100, Math.round(an.score)));
    return { key, label, pct, level: an.level, line: SITUATION_LINE[key][an.level] };
  });
}

/** 제일 높은 상황. 같으면 앞쪽(술자리 → 일 → 살기) */
export function bestSituation(ss: Situation[]): Situation {
  return ss.reduce((b, s) => (s.pct > b.pct ? s : b), ss[0]);
}

// ── 술자리 역할 ──

export type DrinkRole = 'mood' | 'treasurer' | 'second' | 'taxi';

export const DRINK_ROLE: Record<DrinkRole, { label: string; line: string }> = {
  mood:      { label: '분위기 메이커',      line: '건배사는 늘 이 사람 차지예요.' },
  treasurer: { label: '총무',              line: 'N빵 계산이 제일 빨라요.' },
  second:    { label: '2차 가자는 사람',    line: '막차 시간 대신 메뉴판을 봐요.' },
  taxi:      { label: '택시 잡아 주는 사람', line: '다들 집에 갔는지 끝까지 물어봐요.' },
};

const generatedBy = (e: Element): Element => ELEMENTS.find((x) => GENERATES[x] === e)!;
const controlledBy = (e: Element): Element => ELEMENTS.find((x) => CONTROLS[x] === e)!;

/** 비겁·식상·재성·관인 묶음 세기 → 가중치 곱해 제일 큰 쪽 (같으면 식상 → 재성 → 비겁 → 관인 순) */
export function drinkRoleOf(m: Pick<DayFacts, 'stem' | 'ratios'>): DrinkRole {
  const e = STEM_DATA[m.stem].element;
  const r = m.ratios;
  const scored: [DrinkRole, number][] = [
    ['mood',      (r[GENERATES[e]] ?? 0) * 1.6],
    ['treasurer', (r[CONTROLS[e]] ?? 0) * 1.1],
    ['second',    (r[e] ?? 0) * 0.8],
    ['taxi',      ((r[controlledBy(e)] ?? 0) + (r[generatedBy(e)] ?? 0)) * 0.5],
  ];
  let best = scored[0];
  for (const s of scored) if (s[1] > best[1]) best = s;
  return best[0];
}

/** "검은 뱀 · 총무" 처럼 일주 별명 + 역할 */
export function drinkRoleTitle(m: Pick<DayFacts, 'stem' | 'branch' | 'ratios'>): { nickname: string; role: DrinkRole; label: string; line: string } {
  const role = drinkRoleOf(m);
  return { nickname: iljuCard(m.stem, m.branch).nickname, role, ...DRINK_ROLE[role] };
}
