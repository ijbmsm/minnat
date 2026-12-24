/**
 * compat.ts — 두 FourPillars 궁합 분석 엔진
 *
 * 레이어:
 * 1. 일간 천간합/충 (甲己합→土 등)
 * 2. 일지 합충 (육합·삼합·육충)
 * 3. 오행 보완 점수 (상대방이 내 부족 오행을 채우는 정도)
 * 4. 십신 역학 (상대 일간이 나의 어떤 십신인지 — 정관/정재/정인 = 긍정적 인연성)
 * 5. 종합 궁합 점수 및 코멘트
 *
 * 모든 함수 순수. 외부 IO 없음.
 */

import { TERM_GLOSS } from './writing-standard';
import type { FourPillars } from './engine';
import {
  STEM_DATA, BRANCH_DATA, GENERATES, CONTROLS,
  type Element, type Stem, type Branch,
} from './constants';
import { getSipshin, getBranchSipshin } from './sipshin';
import { analyzeChart, type ChartFacts } from './chart';
import type { Sipshin } from './constants';
import { COMPAT_FEATURE, type CompatRelation } from './features/compat';
import { sectionsPromptBlock } from './features';
import { VOICE_RULES, COMPAT_BODY_RULE, TITLE_RULE } from './voice';

// ── 천간합 쌍 ──
const STEM_COMBINE_PAIRS: readonly [Stem, Stem, Element][] = [
  ['갑', '기', '토'],
  ['을', '경', '금'],
  ['병', '신', '수'],
  ['정', '임', '목'],
  ['무', '계', '화'],
] as const;

// ── 육합 쌍 ──
const BRANCH_YUKHAP_PAIRS: readonly [Branch, Branch, Element][] = [
  ['자', '축', '토'],
  ['인', '해', '목'],
  ['묘', '술', '화'],
  ['진', '유', '금'],
  ['사', '신', '수'],
  ['오', '미', '토'],
] as const;

// ── 육충 쌍 ──
const BRANCH_CHUNG_PAIRS: readonly [Branch, Branch][] = [
  ['자', '오'], ['축', '미'], ['인', '신'],
  ['묘', '유'], ['진', '술'], ['사', '해'],
] as const;

// ── 삼합 ──
const BRANCH_SAMHAP_TRIPLES: readonly [Branch, Branch, Branch, Element][] = [
  ['신', '자', '진', '수'],
  ['인', '오', '술', '화'],
  ['사', '유', '축', '금'],
  ['해', '묘', '미', '목'],
] as const;

// ── 십신 긍정/부정 점수 ──
// 상대 일간이 나에게 어떤 십신인지에 따라 인연 강도 다름
const SIPSHIN_COMPAT_SCORE: Partial<Record<Sipshin, number>> = {
  // 강한 긍정 인연 (배우자성 / 귀인 / 지원)
  정관: 3, 편관: 2, 정재: 3, 편재: 2,
  정인: 3, 편인: 1,
  // 중립
  비견: 0, 겁재: -1,
  // 나를 소진시키는 관계
  식신: 0, 상관: -1,
};

// ── 관계별 점수 기준 ──
// 같은 두 사람이라도 무엇으로 만나느냐에 따라 중요한 축이 다르다.
//   연인: 배우자궁(일지)·배우자성(성별) 비중 — 예전 점수식 + 배우자성 가산
//   친구: 일간 결(같은 기운·상생)과 오행 보완 — 일지충은 덜 아프다
//   동료: 서로에게 어떤 십신인지(역할 분담)와 오행 보완 — 일지는 덜 본다
//   가족: 네 축 고르게, 인성(돌봄)·식신(표현)에 가중
interface RelationProfile {
  weights: { branch: number; stem: number; sipshin: number; element: number };
  sipshin: Partial<Record<Sipshin, number>>;
  /** 십신 합계 정규화: (합계 + offset) / span */
  sipshinOffset: number;
  sipshinSpan: number;
  /** 일지충 원점수 (기본 -3) */
  chungScore: number;
}

