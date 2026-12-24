/**
 * 사주 상품표 — 무엇이 유료이고 얼마인지는 이 파일이 전부다 (2026-12-24 사용자 결정).
 *
 *   "코드가 무료로 짜여 있으면 무료, 유료로 짜여 있으면 유료." 환경변수 스위치·가짜 결제 문·가격 A/B 는 없앴다.
 *
 *   · 계산 화면(명식·일주 카드·인생 주가·탭·궁합 점수·이름의 소리·공유 카드): 무료, 로그인 없음
 *   · 오늘의 사주(AI): 무료, 로그인, 하루 상한
 *   · 그 밖의 AI 풀이: 앞부분 맛보기 + 나머지 유료. 상품은 셋, 전부 1,000원, 기한 없음
 *       2027 새해 운세 / 종합 풀이 / 연애·직업·궁합 묶음
 *
 * 셋 다 판다 (2026-12-24). 잠긴 편의 본문은 서버가 구매 기록을 보고 빼서 내려 준다 (paywall/entitle.ts) —
 * 화면은 서버가 붙여 준 locked 표시만 믿는다. 한 번 사면 그 생일(리포트 하나)로 계속 열린다.
 * 유료 전환 전에 받아 둔 풀이는 계속 열려 있다 (entitle.ts PAID_SINCE).
 * 무료 맛보기는 "진짜 품질이 보이는 앞부분" 이다. 블러 처리한 가짜 글이 아니라 실제 풀이 몇 편을 그대로 보여 준다.
 */
import type { ReadingType } from '../features';

export type ProductId = 'report2027' | 'full' | 'trio';

/** 잠금을 적용하는 화면 — 원국 풀이 3종 + 궁합. 오늘의 사주는 늘 무료다. */
export type GatedReading = Exclude<ReadingType, 'today'> | 'compat';

export interface Product {
  id: ProductId;
  name: string;
  /** 값(원). 페이앱 결제 요청 최소 금액이 1,000원이라 그 아래로는 못 내린다 */
  price: number;
  /** 결제 화면 "받는 것" 한 줄 */
  gets: string;
  /**
   * 결제 화면 "받는 것" 표 — 편 수와 분량. 잠긴 제목을 다시 늘어놓지 않는다 (방금 본 것을 또 적으면 분량을 알 수 없다, 2026-12-24 사용자 비평).
   * 분량은 review-gen 으로 뽑아 잰 값이다. 지시문에서 분량을 바꾸면 여기도 고친다.
   */
  parts?: { name: string; desc: string }[];
  /** 해가 바뀔 때 어떻게 되는지 한 줄 — 올해·내년처럼 그해에 묶인 편이 있는 상품만 */
  yearNote?: string;
  /** 이 상품이 여는 풀이들. 비어 있으면 따로 만든 화면(잠금 구간 없음) */
  unlocks: GatedReading[];
}

export const PRODUCTS: Record<ProductId, Product> = {
  // 이름: 10대부터 80대까지 바로 알아듣는 말로 (2026-12-24 "정밀 풀이" → "새해 운세"). DB 의 상품 id 는 그대로 report2027
  report2027: {
    id: 'report2027', name: '2027 새해 운세', price: 1000,
    gets: '내 여덟 글자와 오행, 열두 달마다 일·돈·연애 점수와 그 달에 할 일, 분야별 좋은 달·조심할 달과 이유, 흐름이 바뀌는 때, 10년 흐름 속 2027',
    unlocks: [],
  },
  full: {
    id: 'full', name: '종합 사주 풀이', price: 1000,
    gets: '강점·약점·관계·일과 돈·올해·내년·10년 흐름·처방까지 나머지 8편',
    parts: [
      { name: '8편', desc: '강점 · 약점 · 관계 · 일과 돈 · 올해 · 내년 · 인생 흐름 · 처방' },
      { name: '분량', desc: '편마다 350자 안팎, 모두 3,000자쯤이에요. 편마다 본문, 근거, 해볼 것이 있어요.' },
    ],
    yearNote: '해가 바뀌면 올해·내년 편을 그해에 맞춰 새로 써요. 돈은 다시 내지 않아요.',
    unlocks: ['full'],
  },
  trio: {
    id: 'trio', name: '연애·직업·궁합 묶음', price: 1000,
    gets: '연애운·직업과 재물운·궁합 풀이의 나머지 편 전부',
    parts: [
      { name: '연애운 4편', desc: '인연 · 타이밍 · 피할 유형 · 무기' },
      { name: '직업·재물운 4편', desc: '직장 vs 사업 · 재물 · 타이밍 · 환경' },
      { name: '궁합 5편', desc: '속도 · 갈등 · 영향 · 시너지 · 오래가려면' },
      { name: '분량', desc: '편마다 250~350자, 세 풀이를 합쳐 3,700자쯤이에요. 편마다 본문, 근거, 해볼 것이 있어요.' },
    ],
    yearNote: '해가 바뀌면 시기를 다루는 편을 그해에 맞춰 새로 써요. 돈은 다시 내지 않아요.',
    unlocks: ['love', 'career', 'compat'],
  },
};

/** 지금 실제로 잠그고 파는 풀이. 여기서 빼면 그 풀이는 전부 무료로 열린다 */
export const SOLD_READINGS: readonly GatedReading[] = ['full', 'love', 'career', 'compat'];

