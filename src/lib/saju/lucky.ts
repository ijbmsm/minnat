/**
 * 행운 카드 — 용신 오행에서 색·숫자·방향을 코드로 정한다.
 *
 * 처방 섹션의 LLM 지시(features/natal.ts)와 같은 표다:
 *   목 초록/3,8/동 · 화 빨강/2,7/남 · 토 노랑/5,10/가운데 · 금 흰색/4,9/서 · 수 검정/1,6/북
 * 용신이 없으면(중화) 가장 약한 오행 기준 — LLM 에게 준 규칙과 같다.
 * 화면이 이 값을 직접 그리므로 AI 글과 그림이 서로 다른 색을 말할 일이 없다.
 *
 * 순수 함수: 클라이언트·서버 어디서든 쓴다.
 */
import type { Element } from './constants';

export interface LuckyCard {
  /** 기준 오행 */
  element: Element;
  /** 용신에서 왔는지, 가장 약한 오행에서 왔는지 */
  source: 'yongsin' | 'weakest';
  color: string;
  /** 색 견본용. 흰색·검정은 테마에 따라 테두리를 같이 그려야 보인다 */
  colorHex: string;
  numbers: [number, number];
  direction: string;
  /** 한 줄 쉬운 설명 */
  plainLine: string;
}

const TABLE: Record<Element, Omit<LuckyCard, 'element' | 'source' | 'plainLine'> & { plain: string }> = {
  목: { color: '초록', colorHex: '#3f8f4f', numbers: [3, 8],  direction: '동쪽',   plain: '자라고 뻗어 나가는 나무 기운' },
  화: { color: '빨강', colorHex: '#c8402f', numbers: [2, 7],  direction: '남쪽',   plain: '밝게 드러나는 불 기운' },
  토: { color: '노랑', colorHex: '#d9a521', numbers: [5, 10], direction: '가운데', plain: '중심을 잡아 주는 흙 기운' },
  금: { color: '흰색', colorHex: '#f4f1ea', numbers: [4, 9],  direction: '서쪽',   plain: '정리하고 다듬는 쇠 기운' },
  수: { color: '검정', colorHex: '#1d2530', numbers: [1, 6],  direction: '북쪽',   plain: '차분히 흐르는 물 기운' },
};

const ORDER: Element[] = ['목', '화', '토', '금', '수'];

/** 점수가 가장 낮은 오행. 같으면 목·화·토·금·수 순서로 앞의 것 (결과가 늘 같게). */
export function weakestElement(scores: Partial<Record<Element, number>> | null | undefined): Element | null {
  if (!scores) return null;
  let best: Element | null = null;
  for (const el of ORDER) {
    const v = scores[el];
    if (typeof v !== 'number' || !Number.isFinite(v)) continue;
    if (best === null || v < (scores[best] as number)) best = el;
  }
  return best;
}

/**
 * @param yongsin 용신 오행. null = 중화(억부 부적용)
 * @param scores  오행 세력 점수(없어도 됨). 용신이 없을 때 가장 약한 오행을 고르는 데 쓴다
 * @returns 정할 근거가 없으면 null
 */
export function luckyFor(
  yongsin: Element | null | undefined,
  scores?: Partial<Record<Element, number>> | null,
): LuckyCard | null {
  const el = yongsin ?? weakestElement(scores);
  if (!el || !TABLE[el]) return null;
  const t = TABLE[el];
  const source: LuckyCard['source'] = yongsin ? 'yongsin' : 'weakest';
  return {
    element: el,
    source,
    color: t.color,
    colorHex: t.colorHex,
    numbers: t.numbers,
    direction: t.direction,
    plainLine: source === 'yongsin'
      ? `${t.plain}은 내 사주의 균형을 잡아 주는 쪽이에요. 옷이나 소품으로 곁에 두면 마음을 다잡는 데 도움이 되기 쉬워요.`
      : `${t.plain}은 내 사주에서 비교적 옅은 쪽이에요. 옷이나 소품으로 곁에 두고 비어 있는 쪽을 떠올려 보는 게 좋아요.`,
  };
}