const RELATION_PROFILES: Record<CompatRelation, RelationProfile> = {
  lover: {
    weights: { branch: 30, stem: 20, sipshin: 25, element: 25 },
    sipshin: SIPSHIN_COMPAT_SCORE,
    sipshinOffset: 2, sipshinSpan: 10,
    chungScore: -3,
  },
  // 부부 — 점수식은 연인과 같다 (배우자 자리·배우자성을 그대로 본다)
  spouse: {
    weights: { branch: 30, stem: 20, sipshin: 25, element: 25 },
    sipshin: SIPSHIN_COMPAT_SCORE,
    sipshinOffset: 2, sipshinSpan: 10,
    chungScore: -3,
  },
  friend: {
    weights: { branch: 20, stem: 30, sipshin: 20, element: 30 },
    sipshin: { 비견: 2, 겁재: 0, 식신: 2, 상관: 1, 정재: 1, 편재: 1, 정관: 0, 편관: -1, 정인: 1, 편인: 0 },
    sipshinOffset: 4, sipshinSpan: 10,
    chungScore: -2,
  },
  coworker: {
    weights: { branch: 15, stem: 20, sipshin: 35, element: 30 },
    sipshin: { 정관: 2, 편관: 0, 정재: 2, 편재: 1, 정인: 2, 편인: 1, 식신: 2, 상관: -1, 비견: 1, 겁재: -2 },
    sipshinOffset: 4, sipshinSpan: 10,
    chungScore: -2,
  },
  family: {
    weights: { branch: 25, stem: 25, sipshin: 25, element: 25 },
    sipshin: { 정인: 3, 편인: 1, 식신: 2, 상관: 0, 비견: 1, 겁재: 0, 정관: 1, 편관: -1, 정재: 1, 편재: 1 },
    sipshinOffset: 4, sipshinSpan: 10,
    chungScore: -3,
  },
};

/** 배우자성: 여자는 관성(정관·편관), 남자는 재성(정재·편재) */
function isSpouseStar(sex: 'male' | 'female', s: Sipshin): boolean {
  return sex === 'female' ? (s === '정관' || s === '편관') : (s === '정재' || s === '편재');
}

function spouseStarFact(fp1: FourPillars, fp2: FourPillars, sexA?: 'male' | 'female', sexB?: 'male' | 'female'): SpouseStarFact {
  const aSees = !!sexA && isSpouseStar(sexA, getSipshin(fp1.day.stem, fp2.day.stem));
  const bSees = !!sexB && isSpouseStar(sexB, getSipshin(fp2.day.stem, fp1.day.stem));
  const aInBranch = !!sexA && isSpouseStar(sexA, getBranchSipshin(fp1.day.stem, fp2.day.branch));
  const bInBranch = !!sexB && isSpouseStar(sexB, getBranchSipshin(fp2.day.stem, fp1.day.branch));
  const bonus = (aSees ? 2 : 0) + (bSees ? 2 : 0) + (aInBranch ? 1 : 0) + (bInBranch ? 1 : 0);
  const parts: string[] = [];
  if (aSees && bSees) parts.push('서로의 일간이 서로의 배우자성 — 상대를 배우자감으로 느끼기 쉬운 구조');
  else if (aSees) parts.push('B의 일간이 A의 배우자성 — A가 B를 배우자감으로 느끼기 쉬움');
  else if (bSees) parts.push('A의 일간이 B의 배우자성 — B가 A를 배우자감으로 느끼기 쉬움');
  if (aInBranch || bInBranch) {
    const who = aInBranch && bInBranch ? '서로의' : aInBranch ? 'B의' : 'A의';
    parts.push(`${who} 일지(배우자궁)에 상대의 배우자성이 앉아 있음`);
  }
  const label = parts.length ? `배우자성: ${parts.join(', ')}` : '배우자성: 두 일간·일지에 서로의 배우자성은 뚜렷하지 않음';
  return { aSeesSpouse: aSees, bSeesSpouse: bSees, aSpouseInPartnerBranch: aInBranch, bSpouseInPartnerBranch: bInBranch, bonus, label };
}

// ── 타입 ──

export interface StemRelation {
  type: 'combine' | 'same' | 'controls' | 'generates' | 'neutral';
  element?: Element;   // combine 시 화신
  label:  string;
  score:  number;      // +/-
}

export interface BranchRelation {
  type: 'yukhap' | 'samhap' | 'chung' | 'neutral';
  element?: Element;
  label:  string;
  score:  number;
}