/** 풀이마다 무료로 보여 주는 앞부분 (섹션 라벨). 이 밖의 섹션이 잠긴다. */
export const FREE_LABELS: Record<GatedReading, string[]> = {
  // 11편 중 3편 — 이 사람을 정의하는 총평·기질·오행. 여기서 "내 얘기네" 가 나와야 산다.
  full:   ['총평', '기질', '오행'],
  // 5편 중 1편 — 연애에서 반복되는 진짜 원인. 제일 아프게 맞는 편이라 미리보기로 쓴다.
  love:   ['민낯'],
  // 5편 중 1편 — 맞는 직업 3개 이상. 구체적 이름이 나와서 품질이 바로 보인다.
  career: ['직업'],
  // 6편 중 1편 — 첫인상과 기본 호환. 점수·쉬운 분석 패널은 원래대로 무료.
  compat: ['케미'],
};

/** 섹션 라벨이 없는 옛 저장분 — 앞에서 이만큼을 무료로 본다 */
export const FREE_COUNT_FALLBACK: Record<GatedReading, number> = { full: 3, love: 1, career: 1, compat: 1 };

/** 이 풀이를 여는 상품 */
export const PRODUCT_FOR: Record<GatedReading, ProductId> = { full: 'full', love: 'trio', career: 'trio', compat: 'trio' };

export function isGated(t: string): t is GatedReading {
  return t === 'full' || t === 'love' || t === 'career' || t === 'compat';
}

export function isProductId(v: unknown): v is ProductId {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(PRODUCTS, v);
}

export interface SectionLike { label?: string; /** 서버가 본문을 빼고 내려 준 잠긴 편 */ locked?: boolean }

/**
 * 섹션별 잠금 판정. owned 는 이 기기(또는 계정)가 가진 상품.
 * 반환: 섹션마다 null(열림) 또는 그 섹션을 여는 상품 id. 팔지 않는 풀이(SOLD_READINGS 밖)는 전부 열린다.
 */
export function lockPlan(reading: GatedReading, sections: SectionLike[], owned: ReadonlySet<ProductId>, sold: readonly GatedReading[] = SOLD_READINGS): (ProductId | null)[] {
  const product = PRODUCT_FOR[reading];
  if (!sold.includes(reading) || owned.has(product)) return sections.map(() => null);
  const free = new Set(FREE_LABELS[reading]);
  const hasLabels = sections.some(s => !!s.label);
  return sections.map((s, i) => {
    const isFree = hasLabels ? (!!s.label && free.has(s.label)) : i < FREE_COUNT_FALLBACK[reading];
    return isFree ? null : product;
  });
}

/**
 * 잠긴 편의 본문을 뺀다 — 서버가 응답을 내보내기 직전에 쓴다. open 이면(샀거나 팔지 않는 풀이) 그대로.
 * 라벨과 제목은 남긴다: 화면이 "무엇이 잠겨 있는지" 를 보여 줘야 한다.
 */
export function veilSections<S extends SectionLike & { title: string; body: string }>(reading: string, sections: S[], open: boolean): S[] {
  if (!isGated(reading) || !SOLD_READINGS.includes(reading)) return sections;
  // 본문이 아직 안 쓰인 편(맛보기만 쓴 상태)은 산 사람에게도 잠긴 줄로 — 빈 편을 그리지 않는다. 다시 열면 이어 쓴다 (two-stage.ts)
  if (open) return sections.some(s => !s.body.trim()) ? sections.map(s => (s.body.trim() ? s : { ...s, locked: true })) : sections;
  const plan = lockPlan(reading, sections, new Set());
  return sections.map((s, i) => (plan[i] || !s.body.trim() ? { ...s, body: '', locked: true } : s));
}

/** 서버가 잠가서 내려 준 편마다 그 편을 여는 상품 (열린 편은 null) — 화면은 이것만 본다 */
export function lockedPlan(reading: GatedReading, sections: SectionLike[]): (ProductId | null)[] {
  return sections.map(s => (s.locked ? PRODUCT_FOR[reading] : null));
}

/**
 * 화면에 붙이는 값 표시 — 파는 풀이면 값, 아니면 null(무료).
 * 첫 화면·진열대는 이것만 본다. SOLD_READINGS 를 바꾸면 표시도 같이 바뀐다.
 */
export function readingPrice(reading: string): number | null {
  return isGated(reading) && SOLD_READINGS.includes(reading) ? PRODUCTS[PRODUCT_FOR[reading]].price : null;
}

/** 지금 실제로 파는 상품 — 따로 만든 화면(잠금 구간 없음)이거나, 여는 풀이가 전부 SOLD_READINGS 에 있는 것. 약관·상품표는 이것만 보여 준다 */
export function soldProducts(sold: readonly GatedReading[] = SOLD_READINGS): Product[] {
  return (Object.values(PRODUCTS) as Product[]).filter(p => p.unlocks.length === 0 || p.unlocks.every(r => sold.includes(r)));
}

export function priceOf(id: ProductId): number {
  return PRODUCTS[id].price;
}

export function won(n: number): string {
  return `${n.toLocaleString('ko-KR')}원`;
}

/** 받침에 맞는 목적격 조사 (풀이를 · 연애운을) */
export function objParticle(word: string): string {
  const c = word.charCodeAt(word.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return '을(를)';
  return (c - 0xac00) % 28 === 0 ? '를' : '을';
}
