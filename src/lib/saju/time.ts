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

/**
 * 시진 범위("21~23")를 시계 시각으로 — "오후 9시 30분~오후 11시 30분".
 * 한국 표준시는 동경 135도 기준이라 서울에서는 시진이 시계보다 30분쯤 늦게 바뀐다 (입력 화면의 시진 표 saju-sijin.tsx 와 같은 값).
 * 예전엔 오늘 카드가 "오후 9시~11시", 시진 표가 "21:30~23:30" 으로 같은 해시를 다르게 적었다 (2026-12-24 사용자 비평).
 */
export function sijinClock(range: string): string {
  const f = (h: number) => {
    const hh = ((h % 24) + 24) % 24;
    const ampm = hh < 12 ? '오전' : '오후';
    return `${ampm} ${hh % 12 === 0 ? 12 : hh % 12}시 30분`;
  };
  const [a, b] = range.split('~').map(Number);
  return `${f(a)}~${f(b)}`;
}
