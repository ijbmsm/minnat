/**
 * 구글에만 색인을 빼는 이슈 페이지 기준.
 *
 * 왜: 이슈 5천여 건 중 4분의 3이 '논란 발언'·'보도 모음'처럼 기사 한 건을 두세 문장으로 요약한 페이지다.
 * 구글은 사이트 전체 품질로 평가해서, 이런 얇은 페이지가 많으면 사건 추적·정치인 같은 좋은 페이지까지
 * 덜 노출한다 (2026-12-14: 네이버는 잘 잡히는데 구글이 약하다는 사용자 관찰).
 * 네이버는 지금 잘 되고 있으니 그대로 두고, googlebot 에게만 noindex(링크는 따라감)를 준다.
 *
 * 뺄 것: 얇은 분류 + 30일 지남 + 어느 사건 추적에도 안 묶임. 새 기사는 뉴스 검색에 필요하니 30일은 둔다.
 * 공식 처분(사법·윤리위·감사원 등)과 법안·정책 기록, 사건 추적에 묶인 기사는 그대로 색인한다.
 */
export const GOOGLE_THIN_CATEGORIES: ReadonlySet<string> = new Set([
  "controversial_statement",
  "media_coverage",
  "politician_sns",
]);

export const GOOGLE_FRESH_MS = 30 * 24 * 60 * 60 * 1000;

export function isGoogleThin(
  issue: { category: string | null; created_at: string },
  inStory: boolean,
  now: number = Date.now(),
): boolean {
  if (inStory) return false;
  if (!issue.category || !GOOGLE_THIN_CATEGORIES.has(issue.category)) return false;
  return now - new Date(issue.created_at).getTime() > GOOGLE_FRESH_MS;
}
