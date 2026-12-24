/**
 * "지금 상황" — 솔로·썸·연애 중·결혼했어요 (2026-12-24 사용자 결정).
 *
 * 2026-12-24 밤 (3차 비평, 플랜 P3): "결혼했어요" 를 넣었다 — 44세 역할 "아내가 보낸 링크인데 부부 생각을 안 했다".
 * 상황은 연애운만의 것이 아니라 사람의 것이다: 연애운과 새해 운세가 같은 값을 받고, 재료의 말이 그 값에 맞춰 바뀐다
 * (flow.ts 의 연애 이유 문장 — 기혼에게 "끌리는 사람이 나타나요" 가 나가지 않게). 이 기기에 생일과 같이 기억한다 (remember.ts).
 *
 * 연애 고민으로 온 사람에게 지금 상황을 묻지 않으면 풀이가 "언젠가 만날 인연" 얘기로만 흘러 지금 고민에 답이 없다
 * (사용자 비평 1·2차, 28세 역할). 고르지 않아도 된다 — 그때는 예전처럼 쓴다.
 * 상황은 "어느 질문에 먼저 답할지" 만 정한다. 솔로에게 사귈 때의 모습을 말하거나, 연애 중인 사람에게 정리하는 쪽을 말하는 것을 막지 않는다 (2026-12-24 사용자).
 * 저장할 칸을 따로 만들지 않았다. 풀이 키(cache_key) 끝에 :s{값} 으로 붙고, 저장된 풀이를 다시 열 때 거기서 읽는다.
 */
export const LOVE_STATUSES = ['single', 'some', 'dating', 'married'] as const;
export type LoveStatus = (typeof LOVE_STATUSES)[number];

export const LOVE_STATUS_LABEL: Record<LoveStatus, string> = { single: '솔로', some: '썸 타는 중', dating: '연애 중', married: '결혼했어요' };

export function isLoveStatus(v: unknown): v is LoveStatus {
  return typeof v === 'string' && (LOVE_STATUSES as readonly string[]).includes(v);
}

/** 풀이 키에 붙는 꼬리 */
export function loveStatusKey(status?: LoveStatus | null): string {
  return status ? `:s${status}` : '';
}

/** 저장된 풀이 키에서 상황을 되읽는다 */
export function loveStatusFromKey(cacheKey?: string | null): LoveStatus | undefined {
  const m = /:s(single|some|dating|married)$/.exec(cacheKey ?? '');
  return m ? (m[1] as LoveStatus) : undefined;
}

/** 이미 짝이 있는 상황 — 재료의 "새 인연" 문장을 지금 사람과의 얘기로 바꾼다 */
export function isPartnered(status?: LoveStatus | null): status is 'dating' | 'married' {
  return status === 'dating' || status === 'married';
}

/**
 * 연애운 편 이름 — 기혼이면 두 편만 화면 이름을 바꾼다 (2026-12-24 사용자 결정: 편 구성은 그대로, 이름 둘과 재료의 말만).
 * 저장·잠금·두 단계 쓰기는 원래 이름(인연·피할 유형)으로 돈다. 화면에 그릴 때만 이 함수를 거친다.
 */
const MARRIED_LABEL: Record<string, string> = { 인연: '배우자', '피할 유형': '부딪히는 지점' };
export function loveLabel(label: string, status?: LoveStatus | null): string {
  return status === 'married' ? (MARRIED_LABEL[label] ?? label) : label;
}
