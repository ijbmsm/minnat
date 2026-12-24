/**
 * 연애운의 "지금 상황" — 솔로·썸·연애 중 (2026-12-24 사용자 결정).
 *
 * 연애 고민으로 온 사람에게 지금 상황을 묻지 않으면 풀이가 "언젠가 만날 인연" 얘기로만 흘러 지금 고민에 답이 없다
 * (사용자 비평 1·2차, 28세 역할). 고르지 않아도 된다 — 그때는 예전처럼 쓴다.
 * 상황은 "어느 질문에 먼저 답할지" 만 정한다. 솔로에게 사귈 때의 모습을 말하거나, 연애 중인 사람에게 정리하는 쪽을 말하는 것을 막지 않는다 (2026-12-24 사용자).
 * 저장할 칸을 따로 만들지 않았다. 풀이 키(cache_key) 끝에 :s{값} 으로 붙고, 저장된 풀이를 다시 열 때 거기서 읽는다.
 */
export const LOVE_STATUSES = ['single', 'some', 'dating'] as const;
export type LoveStatus = (typeof LOVE_STATUSES)[number];

export const LOVE_STATUS_LABEL: Record<LoveStatus, string> = { single: '솔로', some: '썸 타는 중', dating: '연애 중' };

export function isLoveStatus(v: unknown): v is LoveStatus {
  return typeof v === 'string' && (LOVE_STATUSES as readonly string[]).includes(v);
}

/** 풀이 키에 붙는 꼬리 */
export function loveStatusKey(status?: LoveStatus | null): string {
  return status ? `:s${status}` : '';
}

/** 저장된 풀이 키에서 상황을 되읽는다 */
export function loveStatusFromKey(cacheKey?: string | null): LoveStatus | undefined {
  const m = /:s(single|some|dating)$/.exec(cacheKey ?? '');
  return m ? (m[1] as LoveStatus) : undefined;
}