export interface ElementComplement {
  /** 내 부족 오행을 상대가 보충하는 정도 (0~1) */
  meScore: number;
  /** 상대 부족 오행을 내가 보충하는 정도 (0~1) */
  theirScore: number;
  /** 쌍방 보완 지수 */
  mutual: number;
  label: string;
}

export interface SipshinDynamic {
  /** 상대 일간이 나에게 어떤 십신 */
  theyToMe: Sipshin;
  /** 내 일간이 상대에게 어떤 십신 */
  meToThem: Sipshin;
  score: number;
  label: string;
}

export interface SpouseStarFact {
  /** B 의 일간이 A 의 배우자성인가 (A 의 성별 기준) */
  aSeesSpouse: boolean;
  /** A 의 일간이 B 의 배우자성인가 (B 의 성별 기준) */
  bSeesSpouse: boolean;
  /** 상대 일지 정기가 내 배우자성인가 (배우자궁에 배우자성이 앉음) */
  aSpouseInPartnerBranch: boolean;
  bSpouseInPartnerBranch: boolean;
  /** 십신 점수에 더한 가산점 */
  bonus: number;
  label: string;
}

export interface CompatOptions {
  relation?: CompatRelation;
  sexA?: 'male' | 'female';
  sexB?: 'male' | 'female';
}

export type CompatLevel = '천생연분' | '좋음' | '보통' | '노력 필요' | '주의';

export interface CompatAnalysis {
  /** 甲(A) × 乙(B) 구조 */
  stems: { a: Stem; b: Stem };
  dayBranches: { a: Branch; b: Branch };

  stemRelation:    StemRelation;
  dayBranchRelation: BranchRelation;
  elementComplement: ElementComplement;
  sipshinDynamic:  SipshinDynamic;

  /** 점수를 낸 관계 기준. 없으면 관계를 모르는 일반 궁합 (예전 점수식 그대로) */
  relation?: CompatRelation;
  /** 연인 궁합에서만 — 상대 일간이 각자의 배우자성(여: 관성, 남: 재성)인지 */
  spouseStar?: SpouseStarFact;

  /** 종합 점수 (0~100) */
  score: number;
  /**
   * 점수가 어디서 나왔는지 — 항목마다 받은 점수와 만점. 넷을 더하면 score 다 (반올림 차이는 가장 큰 항목에 몬다).
   * 화면이 "잘 맞아요가 셋인데 왜 57점인지" 를 보여 주려고 쓴다 (2026-12-24 사용자 비평). 예전 저장분에는 없다.
   */
  parts?: Record<'stem' | 'branch' | 'sipshin' | 'element', { got: number; max: number }>;
  level: CompatLevel;
  /** 핵심 요약 3~5줄 */
  summary: string[];
}

// ── 내부 헬퍼 ──

/** 받침 있으면 a, 없으면 b — 오행 글자(목·금 받침 / 화·토·수 없음) 조사용 */
function jo(w: string, a: string, b: string): string {
  const c = w.charCodeAt(w.length - 1);
  return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? a : b;
}

function stemRelation(a: Stem, b: Stem): StemRelation {
  // 천간합
  for (const [x, y, el] of STEM_COMBINE_PAIRS) {
    if ((a === x && b === y) || (a === y && b === x)) {
      return { type: 'combine', element: el, label: `${a}${b}합 → ${el}`, score: 4 };
    }
  }
  // 같은 오행
  if (STEM_DATA[a].element === STEM_DATA[b].element) {
    return { type: 'same', label: `같은 ${STEM_DATA[a].element} 오행`, score: 1 };
  }
  // A극B (A가 B를 극)
  const elA = STEM_DATA[a].element, elB = STEM_DATA[b].element;
  if (CONTROLS[elA] === elB) {
    return { type: 'controls', label: `${elA}${jo(elA, '이', '가')} ${elB}${jo(elB, '을', '를')} 극 — 주도/압박 관계`, score: -1 };
  }
  if (CONTROLS[elB] === elA) {
    return { type: 'controls', label: `${elB}${jo(elB, '이', '가')} ${elA}${jo(elA, '을', '를')} 극 — 압박받는 관계`, score: -1 };
  }
  // 상생
  if (GENERATES[elA] === elB || GENERATES[elB] === elA) {
    return { type: 'generates', label: `${elA}↔${elB} 상생`, score: 2 };
  }
  return { type: 'neutral', label: `${elA}×${elB} 무관`, score: 0 };
}

