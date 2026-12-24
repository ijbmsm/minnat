/**
 * 팩폭 3줄 — 규칙 엔진만 (LLM 없음). 캡처해서 단톡방에 던지라고 만든 짧은 놀림 3줄.
 *
 * 1줄: 일간 기준으로 오행 비율을 십신 다섯 묶음(비겁·식상·재성·관성·인성)으로 나눠 제일 센 묶음.
 *      가중치는 1965~2005년 생일 3천 개에서 다섯 묶음이 각 20% 안팎으로 나오게 맞췄다.
 * 2줄: 오행 비율이 제일 낮은 오행 (같으면 목화토금수 순 앞쪽).
 * 3줄: 신강·신약·중화.
 * 건강·돈 사고·관계 파탄 같은 무서운 말은 쓰지 않는다. 재미용.
 * 2026-12-22 외부 검토: "소주 세 병" 은 신뢰+재미 톤에서 혼자 커뮤니티 드립이 된다 — 재미는 일상 장면으로만 (copy-rules.ts MEME).
 */
import { CONTROLS, ELEMENTS, GENERATES, STEM_DATA, type Element, type Stem } from './constants';

export type RoastGroup = '비겁' | '식상' | '재성' | '관성' | '인성';

const GROUP_LINE: Record<RoastGroup, string> = {
  비겁: '남 말 듣는 척하다가 결국 자기 뜻대로 해요.',
  식상: '생각보다 말이 먼저 나가요. 후회는 집에 가서 해요.',
  재성: 'N빵 계산은 1초, 답장은 3시간이에요.',
  관성: '규칙 어기는 사람 보면 속으로 메모해 둬요.',
  인성: '남 고민은 잘 들어 주는데 자기 고민은 검색창에 물어봐요.',
};

const LOW_LINE: Record<Element, string> = {
  목: '계획은 세우는데 시작 버튼을 자꾸 미뤄요.',
  화: '좋아도 티가 안 나서 다들 화난 줄 알아요.',
  토: '약속은 잡는데 장소 정하는 건 늘 남한테 넘겨요.',
  금: '거절을 못 해서 2차까지 끌려가요.',
  // 2026-12-24: "일단 저지르고 생각은 다음 날 해요" 였다. 물이 없다는 건 '식히지 못한다' 는 뜻인데 '생각 없이 저지른다' 로 써서,
  // 바로 아래 총평("먼저 듣고 오래 생각한 다음에 움직여요")과 한 화면에서 정반대가 됐다 (사용자 비평 두 편이 모두 짚음)
  수: '한번 꽂히면 새벽까지 달려요. 식히는 법은 아직 못 배웠어요.',
};

/**
 * 1줄·3줄과 정반대가 되는 2줄은 다른 문장으로 바꾼다 — 세 줄이 서로 다른 규칙에서 나와 한 사람 얘기로 안 읽히던 것.
 * 쇠가 적다(끊지 못한다) × 자기 뜻대로 하는 사람·고집 센 사람: "거절을 못 해서 끌려가요" 가 앞뒤 줄과 부딪힌다.
 */
const LOW_LINE_ALT: Partial<Record<Element, string>> = {
  금: '정리할 걸 알면서도 서랍에 다시 넣어 둬요.',
};
const lowLineFor = (low: Element, group: RoastGroup, body: BodyStrength): string =>
  low === '금' && (group === '비겁' || body === 'strong') ? LOW_LINE_ALT.금! : LOW_LINE[low];

export type BodyStrength = 'strong' | 'weak' | 'neutral';

const BODY_LINE: Record<BodyStrength, string> = {
  strong:  '고집을 꺾으려면 본인이 납득할 시간이 필요해요.',
  weak:    '"괜찮아"를 하루에 열 번은 말해요.',
  neutral: '어느 자리에 데려다 놔도 적당히 섞여요. 그게 제일 얄미워요.',
};

const generatedBy = (e: Element): Element => ELEMENTS.find((x) => GENERATES[x] === e)!;
const controlledBy = (e: Element): Element => ELEMENTS.find((x) => CONTROLS[x] === e)!;

export function roastGroupOf(stem: Stem, ratios: Record<Element, number>): RoastGroup {
  const e = STEM_DATA[stem].element;
  const scored: [RoastGroup, number][] = [
    ['비겁', (ratios[e] ?? 0) * 0.8],
    ['식상', (ratios[GENERATES[e]] ?? 0) * 1.4],
    ['재성', (ratios[CONTROLS[e]] ?? 0) * 1.1],
    ['관성', (ratios[controlledBy(e)] ?? 0) * 1.2],
    ['인성', (ratios[generatedBy(e)] ?? 0) * 1.0],
  ];
  let best = scored[0];
  for (const s of scored) if (s[1] > best[1]) best = s;
  return best[0];
}

export function lowestElement(ratios: Record<Element, number>): Element {
  return ELEMENTS.reduce((a, x) => ((ratios[x] ?? 0) < (ratios[a] ?? 0) ? x : a), ELEMENTS[0]);
}

/** 팩폭 3줄 — 같은 사주면 늘 같은 3줄 */
export function roastLines(stem: Stem, ratios: Record<Element, number>, body: BodyStrength): [string, string, string] {
  const group = roastGroupOf(stem, ratios);
  return [GROUP_LINE[group], lowLineFor(lowestElement(ratios), group, body), BODY_LINE[body]];
}

export const ROAST_ALL_LINES: string[] = [...Object.values(GROUP_LINE), ...Object.values(LOW_LINE), ...Object.values(LOW_LINE_ALT), ...Object.values(BODY_LINE)];
