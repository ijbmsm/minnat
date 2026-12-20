import { describe, expect, it } from 'vitest';
import { bestMonth } from '../best-month';
import { monthFlow, flowInputFromChart, FLOW_DOMAINS, type FlowPoint } from '../flow';
import { getSeolgiIndex } from '../server';
import { computeFourPillars, fromKST } from '../engine';
import { analyzeChart } from '../chart';

const fake = (scores: number[]): FlowPoint[] =>
  scores.map((s, i) => ({ key: `M2027-${i + 1}`, year: 2027, month: i + 1, scores: { total: s, love: s, money: s, work: s } }) as unknown as FlowPoint);

describe('bestMonth', () => {
  it('가장 높은 달을 고르고, 같은 점수면 앞 달', () => {
    const r = bestMonth(fake([50, 70, 70, 60, 40, 40, 40, 40, 40, 40, 40, 40]), 'total')!;
    expect(r.best.month).toBe(2);
    expect(r.bestAhead).toBeNull();
  });

  it('올해 가장 좋은 달이 지났으면 남은 달 중 가장 좋은 달도 준다', () => {
    const r = bestMonth(fake([90, 50, 50, 50, 50, 50, 50, 50, 50, 50, 65, 60]), 'total', 6)!;
    expect(r.best.month).toBe(1);
    expect(r.bestAhead?.month).toBe(11);
  });

  it('이번 달이 가장 좋은 달이면 남은 달 표시는 없다', () => {
    const r = bestMonth(fake([50, 50, 50, 50, 50, 80, 50, 50, 50, 50, 50, 50]), 'total', 6)!;
    expect(r.best.month).toBe(6);
    expect(r.bestAhead).toBeNull();
  });

  it('열두 달 막대와 같은 점수를 쓴다(실제 엔진 값)', () => {
    const fp = computeFourPillars(getSeolgiIndex(), fromKST(1994, 2, 20, 12, 0, 127), 'male');
    const months = monthFlow(flowInputFromChart(analyzeChart(fp), 'male'), 2027);
    for (const d of FLOW_DOMAINS) {
      const r = bestMonth(months, d)!;
      expect(r.best.scores[d]).toBe(Math.max(...months.map((p) => p.scores[d])));
    }
  });
});
