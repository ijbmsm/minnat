/**
 * 두 단계로 쓰기 (2026-12-24) — 사지 않은 사람에게는 무료 편만 쓰고, 나머지는 결제가 확인된 뒤에 쓴다.
 *
 *   맛보기: 섹션은 전부 내되 본문은 무료 라벨만. 나머지는 제목만 (잠긴 줄에 보이는 그 제목).
 *   이어 쓰기: 이미 보여 준 편과 정해진 제목을 넘겨 주고 나머지 본문만 받는다. 제목은 바꾸지 않는다 — 보고 산 제목이다.
 *
 * system 프롬프트는 건드리지 않는다 (프롬프트 캐시가 두 단계에서 그대로 맞는다). 지시는 user 메시지 끝에 붙인다.
 * 순수 함수만 둔다 — AI 호출과 저장은 라우트가 한다.
 */
import { FREE_LABELS, SOLD_READINGS, isGated } from './catalog';

export interface StageSection { label?: string; title: string; body: string; /** 문단을 읽는 법 (writing-standard.ts SectionShape) — 이어 쓴 편의 것을 그대로 옮긴다 */ shape?: 'lmr' | 'todos' }

/** 이 풀이를 두 단계로 쓰는가 — 파는 풀이만 */
export function isTwoStage(reading: string): boolean {
  return isGated(reading) && SOLD_READINGS.includes(reading);
}

/** 본문이 아직 안 쓰인 편이 있는가 (맛보기만 쓴 상태) */
export function isIncomplete(reading: string, sections: StageSection[]): boolean {
  return isTwoStage(reading) && sections.some(s => !s.body.trim());
}

/** 맛보기 지시 — user 메시지 끝에 붙인다 */
export function previewSuffix(reading: string, labels: string[]): string {
  if (!isGated(reading)) return '';
  const free = FREE_LABELS[reading].filter(l => labels.includes(l));
  const rest = labels.filter(l => !free.includes(l));
  return `

[이번에는 앞부분만 쓴다]
- 섹션은 ${labels.length}개 전부, 라벨과 순서 그대로 내.
- body 는 다음 섹션만 써: ${free.join(', ')}. 분량과 3문단 구조는 원래대로.
- 나머지 섹션(${rest.join(', ')})은 title 만 쓰고 body 는 빈 문자열 "" 로 둬.
- 나머지 섹션의 title 도 대충 짓지 마. 나중에 그 제목 그대로 본문을 이어 쓴다 — 서로 겹치지 않게.
  다만 답을 제목에서 다 말하지 마. 연도·달·"좋다/조심" 같은 결론과 상대의 정체는 본문에 두고, 제목에는 이 사람 차트에서만 나오는 실마리 하나를 둬 — 읽으면 "그게 뭔데?" 가 남게.
  나쁜 예) "2027년은 천천히, 본격은 2031년부터", "불같이 급하고 말이 센 사람" (읽으면 더 볼 게 없다)
  본보기 문장은 일부러 주지 않는다 — 제목은 이 차트의 팩트에서 새로 지어. 다른 사람 풀이와 같은 제목이 나오면 안 된다.
- 위의 토큰 한도는 body 를 쓰는 섹션에만 해당해.`;
}

/** 이어 쓰기 지시 — 이미 쓴 편과 정해진 제목을 넘긴다 */
export function restSuffix(sections: StageSection[]): string {
  const done = sections.filter(s => s.body.trim());
  const todo = sections.filter(s => !s.body.trim());
  return `

[이어서 쓴다]
아래는 같은 사람에게 이미 써서 보여 준 섹션이야. 같은 사람이 이어 쓴 글로 읽히게 하고, 여기 나온 비유·첫 문장 모양·해볼 것을 되풀이하지 마. 내용이 어긋나서도 안 돼.
${JSON.stringify(done.map(s => ({ label: s.label, title: s.title, body: s.body })))}

이번에는 다음 섹션만 써. title 은 아래에 정해진 제목을 한 글자도 바꾸지 말고 그대로 써 (읽는 사람이 이 제목을 보고 열었다).
${todo.map(s => `- ${s.label}: ${s.title}`).join('\n')}

출력은 이 ${todo.length}개 섹션만 담은 JSON 배열. 라벨과 순서는 위 목록 그대로.`;
}

/** 이어 쓴 본문을 제자리에 넣는다. 제목은 먼저 보여 준 것을 지킨다. 빠진 편이 있으면 null (다시 써야 한다) */
export function mergeRest<S extends StageSection>(current: S[], rest: StageSection[]): S[] | null {
  const byLabel = new Map(rest.filter(r => r.label && r.body.trim()).map(r => [r.label as string, r]));
  const out = current.map(s => {
    if (s.body.trim()) return s;
    const r = s.label ? byLabel.get(s.label) : undefined;
    return r ? { ...s, body: r.body, ...(r.shape ? { shape: r.shape } : {}) } : s;
  });
  return out.some(s => !s.body.trim()) ? null : out;
}

/** 본문까지 쓰는 무료 편 수 */
export function freeCount(reading: string, labels: string[]): number {
  return isGated(reading) ? labels.filter(l => FREE_LABELS[reading].includes(l)).length : labels.length;
}

/** 맛보기 호출의 max_tokens — 본문을 쓰는 편의 몫 + 제목들 */
export function previewMaxTokens(fullMaxTokens: number, total: number, free: number): number {
  if (total <= 0) return fullMaxTokens;
  return Math.min(fullMaxTokens, Math.round(fullMaxTokens * (free / total)) + 80 * (total - free) + 300);
}
