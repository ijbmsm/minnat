/**
 * 사주 단품 상품표 — 가격·무료 미리보기·잠금 구간을 한 곳에 둔다 (2026-12-22).
 *
 * 정한 것 (기획 문서 "사주 유료화 기획: 원가와 가격"):
 *   · 묶음·크레딧 없이 풀이 하나씩 판다.
 *   · 고민 질문 990원 · 개별 운세(신년운세·연애·직업·궁합) 1,900원 · 종합 풀이 2,900원.
 *   · 처음 2주는 정가 고정. 사주 방문이 하루 100명을 넘으면 개별 운세 990원을 절반에게 보여 주는
 *     A/B 를 켠다 — 스위치는 여기 있고 기본은 꺼져 있다 (NEXT_PUBLIC_SAJU_PRICE_AB=1 로 켠다).
 *
 * 무료 미리보기는 "진짜 품질이 보이는 앞부분" 이다. 블러 처리한 가짜 글이 아니라 실제 풀이 몇 편을
 * 그대로 보여 주고, 나머지는 제목(이 사람 원국에서 나온 한 줄)까지만 보여 준다.
 * 그래야 안 산 이유가 "비싸서" 인지 "미리보기가 별로라서" 인지 갈라 볼 수 있다.
 *
 * 실제 결제는 아직 꺼져 있다 — mode.ts 의 결제 모드를 본다.
 */
import type { ReadingType } from '../features';

export type ProductId = 'full' | 'love' | 'career' | 'compat' | 'newyear' | 'report2027' | 'question';

/** 잠금을 적용하는 화면 — 원국 풀이 3종 + 궁합. 오늘의 사주는 늘 무료다. */
export type GatedReading = Exclude<ReadingType, 'today'> | 'compat';

export interface Product {
  id: ProductId;
  name: string;
  /** 정가(원) */
  price: number;
  /** A/B 에서 싼 쪽으로 보여 줄 값. 없으면 A/B 대상이 아니다. */
  abPrice?: number;
  /** 결제 화면 "받는 것" 한 줄 */
  gets: string;
  /** 이 상품이 여는 풀이와 섹션 라벨. 비어 있으면 그 풀이의 잠긴 섹션 전부. */
  unlocks: { reading: GatedReading; labels?: string[] } | null;
}

export const PRODUCTS: Record<ProductId, Product> = {
  full: {
    id: 'full', name: '종합 사주 풀이', price: 2900,
    gets: '강점·약점·관계·일과 돈·올해·내년·10년 흐름·처방까지 나머지 8편',
    unlocks: { reading: 'full' },
  },
  love: {
    id: 'love', name: '연애운', price: 1900, abPrice: 990,
    gets: '인연·만나는 시기·피할 유형·내 매력까지 나머지 4편',
    unlocks: { reading: 'love' },
  },
  career: {
    id: 'career', name: '직업·재물운', price: 1900, abPrice: 990,
    gets: '직장 vs 사업·재물·움직일 시기·맞는 환경까지 나머지 4편',
    unlocks: { reading: 'career' },
  },
  compat: {
    id: 'compat', name: '궁합 풀이', price: 1900, abPrice: 990,
    gets: '리듬 차이·갈등과 푸는 법·서로에게 주는 영향·오래가는 법까지 나머지 5편',
    unlocks: { reading: 'compat' },
  },
  newyear: {
    id: 'newyear', name: '2027 신년운세', price: 1900, abPrice: 990,
    gets: '종합 풀이 안의 올해·내년 2편 (월별 흐름·미리 알아둘 것)',
    unlocks: { reading: 'full', labels: ['올해', '내년'] },
  },
  // 2026-12-22: 신년운세는 종합 풀이 두 편(newyear) 대신 따로 떼어 판다 — /saju/2027/report.
  // 열두 달 × 일·돈·연애 점수와 달마다 할 일, 태어난 시간 반영. 생성은 결제 확인 뒤에만 (report2027-server.ts).
  report2027: {
    id: 'report2027', name: '2027 정밀 풀이', price: 1000, // 2026-12-23 3,900 → 1,900 → 1,000 (사용자 결정). 페이앱 결제 요청 최소 1,000원이라 더 낮추거나 A/B 낮은 값을 둘 수 없다
    gets: '내 여덟 글자와 오행, 열두 달마다 일·돈·연애 점수와 그 달에 할 일, 분야별 좋은 달·조심할 달과 이유, 흐름이 바뀌는 때, 10년 흐름 속 2027',
    // 종합 풀이의 섹션을 여는 상품이 아니라 따로 만든 화면이라 잠금 구간이 없다
    unlocks: null,
  },
  question: {
    id: 'question', name: '고민 질문 하나', price: 990,
    gets: '적어 주신 고민 하나에 내 사주로 답하는 한 편',
    // 고민 답을 따로 떼어 쓰는 풀이는 아직 없다 — 상품표와 결제 화면만 있고 입구는 그 기능과 같이 붙인다
    unlocks: null,
  },
};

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

/** 이 풀이를 통째로 여는 상품 */
export const PRODUCT_FOR: Record<GatedReading, ProductId> = { full: 'full', love: 'love', career: 'career', compat: 'compat' };

export function isGated(t: string): t is GatedReading {
  return t === 'full' || t === 'love' || t === 'career' || t === 'compat';
}

export function isProductId(v: unknown): v is ProductId {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(PRODUCTS, v);
}

export interface SectionLike { label?: string }

/**
 * 섹션별 잠금 판정. owned 는 이 기기(또는 계정)가 가진 상품.
 * 반환: 섹션마다 null(열림) 또는 그 섹션을 여는 상품 id 목록(첫 번째가 화면에 내세울 상품).
 */
export function lockPlan(reading: GatedReading, sections: SectionLike[], owned: ReadonlySet<ProductId>): (ProductId[] | null)[] {
  const free = new Set(FREE_LABELS[reading]);
  const hasLabels = sections.some(s => !!s.label);
  const whole = PRODUCT_FOR[reading];
  return sections.map((s, i) => {
    const isFree = hasLabels ? (!!s.label && free.has(s.label)) : i < FREE_COUNT_FALLBACK[reading];
    if (isFree) return null;
    if (owned.has(whole)) return null;
    // 일부만 여는 상품(신년운세 → 종합 풀이의 올해·내년)
    const partial = (Object.values(PRODUCTS) as Product[]).filter(p =>
      p.id !== whole && p.unlocks?.reading === reading && !!p.unlocks.labels && !!s.label && p.unlocks.labels.includes(s.label));
    if (partial.some(p => owned.has(p.id))) return null;
    return [whole, ...partial.map(p => p.id)];
  });
}

// ── 가격 변형 (A/B) ──

export type PriceVariant = 'base' | 'ab_low';

/**
 * 방문자 id 로 변형을 고른다. A/B 가 꺼져 있으면 모두 base.
 * 같은 사람은 늘 같은 쪽을 본다 (id 의 해시로 정하므로 새로고침해도 안 바뀐다).
 */
export function variantFor(visitorId: string | null, abOn: boolean): PriceVariant {
  if (!abOn || !visitorId) return 'base';
  let h = 2166136261;
  for (let i = 0; i < visitorId.length; i++) { h ^= visitorId.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) % 2 === 0 ? 'base' : 'ab_low';
}

export function priceOf(id: ProductId, variant: PriceVariant): number {
  const p = PRODUCTS[id];
  return variant === 'ab_low' && p.abPrice ? p.abPrice : p.price;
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
