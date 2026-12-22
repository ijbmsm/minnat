/**
 * 공개 공유용 원국 — 출생 날짜·시각을 되짚을 수 있는 값을 지운다 (2026-12-22).
 *
 * 저장된 chart 스냅샷의 trace 에는 출생 순간(birthUTC)·보정된 양력 날짜·절입 시각이 그대로 있어서
 * 예전에는 /api/saju/public/[id] 응답만 보면 생년월일시가 다 나왔다. 화면이 trace 에서 쓰는 것은
 * "절입 후 며칠째" 하나(사령 판단)라, 그 값은 사령이 바뀌지 않는 칸의 끝으로 뭉개서 남긴다.
 * 대운 시작 "개월"도 절입까지 거리를 거의 날짜 단위로 알려 주므로 0 으로 둔다 (세는 그대로).
 */
import type { FourPillars } from '@/lib/saju/engine';
import { JIJANGGAN } from '@/lib/saju/advanced';
import { daysFromJieOf } from '@/lib/saju/chart';

/** 공개 화면의 가짜 기준 시각 — 실제 절입과 아무 관계 없다 */
const EPOCH = Date.UTC(2000, 0, 1);

/** 사령 칸(여기·중기·정기) 안에서 같은 결과를 주는 대표 일수 — 그 칸의 마지막 날 */
export function salyeongBucketDay(branch: FourPillars['month']['branch'], days: number): number {
  let cumulative = 0;
  for (const h of JIJANGGAN[branch]) {
    cumulative += h.days;
    if (days <= cumulative) return cumulative;
  }
  return cumulative;
}

export function publicChart(fp: FourPillars): FourPillars {
  const q = salyeongBucketDay(fp.month.branch, daysFromJieOf(fp));
  const jie = new Date(EPOCH).toISOString();
  // 완성된 일수(floor)가 q 가 되게 반나절을 더한다
  const birth = new Date(EPOCH + q * 86_400_000 + 12 * 3_600_000).toISOString();
  return {
    ...fp,
    daeun: fp.daeun.map((d) => ({ ...d, startMonths: 0 })),
    trace: {
      ...fp.trace,
      birthUTC: birth,
      jieUTC: jie,
      ipchunUTC: jie,
      effectiveSolarDate: { year: fp.trace.birthYear ?? fp.trace.sajuYear, month: 0, day: 0 },
    },
  };
}
