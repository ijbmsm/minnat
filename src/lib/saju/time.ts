/**
 * 사주 서비스의 "지금" — 한 곳에서만 정한다. 순수 함수, 클라이언트·서버 공용.
 *
 * 서버(Vercel)는 UTC 로 돌고 사용자는 KST 다. 예전에는 파일마다 `new Date().getFullYear()`(서버 = UTC)
 * 와 `Date.now() + 9h`(KST) 를 섞어 써서, 1월 1일 00:00~09:00 KST 사이에는 세운(KST 새해)과
 * 캐시 키·현재 대운(UTC 지난해)이 서로 다른 해를 가리켰다. 이제 전부 여기서 KST 로 계산한다.
 */

export const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

export interface KstDate { year: number; month: number; day: number }

/** now(기본: 현재 시각)를 KST 달력 날짜로 */
export function kstDate(now: Date = new Date()): KstDate {
  const k = new Date(now.getTime() + KST_OFFSET_MS);
  return { year: k.getUTCFullYear(), month: k.getUTCMonth() + 1, day: k.getUTCDate() };
}

/** KST 기준 올해 */
export function kstYear(now: Date = new Date()): number {
  return kstDate(now).year;
}

/** KST 기준 오늘 'YYYYMMDD' — today 풀이 캐시 키 */
export function kstDateKey(now: Date = new Date()): string {
  const { year, month, day } = kstDate(now);
  return `${year}${String(month).padStart(2, '0')}${String(day).padStart(2, '0')}`;
}
