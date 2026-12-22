/**
 * 중요한 날 미리 보기 — 흐름 엔진 점수를 그대로 쓰는지, 권하는 날·시간이 규칙을 지키는지.
 */
import { describe, it, expect } from 'vitest';
import { getSeolgiIndex } from '../server';
import { computeFourPillars, fromKST } from '../engine';
import { analyzeChart } from '../chart';
import { flowInputFromChart, dayFlow, hourFlow } from '../flow';
import {
  importantDay, dayByOccasion, occasionDomain, parseIso, toIso, pickRange, dayDiff, BETTER_MARGIN, OCCASIONS, type YMD,
} from '../important-day';

const index = getSeolgiIndex();
function inputFor(y: number, m: number, d: number, h: number, sex: 'male' | 'female') {
  const fp = computeFourPillars(index, fromKST(y, m, d, h, 0, 127), sex);
  return flowInputFromChart(analyzeChart(fp), sex);
}
const inp = inputFor(1994, 2, 20, 12, 'male');
const today: YMD = { year: 2026, month: 12, day: 18 };

describe('중요한 날', () => {
  it('그날 점수는 흐름 탭 달력과 같다', () => {
    const r = importantDay(inp, { year: 2027, month: 2, day: 14 }, 'date', today);
    expect(r.domain).toBe('love');
    expect(r.point).toEqual(dayFlow(inp, 2027, 2)[13]);
  });

  it('추천 시간은 낮(07~23시) 중 그 영역 최고점', () => {
    const when = { year: 2027, month: 3, day: 3 };
    const r = importantDay(inp, when, 'present', today);
    const day = hourFlow(inp, 2027, 3, 3).filter(h => !['자', '축', '인', '묘'].includes(h.branch));
    const max = Math.max(...day.map(h => h.scores.career));
    expect(r.bestHour?.score).toBe(max);
    expect(['자', '축', '인', '묘']).not.toContain(r.bestHour?.branch);
  });

  it('다른 날은 앞뒤 사흘 안에서, 8점 이상 높을 때만, 오늘 이전은 권하지 않는다', () => {
    let seen = 0;
    for (let d = 1; d <= 28; d++) {
      const when = { year: 2027, month: 1, day: d };
      for (const o of OCCASIONS) {
        const r = importantDay(inp, when, o.key, today);
        if (!r.better) continue;
        seen++;
        const gap = dayDiff(when, r.better);
        expect(Math.abs(gap)).toBeGreaterThanOrEqual(1);
        expect(Math.abs(gap)).toBeLessThanOrEqual(3);
        expect(r.better.scores[r.domain] - r.point.scores[r.domain]).toBeGreaterThanOrEqual(BETTER_MARGIN);
      }
    }
    expect(seen).toBeGreaterThan(0);
    // 오늘 고르면 어제 이전은 안 나온다
    for (const o of OCCASIONS) {
      const r = importantDay(inp, today, o.key, today);
      if (r.better) expect(dayDiff(today, r.better)).toBeGreaterThan(0);
    }
  });

  it('달·해 경계를 넘어도 계산한다', () => {
    const r = importantDay(inp, { year: 2027, month: 12, day: 31 }, 'any', today);
    expect(r.point.day).toBe(31);
    if (r.better) expect(Math.abs(dayDiff({ year: 2027, month: 12, day: 31 }, r.better))).toBeLessThanOrEqual(3);
  });

  it('날짜 문자열·범위', () => {
    expect(parseIso('2027-02-29')).toBeNull();
    expect(parseIso('2028-02-29')).toEqual({ year: 2028, month: 2, day: 29 });
    expect(parseIso('2027-2-1')).toBeNull();
    expect(toIso({ year: 2027, month: 3, day: 5 })).toBe('2027-03-05');
    expect(pickRange(today)).toEqual({ min: '2026-12-18', max: '2027-12-18' });
    expect(occasionDomain('money')).toBe('money');
  });
});

describe("dayByOccasion", () => {
  it("네 일에 같은 이유·시간은 한 번만, 일마다 다른 것만 각자 둔다", () => {
    const r = dayByOccasion(inp, { year: 2026, month: 12, day: 29 }, today);
    expect(r.items.map(x => x.occasion)).toEqual(OCCASIONS.map(o => o.key));
    const sharedTexts = new Set(r.shared.map(x => x.text));
    for (const it of r.items) {
      for (const own of it.own) expect(sharedTexts.has(own.text)).toBe(false);
      expect(it.tip.length).toBeGreaterThan(0);
      // 각 일의 점수는 그날 그 영역 점수 그대로
      expect(it.score).toBe(r.point.scores[it.domain]);
    }
    const top = Math.max(...r.items.map(x => x.score));
    expect(r.items.find(x => x.occasion === r.best)!.score).toBe(top);
    // 네 일이 같은 시간을 권하면 sharedHour 하나로 모은다
    const hours = r.items.map(x => x.bestHour?.hourRange ?? null);
    if (r.sharedHour) expect(hours.every(h => h === r.sharedHour)).toBe(true);
  });
});