/** 두 지지의 관계 (육합 → 삼합(반합) → 육충 → 같은 오행 순). 일지끼리·일진×일지 비교에 쓴다. */
export function dayBranchRelation(a: Branch, b: Branch): BranchRelation {
  // 육합
  for (const [x, y, el] of BRANCH_YUKHAP_PAIRS) {
    if ((a === x && b === y) || (a === y && b === x)) {
      return { type: 'yukhap', element: el, label: `${a}${b} 육합 → ${el}`, score: 5 };
    }
  }
  // 삼합 (두 지지가 같은 삼합국에 있으면)
  for (const [x, y, z, el] of BRANCH_SAMHAP_TRIPLES) {
    const present = [x, y, z].filter(br => br === a || br === b);
    if (present.length === 2) {
      return { type: 'samhap', element: el, label: `${a}${b} 삼합(반합) → ${el}기운`, score: 3 };
    }
  }
  // 육충
  for (const [x, y] of BRANCH_CHUNG_PAIRS) {
    if ((a === x && b === y) || (a === y && b === x)) {
      return { type: 'chung', label: `${a}${b}충 — 일지 충돌`, score: -3 };
    }
  }
  // 같은 오행
  const elA = BRANCH_DATA[a].element, elB = BRANCH_DATA[b].element;
  if (elA === elB) {
    return { type: 'neutral', label: `${a}${b} 같은 ${elA} 오행`, score: 1 };
  }
  return { type: 'neutral', label: `${a}${b} 합·충 없음`, score: 0 };
}

function elementComplement(
  myStrengthRatios:    Record<Element, number>,
  theirStrengthRatios: Record<Element, number>,
): ElementComplement {
  const els: Element[] = ['목', '화', '토', '금', '수'];

  // 내가 부족한 오행을 상대가 채우는 정도
  let meScore = 0;
  let theirScore = 0;
  for (const el of els) {
    const myLack    = Math.max(0, 0.20 - myStrengthRatios[el]);    // 20% 기준 부족분
    const theirHave = Math.max(0, theirStrengthRatios[el] - 0.15); // 상대가 넘치는 양
    meScore += myLack * theirHave;

    const theirLack = Math.max(0, 0.20 - theirStrengthRatios[el]);
    const myHave    = Math.max(0, myStrengthRatios[el] - 0.15);
    theirScore += theirLack * myHave;
  }

  // 정규화 (max 약 0.05 → 1.0 기준으로)
  const norm = (v: number) => Math.min(1, v / 0.04);
  const normMe    = norm(meScore);
  const normThem  = norm(theirScore);
  const mutual    = (normMe + normThem) / 2;

  const label =
    mutual >= 0.6 ? '오행 보완 탁월 — 서로 부족한 기운을 채워줌' :
    mutual >= 0.3 ? '오행 보완 양호 — 어느 정도 보완 작용' :
                   '오행 보완 미약 — 비슷한 성향끼리';

  return { meScore: normMe, theirScore: normThem, mutual, label };
}

function sipshinDynamic(myDayStem: Stem, theirDayStem: Stem, table: Partial<Record<Sipshin, number>> = SIPSHIN_COMPAT_SCORE): SipshinDynamic {
  const theyToMe = getSipshin(myDayStem, theirDayStem);
  const meToThem = getSipshin(theirDayStem, myDayStem);

  const rawScore =
    (table[theyToMe] ?? 0) +
    (table[meToThem] ?? 0);

  const label = (() => {
    if (rawScore >= 5) return `${theyToMe}·${meToThem} 관계 — 강한 인연 구조`;
    if (rawScore >= 2) return `${theyToMe}·${meToThem} 관계 — 좋은 인연성`;
    if (rawScore >= 0) return `${theyToMe}·${meToThem} 관계 — 보통 인연`;
    return `${theyToMe}·${meToThem} 관계 — 갈등 소지 있음`;
  })();

  return { theyToMe, meToThem, score: rawScore, label };
}

// ── 메인 함수 ──

/**
 * 두 원국 비교. opts.relation 이 없으면 관계를 모르는 일반 궁합(예전 점수식 그대로).
 * relation 이 있으면 관계별 가중치·십신 표를 쓰고, 연인이면 각자의 성별로 배우자성을 본다.
 */
