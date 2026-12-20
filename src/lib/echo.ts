/**
 * 글이 다른 글을 되풀이하는지 — 글자 두 개씩 묶어(바이그램) 겹치는 비율로 잰다.
 * 쉽게 보기 첫 줄이 제목을 그대로 풀어 말하기만 하면 같은 말이 두 번 나와 자동 생성 티가 난다
 * (2026-12-20 UX 목록 수정 2). 최근 300건: 첫 줄의 제목 겹침 중앙값 0.33, 위쪽 0.6~0.67 은 거의 같은 문장.
 */
function bigrams(s: string): Set<string> {
  const out = new Set<string>();
  for (const w of s.match(/[가-힣A-Za-z0-9]+/g) ?? []) {
    for (let i = 0; i < w.length - 1; i += 1) out.add(w.slice(i, i + 2));
  }
  return out;
}

/** text 의 바이그램 중 ref 에도 있는 비율 (0~1). text 가 비면 0 */
export function echoCoverage(text: string | null | undefined, ref: string | null | undefined): number {
  const a = bigrams(text ?? "");
  if (a.size === 0) return 0;
  const b = bigrams(ref ?? "");
  let hit = 0;
  for (const g of a) if (b.has(g)) hit += 1;
  return hit / a.size;
}

/** 첫 줄이 제목을 되풀이하는 정도 — 이 이상이면 새 내용이 거의 없다 */
export const ECHO_TITLE = 0.6;
/** '왜 중요한가'가 제목·첫 줄을 되풀이하는 정도 — 이 이상이면 새 사실이 없다 */
export const ECHO_WHY = 0.5;

export function echoesTitle(line: string | null | undefined, title: string | null | undefined): boolean {
  return !!title && echoCoverage(line, title) >= ECHO_TITLE;
}

export function whyAddsNothing(why: string | null | undefined, ...before: (string | null | undefined)[]): boolean {
  return echoCoverage(why, before.filter(Boolean).join(" ")) >= ECHO_WHY;
}
