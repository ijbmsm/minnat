/**
 * 인생 주가 — 결정적이고, 판정 다섯 가지가 고르게 나오고, 숫자가 앞뒤가 맞는지.
 */
import { describe, it, expect } from 'vitest';
import { getSeolgiIndex } from '../server';
import { computeFourPillars, fromKST } from '../engine';
import { analyzeChart } from '../chart';
import { flowInputFromChart } from '../flow';
import { lifeStock, STOCK_VERDICT, type StockVerdict } from '../stock';

const index = getSeolgiIndex();

function stockOf(y: number, m: number, d: number, sex: 'male' | 'female', thisYear = 2026) {
  const fp = computeFourPillars(index, fromKST(y, m, d, null), sex);
  return lifeStock(flowInputFromChart(analyzeChart(fp), sex), y, thisYear);
}

describe('인생 주가', () => {
  it('같은 생일이면 같은 차트', () => {
    const a = stockOf(1993, 5, 21, 'male');
    const b = stockOf(1993, 5, 21, 'male');
    expect(a).toEqual(b);
    expect(a.points).toHaveLength(80);
    expect(a.now.year).toBe(2026);
    expect(a.now.age).toBe(33);
  });

  it('숫자가 앞뒤가 맞는다', () => {
    const s = stockOf(1994, 11, 3, 'female');
    const prev = s.points.find(p => p.year === 2025)!;
    expect(s.change).toBe(s.now.score - prev.score);
    expect(s.high.score).toBeGreaterThanOrEqual(s.now.score);
    expect(s.low.score).toBeLessThanOrEqual(s.now.score);
    expect(s.nextPeak.year).toBeGreaterThan(2026);
    expect(s.nextPeak.year).toBeLessThanOrEqual(2036);
    for (const p of s.points) { expect(p.score).toBeGreaterThanOrEqual(3); expect(p.score).toBeLessThanOrEqual(97); }
  });

  it('판정 다섯 가지가 다 나오고 한쪽으로 쏠리지 않는다', () => {
    const count: Record<StockVerdict, number> = { bottom: 0, top: 0, rising: 0, falling: 0, flat: 0 };
    let n = 0;
    for (let y = 1970; y <= 2005; y += 1) {
      for (const [m, d] of [[1, 9], [4, 17], [7, 3], [10, 25]] as const) {
        count[stockOf(y, m, d, (y + m) % 2 ? 'male' : 'female').verdict]++;
        n++;
      }
    }
    for (const k of Object.keys(STOCK_VERDICT) as StockVerdict[]) {
      expect(count[k], k).toBeGreaterThan(0);
      expect(count[k] / n, k).toBeLessThan(0.5);
    }
  });
});
