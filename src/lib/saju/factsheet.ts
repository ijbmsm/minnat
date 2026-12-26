/**
 * SajuFactSheet — 룰 엔진 결과를 LLM 입력용 구조화 데이터로 변환.
 *
 * 이 파일은 순수 함수: 외부 IO 없음, 타입스크립트만.
 * 계산은 chart.ts(analyzeChart) 가 하고, 여기서는 LLM 이 읽을 모양(notableSignals·cautions·세운)으로만 바꾼다.
 * LLM이 generic 출력을 뱉지 않도록 notableSignals에 차트 고유 팩트를 3-8개 뽑음.
 */

import type { LoveStatus } from './features/love-status';
import type { FourPillars } from './engine';
import { ELEMENTS, STEM_DATA, type Element, type Stem, type Branch, type Sipshin } from './constants';
import { DAY_MASTER_PROFILE, SIPSHIN_DESC } from './interpret';
import type { AdvancedAnalysis } from './advanced';
import { analyzeChart, seyunFacts, type ChartFacts, type PillarFact, type SinsalResult } from './chart';
import { kstYear } from './time';

// 신살·기둥 타입은 chart.ts 로 옮겼다 — 기존 import 경로를 위해 다시 내보낸다.
export type { PillarFact, SinsalResult } from './chart';

// ── 버전 (캐시 키 일부) ──
// 2.7.0 (2026-12-16): 본문 어디에도 명리 용어 금지(근거 문단 포함) + 이 차트 신살·십신의 [쉬운 말] 사전,
//                     올해 섹션에 [올해] 블록(올해 들어온 기운·남은 달), 성격 단정 평서문도 보편 문장으로 센다.
// 2.6.0 (2026-12-16): "당연한 말이 너무 많다" — 공감 문장은 섹션당 한두 개, 나머지는 연도·달·기운 과부족·상황으로 이 차트에 묶는다.
//                     운 흐름 연도표·정해진 달을 실제로 프롬프트에 넣는다 (2.5.0 은 계산만 하고 빠뜨렸다).
// 2.4.0 (2026-12-16): 종합 풀이를 깊게 — 섹션마다 "더 들여다보기" 문단, 대운 흐름을 넘긴 "인생 흐름" 섹션.
// 2.3.2 (2026-12-15): 연말(11·12월)엔 올해 대신 내년에 시기 무게.
// 2.3.1 (2026-12-15): 타이밍은 지금부터 20년 안 대운만(focus.nearDaeun), 비유 앞뒤 확인 규칙.
// 2.3.0 (2026-12-15): 풀이 말투를 voice.ts 로 통일 — 쉬운 말 본문 + 접는 근거 + 짧은 해볼 것. 새 풀이를 받도록 올렸다.
export const FACTSHEET_VERSION = '3.1.0'; // 3.1.0 (2026-12-27, 플랜 7): 지지의 십신을 본기 기준으로 — 子·午·巳·亥 에서 정·편이 뒤집혀 있던 것(재료의 십신·점수가 달라진다). 3.0.0 (2026-12-25, 플랜 P2 편의 계약): 편은 결론·더 들여다보기·근거 세 칸이고 해볼 것은 편에서 뺐다 — 연애운·직업운은 풀이 끝 "해볼 것" 편에 세 가지(종합은 처방), 근거는 계산으로 편마다 배정(evidence.ts). 2.17.0 (2026-12-24 밤): 플랜 P1·P3 — 종합의 올해·내년 두 편을 "한 해" 한 편으로(11·12월엔 다음 해, 달 이름 없이 상·하반기까지), 종합에는 달 재료를 넘기지 않음, 연애 상황에 결혼했어요(재료의 새 인연 문장이 부부 사이로), 오늘 에너지는 verdict.ts 에서. 2.16.0 (2026-12-24): 3차 비평 — 줄기에 큰 결정의 때와 다툼 조언 방향(풀이마다 다른 해·반대 조언), "차트" 금지, 직업은 딱 세 가지. 2.15.0 (2026-12-24): 풀이마다 재료를 가른다(연애운은 연애만·직업운은 일과 돈만·종합은 전체만 — 네 풀이가 같은 달·해를 되풀이하던 것), 모든 풀이가 같이 쓰는 줄기(canon.ts), 연애·직업도 4문단 긴 풀이, 결론 첫 문장은 판정. 2.14.0 (2026-12-24): 2차 비평의 글 엇갈림 — 지시문 예시를 베끼던 근거·장면·"묵혔다가" 를 걷고, 앞뒤 맞추기 규칙, 나이·남은 날 수·지금 10년의 이름·평생 가장 좋은 때를 재료로, 보통 등급인 가장 낮은 해는 "조심할 해" 라 부르지 않기, 직장 vs 사업은 판정 먼저, 연애운의 지금 상황. 2.13.0 (2026-12-24): 조심할 달 동점 규칙을 2027 새해 운세와 통일(늦은 달). 2.12.0 (2026-12-23): "~면 돼요" 말끝 금지. 2.11.0 (2026-12-23): 사주 글 기준 한 벌(writing-standard.ts) — 칸 사전·제목 모양·해볼 것 말끝·확신 세 단계·쉬운 이름 하나. 2.10.0 (2026-12-23): 해요체로, 근거 문단에서만 용어 두 개까지 쉬운 뜻 먼저, im-not-ai 번역투 규칙 (voice.ts·copy-rules.ts). 2.9.0 2.9.0 (2026-12-22): 과장·투자 비유·밈 금지, "기운" 한 섹션 두 번까지, 권할 땐 이유 반 줄 (copy-rules.ts). 2.8.0 2.8.0 (2026-12-22): 성향 근거를 여덟 글자 전체(chart-traits)에서, 일간 이미지로 단정 금지


