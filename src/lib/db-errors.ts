/**
 * DB 를 못 읽은 것과 "그런 행이 없다"를 가른다.
 *
 * 예전엔 Supabase 오류가 나면 무엇이든 null → notFound() 로 404 를 냈다. DB 가 막힌 동안
 * (12-20 연결 풀 고갈 3시간, 12-23 무료 전송량 초과) 구글봇·네이버봇이 멀쩡한 기사·사안 페이지에서
 * 404 를 받았고, 검색엔진은 404 를 "페이지가 없어졌다"로 보고 색인에서 뺀다.
 * 진짜 없는 행만 404 로 두고, 나머지는 던져서 500 으로 보낸다 — 5xx 는 "잠깐 문제"로 보고
 * 색인을 지키며 나중에 다시 온다. ISR 재검증 중에 던지면 Next 는 마지막 정상 페이지를 계속 준다.
 */

export interface DbError {
  code?: string;
  message?: string;
}

/** .single() 에 맞는 행이 없음(PGRST116), 주소의 id 가 uuid 모양이 아님(22P02) — 진짜 "없는 페이지" */
export function isMissingRow(error: DbError | null | undefined): boolean {
  if (!error) return false;
  return error.code === "PGRST116" || error.code === "22P02";
}

export class DbUnavailableError extends Error {
  constructor(where: string, error: DbError) {
    super(`[db] ${where}: ${error.code ?? "?"} ${error.message ?? ""}`.trim());
    this.name = "DbUnavailableError";
  }
}

/** 없는 행이면 false 를 돌려주고(→ 호출한 쪽이 null/404), 그 밖의 오류면 던진다(→ 500) */
export function throwIfDbDown(error: DbError | null | undefined, where: string): boolean {
  if (!error) return true;
  if (isMissingRow(error)) return false;
  throw new DbUnavailableError(where, error);
}
