/**
 * 로그인 링크 — 로그인 후 원래 보던 자리로 돌아오게 한다.
 *
 * 예전에는 nav·댓글·팔로우·사주 기록의 로그인 버튼이 전부 next 없이 /auth/login 으로
 * 보내서, 로그인하고 나면 첫 화면(/)에 떨어졌다. 댓글을 쓰려고 로그인한 사람이
 * 그 기사를 다시 찾아가야 했다 — 참여 직전 이탈의 가장 큰 구멍.
 */
export function loginHref(next?: string | null): string {
  const safe = safeNext(next);
  return safe && safe !== "/" ? `/auth/login?next=${encodeURIComponent(safe)}` : "/auth/login";
}

/** 같은 사이트 경로만 허용한다 (//evil.com, https:// 같은 외부 주소는 버린다). */
export function safeNext(next?: string | null): string | null {
  if (!next || typeof next !== "string") return null;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  if (next.startsWith("/auth/")) return null;
  return next;
}

/** 브라우저에서 지금 보고 있는 경로 (검색어·해시 포함). 서버에서는 null. */
export function currentPath(): string | null {
  if (typeof window === "undefined") return null;
  const { pathname, search, hash } = window.location;
  return `${pathname}${search}${hash}`;
}
