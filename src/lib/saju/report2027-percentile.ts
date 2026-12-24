/**
 * 2027 전체 점수 → 같은 엔진으로 계산한 생일 1만 개 중 그 점수 이상인 비율(%).
 * scripts/report2027-percentile.ts 로 만든 표 (2026-12-24 다시 만듦 — 총운 식이 세 분야 평균으로 바뀌었다. 엔진 flow.ts 기준). 엔진 점수 계산이 바뀌면 다시 돌린다.
 * 시간 모름으로 계산해도 분포 차이가 0.6%p 안이라 표 하나로 쓴다.
 * 사람 수 통계가 아니라 이 엔진의 점수 분포라서, 화면에도 "같은 계산 1만 건 중" 이라고 적는다.
 */
export const PERCENTILE_SAMPLE = 10000;
const LO = 19;
const AT_LEAST: readonly number[] = [100, 100, 99.9, 99.9, 99.8, 99.7, 99.5, 99.5, 99.1, 98.9, 98.4, 97.9, 97.3, 96.6, 95.9, 94.7, 93.7, 92.6, 91.2, 89.5, 87.9, 86, 84, 82.1, 79.9, 77.4, 75.1, 72.6, 69.8, 67.1, 63.9, 61, 57.5, 54.7, 51.1, 48.2, 44.5, 41.5, 38.3, 35.3, 32.3, 29.1, 26.3, 23.5, 21, 18.3, 15.7, 13.5, 11.6, 9.8, 8.4, 6.9, 5.5, 4.5, 3.6, 2.9, 2.1, 1.6, 1.2, 0.9, 0.7, 0.5, 0.3, 0.2, 0.2, 0.2, 0.1, 0.1, 0, 0, 0, 0, 0];

/** 이 점수 이상이 몇 %인지 (0.1 단위). 표 밖이면 끝값. */
export function shareAtLeast(score: number): number {
  const i = Math.round(score) - LO;
  if (i <= 0) return 100;
  if (i >= AT_LEAST.length) return 0;
  return AT_LEAST[i];
}

/** "상위 24%" 처럼 보여 줄 숫자. 가운데(50%)보다 아래면 null — 낮은 해에 순위를 붙이면 겁주는 말이 된다. */
export function topPercentOf(score: number): number | null {
  const s = shareAtLeast(score);
  if (s > 50) return null;
  return Math.max(1, Math.round(s));
}
