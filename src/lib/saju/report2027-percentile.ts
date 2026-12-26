/**
 * 2027 전체 점수 → 같은 엔진으로 계산한 생일 1만 개 중 그 점수 이상인 비율(%).
 * scripts/report2027-percentile.ts 로 만든 표 (2026-12-27 다시 만듦 — 지지 십신을 본기 기준으로 고쳤다. 그 전 2026-12-24: 총운 식이 세 분야 평균으로. 엔진 flow.ts 기준). 엔진 점수 계산이 바뀌면 다시 돌린다.
 * 시간 모름으로 계산해도 분포 차이가 0.6%p 안이라 표 하나로 쓴다.
 * 사람 수 통계가 아니라 이 엔진의 점수 분포라서, 화면에도 "같은 계산 1만 건 중" 이라고 적는다.
 */
export const PERCENTILE_SAMPLE = 10000;
const LO = 19;
const AT_LEAST: readonly number[] = [100, 100, 99.9, 99.9, 99.8, 99.7, 99.5, 99.4, 99.1, 98.8, 98.3, 97.8, 97.2, 96.6, 95.8, 94.7, 93.7, 92.5, 91, 89.6, 87.9, 86, 84, 82, 79.9, 77.4, 75, 72.5, 69.8, 67, 64, 61, 57.8, 54.5, 51.2, 48.3, 44.6, 41.3, 38.3, 35.2, 32.1, 29.1, 26.1, 23.6, 20.8, 18.3, 15.7, 13.5, 11.7, 9.8, 8.3, 6.9, 5.6, 4.5, 3.5, 3, 2.1, 1.6, 1.3, 0.9, 0.8, 0.5, 0.3, 0.2, 0.2, 0.2, 0.1, 0.1, 0, 0, 0, 0, 0];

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