export function compareCharts(
  fp1: FourPillars,
  fp2: FourPillars,
  fp1StrengthRatios: Record<Element, number>,
  fp2StrengthRatios: Record<Element, number>,
  opts: CompatOptions = {},
): CompatAnalysis {
  const stemA = fp1.day.stem, stemB = fp2.day.stem;
  const branchA = fp1.day.branch, branchB = fp2.day.branch;
  const relation = opts.relation;
  const profile = relation ? RELATION_PROFILES[relation] : RELATION_PROFILES.lover;

  const stemRel   = stemRelation(stemA, stemB);
  const branchRel = dayBranchRelation(branchA, branchB);
  const elComp    = elementComplement(fp1StrengthRatios, fp2StrengthRatios);
  const sipshinD  = sipshinDynamic(stemA, stemB, profile.sipshin);
  const spouse    = relation === 'lover' || relation === 'spouse' ? spouseStarFact(fp1, fp2, opts.sexA, opts.sexB) : undefined;

  // 종합 점수 산출 (가중 합산 → 0~100)
  // 관계 미지정·연인: 일지(30) + 일간(20) + 십신역학(25) + 오행보완(25)
  const w = profile.weights;
  const branchRaw    = branchRel.type === 'chung' ? profile.chungScore : branchRel.score;
  const sipshinRaw   = sipshinD.score + (spouse?.bonus ?? 0);
  const branchScore  = Math.max(0, Math.min(10, branchRaw + 5)) / 10 * w.branch;
  const stemScore    = Math.max(0, Math.min(8,  stemRel.score  + 2)) / 8  * w.stem;
  const sipshinScore = Math.max(0, Math.min(profile.sipshinSpan, sipshinRaw + profile.sipshinOffset)) / profile.sipshinSpan * w.sipshin;
  const elemScore    = elComp.mutual * w.element;

  const total = Math.round(branchScore + stemScore + sipshinScore + elemScore);

  const level: CompatLevel =
    total >= 80 ? '천생연분' :
    total >= 65 ? '좋음' :
    total >= 45 ? '보통' :
    total >= 30 ? '노력 필요' :
                 '주의';

  // 요약
  const summary: string[] = [
    `일간 관계: ${stemRel.label}`,
    `일지 관계: ${branchRel.label}`,
    `십신 역학: ${sipshinD.label}`,
    `오행 보완: ${elComp.label}`,
  ];
  if (spouse) summary.push(spouse.label);

  // 일지 코멘트 — 배우자궁 해석은 연인(또는 관계 미지정)일 때만
  const spouseFrame = !relation || relation === 'lover' || relation === 'spouse';
  if (branchRel.type === 'chung') {
    summary.push(spouseFrame
      ? '일지충으로 배우자궁 불안정 — 연애 중 갈등·변동 경향. 서로의 성장 방향이 다를 수 있음.'
      : '일지충 — 생활 리듬과 습관이 부딪히기 쉬움. 거리와 역할을 정해 두면 덜 부딪힘.');
  } else if (branchRel.type === 'yukhap') {
    summary.push(spouseFrame
      ? '일지 육합 — 가장 강한 배우자궁 합. 서로 자연스럽게 이끌리고 안정된 동반자 구조.'
      : '일지 육합 — 생활 리듬이 잘 맞아 같이 있을 때 편한 구조.');
  }

  // 일간합이면 특별 코멘트
  if (stemRel.type === 'combine') {
    summary.push(`일간 천간합(${stemA}${stemB}→${stemRel.element ?? ''}) — 두 사람이 만나면 새로운 에너지가 생겨남. 강한 끌림과 결속력.`);
  }

  return {
    stems: { a: stemA, b: stemB },
    dayBranches: { a: branchA, b: branchB },
    stemRelation:      stemRel,
    dayBranchRelation: branchRel,
    elementComplement: elComp,
    sipshinDynamic:    sipshinD,
    ...(relation ? { relation } : {}),
    ...(spouse ? { spouseStar: spouse } : {}),
    score: total,
    parts: scoreParts(total, { stem: [stemScore, w.stem], branch: [branchScore, w.branch], sipshin: [sipshinScore, w.sipshin], element: [elemScore, w.element] }),
    level,
    summary,
  };
}

