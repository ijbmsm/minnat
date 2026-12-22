/**
 * 2027 전체 점수 → 같은 엔진으로 계산한 생일 1만 개 중 그 점수 이상인 비율(%).
 * scripts/report2027-percentile.ts 로 만든 표 (2026-12-22, 엔진 flow.ts 기준). 엔진 점수 계산이 바뀌면 다시 돌린다.
 * 시간 모름으로 계산해도 분포 차이가 0.6%p 안이라 표 하나로 쓴다.
 * 사람 수 통계가 아니라 이 엔진의 점수 분포라서, 화면에도 "같은 계산 1만 건 중" 이라고 적는다.
 */
export const PERCENTILE_SAMPLE = 10000;
const LO = 23;
const AT_LEAST: readonly number[] = [100, 100, 99.9, 99.9, 99.6, 99.4, 99.1, 98.7, 97.9, 97.3, 96.3, 95.2, 94, 92.7, 91.3, 89.5, 87.4, 85, 82.2, 79.7, 76.6, 73.7, 70.4, 67.3, 64.1, 61.2, 58, 54.7, 51.3, 47.6, 44.1, 40.7, 37.1, 33.4, 30, 26.5, 23.5, 20.1, 17.1, 14.5, 12, 9.9, 7.9, 6.5, 5.3, 4.2, 3.3, 2.3, 1.6, 1.1, 0.8, 0.4, 0.3, 0.2, 0.1, 0, 0, 0, 0];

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