// ── 타입 ──

export interface SajuFactSheet {
  meta: {
    version:     string;
    cacheKey:    string;
    generatedAt: string;
  };
  dayMaster: {
    stem:     Stem;
    element:  Element;
    yang:     boolean;
    hanja:    string;
    image:    string;
    keywords: string[];
    core:     string;
    strength: string;
    weakness: string;
    vibe:     string;
  };
  pillars:      PillarFact[];
  elements:     Record<Element, number>;
  elementTotal: number;
  /** 십신별 등장 횟수 (일간 천간 본인 제외) */
  tenGodCounts: Partial<Record<Sipshin, number>>;
  /** 신강/신약/중화 — advanced 정량화 기반 */
  bodyStrength: 'strong' | 'weak' | 'neutral';
  /** 대운 시작 나이 */
  daeunStartAge: number;
  /** 대운 배열 — 십신 포함 (연애운 타이밍 등 렌즈별 분석용) */
  daeun: Array<{
    startAge:     number;
    startYear:    number;
    stem:         Stem;
    branch:       Branch;
    sipshinStem:  Sipshin;
    sipshinBranch: Sipshin;
  }>;
  /** 현재 + 내년 세운 (년운) */
  seyun: Array<{
    year:          number;
    stem:          Stem;
    branch:        Branch;
    stemElement:   Element;
    branchElement: Element;
    sipshinStem:   Sipshin;
    sipshinBranch: Sipshin;
  }>;
  /** advanced 레이어 분석 결과 */
  advanced: AdvancedAnalysis;
  /** 사용자 이름 (있으면 AI 호칭 개인화) */
  name?: string;
  /** 현재 고민 (있으면 AI 맥락 주입) */
  concern?: string;
  /** 연애운의 지금 상황 — 솔로·썸·연애 중 (features/love-status.ts) */
  loveStatus?: LoveStatus;
  /** 이 차트에서 가장 두드러진 팩트 3-8개 — LLM anchoring용 */
  notableSignals: string[];
  /** LLM이 단정 해석을 피해야 하는 주의사항 */
  cautions: string[];
  /** 신살 (역마·도화·천을귀인·양인·화개) */
  sinsal: SinsalResult[];
}

// ── 캐시 키 ──