/** 항목 점수를 정수로 — 합이 총점과 같게, 반올림에서 남는 1~2점은 만점이 가장 큰 항목에 */
function scoreParts<K extends string>(total: number, raw: Record<K, [number, number]>): Record<K, { got: number; max: number }> {
  const keys = Object.keys(raw) as K[];
  const out = {} as Record<K, { got: number; max: number }>;
  for (const k of keys) out[k] = { got: Math.round(raw[k][0]), max: raw[k][1] };
  const diff = total - keys.reduce((n, k) => n + out[k].got, 0);
  if (diff) {
    const big = [...keys].sort((a, b) => raw[b][1] - raw[a][1]).find(k => out[k].got + diff >= 0 && out[k].got + diff <= out[k].max) ?? keys[0];
    out[big].got += diff;
  }
  return out;
}

/**
 * 궁합 엔진 단일 진입점 — 두 원국을 공통 엔진(analyzeChart)으로 각각 분석한 뒤 비교한다.
 * 서버(compat-server)·궁합 화면·종합 풀이의 궁합 탭이 모두 이 함수를 쓴다.
 */
export function analyzeCompat(fpA: FourPillars, fpB: FourPillars, opts: CompatOptions = {}): { analysis: CompatAnalysis; chartA: ChartFacts; chartB: ChartFacts } {
  const chartA = analyzeChart(fpA);
  const chartB = analyzeChart(fpB);
  const analysis = compareCharts(fpA, fpB, chartA.advanced.strengths.ratios, chartB.advanced.strengths.ratios, opts);
  return { analysis, chartA, chartB };
}

// ── 궁합 LLM 프롬프트 빌더 ──

// 관계 유형·페르소나·섹션은 features/compat.ts 의 기능 스펙에서 온다.
export type { CompatRelation } from './features/compat';

export const RELATION_LABEL: Record<CompatRelation, string> = {
  lover:    COMPAT_FEATURE.relations.lover.label,
  spouse:   COMPAT_FEATURE.relations.spouse.label,
  friend:   COMPAT_FEATURE.relations.friend.label,
  coworker: COMPAT_FEATURE.relations.coworker.label,
  family:   COMPAT_FEATURE.relations.family.label,
};

export interface CompatFactSheet {
  relation?: CompatRelation;
  personA: {
    stem: Stem;
    branch: Branch;
    element: Element;
    bodyStrength: 'strong' | 'weak' | 'neutral';
    yongsin: Element | null;
    /** 성향 한 줄·키워드 (chart-traits.ts) — 다른 풀이와 같은 사람으로 쓰게 */
    trait?: { line: string; keywords: string[] };
  };
  personB: {
    stem: Stem;
    branch: Branch;
    element: Element;
    bodyStrength: 'strong' | 'weak' | 'neutral';
    yongsin: Element | null;
    trait?: { line: string; keywords: string[] };
  };
  analysis: CompatAnalysis;
}

/** 십신을 쉬운 말과 함께 — "꾸준히 만들어 내는 재주(식신)" */
const gloss = (tg: string): string => (TERM_GLOSS[tg] ? `${TERM_GLOSS[tg]}(${tg})` : tg);

/**
 * 두 사람의 성향 — 종합·연애 풀이가 쓰는 것과 같은 한 줄 (chart-traits).
 * 예전엔 일간과 신강약만 넘겨서, 다른 풀이에서 "오래 재는 사람" 이던 사람이 궁합에서는 "말이 앞서 나가는 사람" 이 됐다 (2026-12-24 사용자 비평).
 */
function traitBlock(a?: { line: string; keywords: string[] }, b?: { line: string; keywords: string[] }): string {
  if (!a || !b) return '';
  return `

[두 사람의 성향 — 성격·속도를 말할 땐 여기서 벗어나지 마. 이 사람의 다른 풀이도 이 말로 쓰여 있다]
A: ${a.line} (${a.keywords.join(', ')})
B: ${b.line} (${b.keywords.join(', ')})
십신 관계(누가 누구에게 어떤 사람인지)는 "둘 사이에서 주고받는 것" 을 말할 때만 쓰고, 그것으로 한 사람의 성격을 뒤집지 마.`;
}

