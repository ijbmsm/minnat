import { describe, it, expect } from 'vitest';
import { flowInputFromChart } from '../flow';
import { getSeolgiIndex } from '../server';
import { computeFourPillars, fromKST } from '../engine';
import { analyzeChart } from '../chart';
import { parseWrappedCode, wrappedCode, wrappedLines, wrappedOf, WRAPPED_KEYWORD, WRAPPED_TONE_WORD } from '../wrapped';
import { SIPSHIN } from '../constants';

function wrappedFor(y: number, m: number, d: number, sex: 'male' | 'female') {
  const fp = computeFourPillars(getSeolgiIndex(), fromKST(y, m, d, 12, 0, 127), sex);
  return wrappedOf(flowInputFromChart(analyzeChart(fp), sex), fp.day.branch);
}

describe('2027 Wrapped', () => {
  it('같은 사주면 같은 카드, 코드로 되돌아온다', () => {
    const a = wrappedFor(1993, 5, 21, 'male');
    const b = wrappedFor(1993, 5, 21, 'male');
    expect(wrappedCode(a)).toBe(wrappedCode(b));
    expect(parseWrappedCode(wrappedCode(a))).toEqual(a);
  });

  it('좋은 달 둘은 서로 다르고 조심할 달과 겹치지 않는다', () => {
    for (const [y, m, d] of [[1993, 5, 21], [1994, 11, 3], [1992, 2, 17], [1988, 8, 8], [2001, 12, 30]] as const) {
      const w = wrappedFor(y, m, d, 'female');
      expect(w.best[0]).toBeLessThan(w.best[1]);
      expect(w.best).not.toContain(w.worst);
      expect(w.score).toBeGreaterThanOrEqual(0);
      expect(w.score).toBeLessThanOrEqual(99);
    }
  });

  it('2027 정미년: 정 일간에게 정화는 비견', () => {
    const w = wrappedFor(1994, 2, 20, 'male');
    expect(w.stem).toBe('정');
    expect(w.sipshin).toBe('비견');
    expect(wrappedLines(w).keyword).toBe('마이웨이');
  });

  it('이상한 코드는 거른다', () => {
    expect(parseWrappedCode(null)).toBeNull();
    expect(parseWrappedCode('61_0_0_50_1-2_3_0-1_0-1_0-1')).toBeNull();
    expect(parseWrappedCode('1_0_0_50_2-2_3_0-1_0-1_0-1')).toBeNull();
    expect(parseWrappedCode('1_0_0_50_1-13_3_0-1_0-1_0-1')).toBeNull();
    expect(parseWrappedCode('1_0_0_50_1-2_3_0-1_0-1_0-1<script>')).toBeNull();
    expect(parseWrappedCode('1_0_0_50_1-2_3_0-1_0-1_0-1')?.stem).toBe('갑');
  });

  it('모든 십신·톤에 문구가 있고 겁주는 말이 없다', () => {
    for (const s of SIPSHIN) expect(WRAPPED_KEYWORD[s]).toBeTruthy();
    const all = [...Object.values(WRAPPED_KEYWORD), ...Object.values(WRAPPED_TONE_WORD)].join(' ');
    expect(all).not.toMatch(/불행|반드시|망|흉/);
  });
});
