/**
 * 정치 브리핑 체험 — 신청 입력 정리. 서버·클라이언트가 같이 쓴다.
 *
 * 키워드는 PostgREST `or=(… ilike …)` 필터에 들어가므로, 쉼표·괄호·따옴표·% 같은 글자는 아예 받지 않는다.
 * 한글·영문·숫자·공백·가운뎃점만 남긴다.
 */

export const MAX_KEYWORDS = 10;
export const MIN_KEYWORDS = 1;

export const ROLES = ["대관", "홍보", "보좌진", "기자", "연구", "기타"] as const;
export type BriefRole = (typeof ROLES)[number];

/** 키워드 한 개: 앞뒤 공백 제거, 허용 글자만, 2~20자 */
export function cleanKeyword(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const k = raw.replace(/[^가-힣A-Za-z0-9 ·]/g, "").replace(/\s+/g, " ").trim();
  if (k.length < 2 || k.length > 20) return null;
  return k;
}

/** 키워드 목록: 쉼표·줄바꿈으로 나눈 문자열이나 배열을 받는다. 중복 제거, 최대 10개 */
export function cleanKeywords(raw: unknown): string[] {
  const parts: unknown[] = Array.isArray(raw)
    ? raw
    : typeof raw === "string"
      ? raw.split(/[,\n、]/)
      : [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const p of parts) {
    const k = cleanKeyword(p);
    if (!k) continue;
    const key = k.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(k);
    if (out.length >= MAX_KEYWORDS) break;
  }
  return out;
}

export function cleanEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const e = raw.trim().toLowerCase();
  if (e.length > 120) return null;
  // 단순 검사. 실제 확인은 확인 메일 클릭으로 한다.
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(e)) return null;
  return e;
}

export function cleanRole(raw: unknown): BriefRole | null {
  return typeof raw === "string" && (ROLES as readonly string[]).includes(raw) ? (raw as BriefRole) : null;
}

/** ?src= 값: 1:1 연락마다 다르게 붙여 어디서 왔는지 본다 */
export function cleanSource(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40);
  return s || null;
}

/** 신청 화면 개인정보 수집·이용 안내. 바꾸면 화면과 기록이 같이 바뀐다 */
export const PRIVACY_RETENTION_DAYS = 30;
export const PRIVACY_NOTICE = [
  ["수집 항목", "이메일 주소, 고른 키워드, 하는 일(선택)"],
  ["목적", "정치 브리핑 메일 발송, 체험 뒤 유료 전환 안내"],
  ["보관 기간", `그만 받기를 누르거나 확인 메일을 ${PRIVACY_RETENTION_DAYS}일 안에 누르지 않으면 ${PRIVACY_RETENTION_DAYS}일 뒤 지워요`],
] as const;
