import { describe, expect, it } from 'vitest';
import { calcSajuServer } from '../server';
import { analyzeChart } from '../chart';
import { roastLines, roastGroupOf, ROAST_ALL_LINES } from '../roast';

function chart(y: number, m: number, d: number, sex: 'male' | 'female') {
  const fp = calcSajuServer(y, m, d, null, sex);
  return { fp, c: analyzeChart(fp) };
}

describe('팩폭 3줄', () => {
  it('같은 사주면 같은 3줄, 3줄 모두 다르다', () => {
    const { fp, c } = chart(1993, 5, 21, 'male');
    const a = roastLines(fp.day.stem, c.advanced.strengths.ratios, c.advanced.bodyStrength);
    expect(a).toEqual(roastLines(fp.day.stem, c.advanced.strengths.ratios, c.advanced.bodyStrength));
    expect(new Set(a).size).toBe(3);
  });

  it('다섯 묶음이 고르게 나온다 (각 12% 이상)', () => {
    const cnt: Record<string, number> = {};
    let n = 0;
    for (let t = Date.UTC(1970, 0, 1); t < Date.UTC(2004, 0, 1); t += 11 * 86400000) {
      const d = new Date(t);
      const { fp, c } = chart(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), n % 2 ? 'male' : 'female');
      const g = roastGroupOf(fp.day.stem, c.advanced.strengths.ratios);
      cnt[g] = (cnt[g] ?? 0) + 1;
      n++;
    }
    for (const g of ['비겁', '식상', '재성', '관성', '인성']) expect((cnt[g] ?? 0) / n).toBeGreaterThan(0.12);
  });

  it('무서운 말은 안 쓴다', () => {
    expect(ROAST_ALL_LINES.join(' ')).not.toMatch(/파탄|이별|불행|죽|망하|병원|질병|사고|파산/);
  });
});
