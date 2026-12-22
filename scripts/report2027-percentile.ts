/**
 * 2027 전체 점수 → "상위 몇 %" 표 만들기.
 *   npx tsx scripts/report2027-percentile.ts
 * 생일 1만 개(1950~2009년생, 날·시간·성별 고르게)를 같은 엔진으로 계산해서, 점수 s 이상이 몇 %인지 센다.
 * 시간을 아는 경우·모르는 경우를 따로 센다. 결과를 src/lib/saju/report2027-percentile.ts 에 붙여 넣는다.
 * 지어낸 통계가 아니라 이 엔진의 점수 분포다 (사람 수가 아니라 생일 조합 수).
 */
import { calcSajuServer } from '../src/lib/saju/server';
import { analyzeChart } from '../src/lib/saju/chart';
import { flowInputFromChart, yearFlow } from '../src/lib/saju/flow';

let seed = 2027;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const N = 10000;
const withH: number[] = [], noH: number[] = [];
for (let i = 0; i < N; i++) {
  const y = 1950 + Math.floor(rnd() * 60), m = 1 + Math.floor(rnd() * 12), d = 1 + Math.floor(rnd() * 28);
  const s = rnd() < 0.5 ? 'male' : 'female' as const;
  const h = Math.floor(rnd() * 24);
  const a = calcSajuServer(y, m, d, h, s, 127, 0, 'midnight');
  withH.push(yearFlow(flowInputFromChart(analyzeChart(a), s), 2027, 1)[0].scores.total);
  const b = calcSajuServer(y, m, d, null, s, 127, 0, 'midnight');
  noH.push(yearFlow(flowInputFromChart(analyzeChart(b), s), 2027, 1)[0].scores.total);
}
function table(xs: number[]): Record<number, number> {
  const t: Record<number, number> = {};
  const lo = Math.min(...xs), hi = Math.max(...xs);
  for (let s = lo; s <= hi; s++) t[s] = Math.round(xs.filter(x => x >= s).length / xs.length * 1000) / 10;
  return t;
}
console.log(JSON.stringify({ n: N, withHour: table(withH), noHour: table(noH) }));