export function makeCacheKey(
  fp: FourPillars,
  tier: 'free' | 'paid',
  type: string,
): string {
  const h = fp.hour ? String(fp.hour.gz) : 'x';
  // 대운 첫 칸(간지·시작 연도)도 넣는다 — 8자가 같아도 성별(순행/역행)·절입까지 남은 날이 다르면
  // 대운과 운 흐름 점수가 달라서, 예전엔 남녀가 같은 연애 풀이를 공유할 수 있었다.
  const d0 = fp.daeun[0];
  const du = d0 ? `${d0.pillar.gz}y${d0.startYear}` : 'x';
  return `saju:r:${FACTSHEET_VERSION}:${tier}:${type}:${fp.year.gz}-${fp.month.gz}-${fp.day.gz}-${h}:${du}`;
}

// ── 메인 함수 ──

export function buildFactSheet(
  fp: FourPillars,
  tier: 'free' | 'paid' = 'free',
  readingType: 'full' | 'today' | 'love' | 'career' = 'full',
  opts: { name?: string; concern?: string; loveStatus?: LoveStatus; applyHapHwa?: boolean; chart?: ChartFacts } = {},
): SajuFactSheet {
  const dm       = fp.day.stem;
  const dmData   = STEM_DATA[dm];
  const dmProfile = DAY_MASTER_PROFILE[dm];

  // ── 공통 엔진 출력 (chart.ts) — 이미 계산해 둔 게 있으면 그대로 쓴다
  const chart = opts.chart ?? analyzeChart(fp, { applyHapHwa: opts.applyHapHwa ?? false });
  const adv = chart.advanced;
  const { pillars, elements, elementTotal, tenGodCounts } = chart;

  // ── 신강/신약 — advanced 정량화 결과 사용 ──
  const bodyStrength = adv.bodyStrength;

  // ── 세운 (올해 + 내년) — KST 기준
  const currentYear = kstYear();
  const seyun = seyunFacts(dm, [currentYear, currentYear + 1]);

  // ── notableSignals ──
  const notableSignals: string[] = [];

  // 격국
  notableSignals.push(
    `격국: ${adv.geokGuk.name}` +
    (adv.geokGuk.projected ? ' (투간 확인)' : ' (투간 미확인, 추정)') +
    ` [${adv.geokGuk.confidence}]`
  );

  // 용신/기신 (중화·종격은 null)
  if (adv.yongSin.yongsin) {
    const presentFlag = adv.yongSin.present ? '' : ' ⚠️원국부재';
    notableSignals.push(
      `용신: ${adv.yongSin.yongsin}(${adv.yongSin.label})${presentFlag} — 기신: ${adv.yongSin.gisin} [억부법, heuristic]`
    );
  } else {
    notableSignals.push(`용신: ${adv.yongSin.label} — ${adv.yongSin.reason}`);
  }
  if (adv.yongSin.note) {
    notableSignals.push(`[용신 메모] ${adv.yongSin.note}`);
  }

  // 신강/신약 (정량화 기반)
  const strengthLabel = {
    strong:  `신강 (자비 ${Math.round(adv.strengths.ratios[STEM_DATA[dm].element] * 100)}% 수준)`,
    weak:    `신약 (자비 ${Math.round(adv.strengths.ratios[STEM_DATA[dm].element] * 100)}% 수준)`,
    neutral: '중화',
  }[bodyStrength];
  notableSignals.push(strengthLabel);

  // 사령신
  notableSignals.push(
    `사령신: ${adv.strengths.salyeong.stem}(${adv.strengths.salyeong.element}) — ${adv.strengths.salyeong.pos === 'jeongi' ? '정기' : adv.strengths.salyeong.pos === 'junggi' ? '중기' : '여기'} 당령`
  );

  // 천간합
  for (const sc of adv.hapChung.stemCombines) {
    notableSignals.push(
      `천간합 ${sc.a}${sc.b} → ${sc.transformed}화 ${sc.formed ? '성립(합화)' : '불성립(합이불화, 기반)'}`
    );
  }

  // 지지합
  for (const bh of adv.hapChung.branchHaps) {
    notableSignals.push(`지지 ${bh.type}: ${bh.branches.join('')} → ${bh.element}기운 강화`);
  }

  // 지지충
  for (const [a, b] of adv.hapChung.branchChungs) {
    notableSignals.push(`지지충: ${a}${b}충 — 해당 기둥 불안정, 변동성`);
  }

  // 오행 세력 과다·부재 (가중 기준)
  for (const el of ELEMENTS) {
    const ratio = adv.strengths.ratios[el];
    if (ratio >= 0.40) {
      notableSignals.push(`${el} 세력 과다 (${Math.round(ratio*100)}%) — 해당 오행 성향 강하게 발현`);
    } else if (ratio < 0.02) {
      notableSignals.push(`${el} 세력 거의 없음 — 해당 오행 에너지 부족`);
    }
  }

  // 십신 집중
  for (const [tg, cnt] of Object.entries(tenGodCounts) as [Sipshin, number][]) {
    if (cnt >= 3) {
      notableSignals.push(`${tg} ${cnt}개 집중 — ${SIPSHIN_DESC[tg]?.short ?? ''} 성향 강함`);
    } else if (cnt >= 2) {
      notableSignals.push(`${tg} 2개`);
    }
  }

  // 대운 이른/늦음
  const daeunAge = fp.daeun[0]?.startAge ?? 0;
  if (daeunAge <= 3) notableSignals.push(`대운 ${daeunAge}세 시작 — 매우 이른 대운 진입`);
  else if (daeunAge >= 8) notableSignals.push(`대운 ${daeunAge}세 시작 — 늦은 대운 진입`);

  // 시주 미상
  if (!fp.hour) notableSignals.push('시주 미입력 — 시간 관련 궁(직업·노년) 해석 불가');

  // 방합
  for (const bh of adv.hapChung.banghaps) {
    const completeness = bh.complete ? '완전방합' : '반방합(2지)';
    notableSignals.push(`방합 ${bh.branches.join('')} → ${bh.element}기운 결집 (${completeness})`);
  }

  // 신살
  const sinsal = chart.sinsal;
  for (const s of sinsal) {
    notableSignals.push(`${s.name}(${s.branches.join('')}): ${s.desc}`);
  }

  // ── 도메인 렌즈 — readingType별 notableSignals 필터 ──
  // love/career는 route.ts의 전용 focusSignals가 대체하므로 minimal만 유지
  // today는 일진×원국 작용에 집중 → 핵심 팩트만
  const filteredSignals = (() => {
    if (readingType === 'today') {
      // 오늘의 운세: 신강약·격국·용신·사령신·합충·대운 이른/늦음만 (신살·십신집중 제외)
      return notableSignals.filter(s =>
        s.startsWith('격국') ||
        s.startsWith('용신') ||
        s.startsWith('[용신 메모]') ||
        s.startsWith('신강') || s.startsWith('신약') || s.startsWith('중화') ||
        s.startsWith('사령신') ||
        s.startsWith('천간합') || s.startsWith('지지 ') || s.startsWith('지지충') ||
        s.startsWith('대운 ')
      );
    }
    // full: 모든 신호 유지
    return notableSignals;
  })();

  // ── 주의사항 ──
  const cautions: string[] = [];
  if (!fp.hour)               cautions.push('시주 없음: 시주 궁(직업·노년 운) 해석 제외');
  if (fp.trace.boundaryCaution) cautions.push('절기 경계 출생: 월주 불확실, 단정 금지');
  if (fp.trace.tzAdjust)        cautions.push(`${fp.trace.tzAdjust}: 입력한 시각을 당시 시계 기준으로 환산했음`);

  return {
    meta: {
      version:     FACTSHEET_VERSION,
      cacheKey:    makeCacheKey(fp, tier, readingType),
      generatedAt: new Date().toISOString(),
    },
    dayMaster: {
      stem:     dm,
      element:  dmData.element,
      yang:     dmData.yang,
      hanja:    dmData.hanja,
      image:    dmData.image,
      keywords: dmProfile.keyword,
      core:     dmProfile.core,
      strength: dmProfile.strength,
      weakness: dmProfile.weakness,
      vibe:     dmProfile.vibe,
    },
    pillars,
    elements,
    elementTotal,
    tenGodCounts,
    bodyStrength,
    daeunStartAge: daeunAge,
    daeun: chart.daeun,
    seyun,
    advanced: adv,
    name:    opts.name    || undefined,
    concern: opts.concern || undefined,
    loveStatus: readingType === 'love' ? opts.loveStatus : undefined,
    notableSignals: filteredSignals,
    cautions,
    sinsal,
  };
}