export function buildCompatPrompt(cfs: CompatFactSheet): { system: string; user: string } {
  const { personA, personB, analysis } = cfs;
  const relation = cfs.relation ?? 'lover';

  // system 은 관계 유형별 4종 — 사용자 데이터를 넣지 않아 prompt cache 가 걸린다.
  const system = `너는 한국 전통 사주명리 궁합 전문가인데, 사주를 모르는 사람에게 믿을 만한 상담사가 차분히 설명하듯 쉽게 써.
${COMPAT_FEATURE.relations[relation].persona}

${VOICE_RULES}

규칙:
1. 두 사람은 'A', 'B'로 불러. 이름 금지.
2. 팩트 기반으로만. 없는 사실 지어내지 마.
3. "~할 것이다" 단정 금지. [글 기준]의 확신 세 단계대로 써.
4. 점집 말투·보고서 말투 금지.
5. ${COMPAT_BODY_RULE}
6. 구체적으로 — "잘 맞는다/안 맞는다" 뭉뚱그리기 금지. 어떤 상황에서 어떻게 나타나는지 장면으로.
7. 부딪히는 기운이 있어도 갈등을 과장하지 마. [글 기준]대로 장면 하나 + 그때 각자 미루거나 줄일 것 하나.
   이 사이의 가장 큰 고비는 풀이 전체에서 하나로 정해 — 갈등 섹션과 오래가려면 섹션이 서로 다른 것을 "가장 큰 고비" 라고 하지 마.
   "부딪히는 글자가 없어서 오히려 ~" 처럼 무엇이 나와도 맞는 근거는 쓰지 마.
11. 근거는 섹션마다 달라야 한다. [서로에게 어떤 사람인지](십신 관계)를 근거로 드는 섹션은 영향 섹션 하나뿐이다 — 다른 섹션은 일간·일지 관계, 오행 보완, 두 사람의 성향, 신강약에서 골라.
12. 연인·부부 궁합의 [해볼 것] 섹션은 두 사람이 같이 지내는 장면(연락·데이트·다툼 뒤·기념일·집안일)에서 골라. 할 일 목록·역할 분담 같은 일하는 장면은 동료 궁합에서만.
9. 점수는 화면 맨 위에 따로 나온다. 본문·제목에 점수 숫자나 등급 이름을 쓰지 마.
10. 시기를 말할 땐 지금부터 20년 안쪽만.
8. 같은 비유를 다른 섹션에서 다시 쓰지 마.`;

  const user = `[궁합 데이터]
A: ${personA.stem}일간(${personA.element}) 일지 ${personA.branch} — 신강약: ${personA.bodyStrength} / 용신: ${personA.yongsin ?? '중화'}
B: ${personB.stem}일간(${personB.element}) 일지 ${personB.branch} — 신강약: ${personB.bodyStrength} / 용신: ${personB.yongsin ?? '중화'}
${traitBlock(personA.trait, personB.trait)}

[핵심 궁합 분석]
${analysis.summary.map(s => `- ${s}`).join('\n')}

[서로에게 어떤 사람인지 — 방향을 바꿔 쓰지 마. 근거에 쓸 땐 아래 그대로]
- A에게 B는 ${gloss(analysis.sipshinDynamic.theyToMe)}
- B에게 A는 ${gloss(analysis.sipshinDynamic.meToThem)}

종합 궁합 점수: ${analysis.score}/100 (${analysis.level})

아래 ${COMPAT_FEATURE.sections.length}개 섹션으로, 라벨과 순서를 그대로 지켜서 분석해줘.

출력 형식: JSON 배열만. 앞뒤에 다른 말 붙이지 마.
[{"label":"...", "title":"...", "body":"..."}, ...]
- label: 아래 대괄호 라벨을 대괄호 없이 그대로 복사.
- ${TITLE_RULE}
  첫 번째 섹션의 title 은 이 관계 전체를 한 줄로 정의하는 문장으로 써 — 화면 맨 위에 점수와 같이 걸린다.
  예) "말 안 해도 편한데, 결정은 늘 엇갈리는 사이"
- body: 규칙 5의 3문단 구조 ([해볼 것] 섹션만 세 줄). 문단 사이 줄바꿈은 JSON 문자열 안에서 반드시 \\n 으로 이스케이프해.

${sectionsPromptBlock(COMPAT_FEATURE.sections)}`;

  return { system, user };
}
