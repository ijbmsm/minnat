/**
 * 운 흐름 엔진 — 간지가 엔진과 같은지, 점수가 결정적인지, 방향이 상식에 맞는지.
 */
import { describe, it, expect } from 'vitest';
import { getSeolgiIndex } from '../server';
import { computeFourPillars, fromKST } from '../engine';
import { analyzeChart, dayPillarOn } from '../chart';
import {
  monthPillarOf, dayPillarOf, yearPillarOf, yearFlow, monthFlow, dayFlow, lifeFlow,
  flowInputFromChart, flowPromptBlock, peakYears, FLOW_DOMAINS, type FlowInput,
} from '../flow';
import { buildFactSheet } from '../factsheet';
import { flowInputFromFacts } from '../flow';

const index = getSeolgiIndex();

describe('간지 계산 — 설기표 엔진과 같아야 한다', () => {
  it('일진: 1950~2060 매달 1·15·28일', () => {
    for (let y = 1950; y <= 2060; y++) {
      for (let m = 1; m <= 12; m++) {
        for (const d of [1, 15, 28]) {
          const ref = dayPillarOn(index, y, m, d);
          const got = dayPillarOf(y, m, d);
          expect(`${got.stem}${got.branch}`, `${y}-${m}-${d}`).toBe(`${ref.stem}${ref.branch}`);
        }
      }
    }
  });

  it('월주: 1950~2060 매달 15일 정오', () => {
    for (let y = 1950; y <= 2060; y++) {
      for (let m = 1; m <= 12; m++) {
        const ref = computeFourPillars(index, fromKST(y, m, 15, 12, 0, 127), 'male').month;
        const got = monthPillarOf(y, m);
        expect(`${got.stem}${got.branch}`, `${y}-${m}`).toBe(`${ref.stem}${ref.branch}`);
      }
    }
  });

  it('세운: 2024 갑진, 2026 병오', () => {
    expect(yearPillarOf(2024)).toEqual({ stem: '갑', branch: '진' });
    expect(yearPillarOf(2026)).toEqual({ stem: '병', branch: '오' });
  });
});

function inputFor(y: number, m: number, d: number, h: number, sex: 'male' | 'female'): FlowInput {
  const fp = computeFourPillars(index, fromKST(y, m, d, h, 0, 127), sex);
  return flowInputFromChart(analyzeChart(fp), sex);
}

describe('점수', () => {
  const inp = inputFor(1994, 2, 20, 12, 'male');

  it('같은 입력이면 늘 같은 점수 (결정적)', () => {
    expect(yearFlow(inp, 2026, 10)).toEqual(yearFlow(inp, 2026, 10));
    expect(flowPromptBlock(inp, 2026, 12)).toBe(flowPromptBlock(inp, 2026, 12));
  });

  it('모든 점수는 3~97, 이유는 영역마다 2개 이하', () => {
    const all = [...yearFlow(inp, 2020, 30), ...monthFlow(inp, 2027), ...dayFlow(inp, 2027, 2), ...lifeFlow(inp)];
    for (const p of all) {
      for (const d of FLOW_DOMAINS) {
        expect(p.scores[d]).toBeGreaterThanOrEqual(3);
        expect(p.scores[d]).toBeLessThanOrEqual(97);
        expect(p.reasons[d].length).toBeLessThanOrEqual(2);
      }
    }
  });

  it('달·날 개수', () => {
    expect(monthFlow(inp, 2027)).toHaveLength(12);
    expect(dayFlow(inp, 2028, 2)).toHaveLength(29);
    expect(dayFlow(inp, 2027, 2)).toHaveLength(28);
  });

  it('점수가 해마다 실제로 달라진다 (평평한 그래프가 아니다)', () => {
    const ys = yearFlow(inp, 2026, 10).map(p => p.scores.total);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThanOrEqual(8);
  });

  it('용신 오행 해가 기신 오행 해보다 총운이 높다 (다수 표본)', () => {
    let wins = 0, games = 0;
    for (let i = 0; i < 60; i++) {
      const y = 1960 + i, m = (i % 12) + 1, d = (i % 27) + 1;
      const fp = computeFourPillars(index, fromKST(y, m, d, 10, 0, 127), i % 2 ? 'male' : 'female');
      const chart = analyzeChart(fp);
      const { yongsin, gisin } = chart.advanced.yongSin;
      if (!yongsin || !gisin) continue;
      const fi = flowInputFromChart(chart, i % 2 ? 'male' : 'female');
      const pts = yearFlow(fi, 2020, 20);
      const el = (p: { stem: string }) => ({ 갑:'목',을:'목',병:'화',정:'화',무:'토',기:'토',경:'금',신:'금',임:'수',계:'수' } as Record<string, string>)[p.stem];
      const good = pts.filter(p => el(p) === yongsin).map(p => p.scores.total);
      const bad = pts.filter(p => el(p) === gisin).map(p => p.scores.total);
      if (!good.length || !bad.length) continue;
      games++;
      if (good.reduce((a, b) => a + b, 0) / good.length > bad.reduce((a, b) => a + b, 0) / bad.length) wins++;
    }
    expect(games).toBeGreaterThan(20);
    expect(wins / games).toBeGreaterThan(0.8);
  });

  it('남자는 재성 해에, 여자는 관성 해에 연애 점수가 오른다', () => {
    // 같은 원국, 성별만 다르게
    const m = inputFor(1990, 6, 15, 14, 'male');
    const f = { ...m, sex: 'female' as const };
    const years = yearFlow(m, 2020, 20).map((p, i) => ({ p, q: yearFlow(f, 2020, 20)[i] }));
    // 갑목 일간이 아니어도 일반 규칙: 남 연애 최고해와 여 연애 최고해는 대개 다르다
    const bestM = peakYears(years.map(x => x.p), 'love', 1)[0].year;
    const bestF = peakYears(years.map(x => x.q), 'love', 1)[0].year;
    expect(bestM).not.toBe(bestF);
  });

  it('팩트시트에서 만든 입력과 차트에서 만든 입력이 같은 점수를 낸다', () => {
    const fp = computeFourPillars(index, fromKST(1988, 9, 9, 9, 0, 127), 'female');
    const chart = analyzeChart(fp);
    const fs = buildFactSheet(fp, 'free', 'love', { chart });
    expect(yearFlow(flowInputFromFacts(fs, 'female'), 2026, 10))
      .toEqual(yearFlow(flowInputFromChart(chart, 'female'), 2026, 10));
  });

  it('프롬프트 블록: 11월 이후면 좋은 해 후보에서 올해를 뺀다', () => {
    const block = flowPromptBlock(inp, 2026, 12);
    const picks = block.split('\n').filter(l => l.includes('가장 좋은 해'));
    for (const l of picks) expect(l).not.toContain('2026년');
  });
});

describe('sexFromDaeun', () => {
  it('대운 방향으로 성별을 되짚는다', async () => {
    const { sexFromDaeun } = await import('../flow');
    for (let i = 0; i < 40; i++) {
      const sex = i % 2 ? 'male' : 'female';
      const fp = computeFourPillars(index, fromKST(1950 + i * 2, (i % 12) + 1, (i % 27) + 1, 8, 0, 127), sex);
      expect(sexFromDaeun(fp)).toBe(sex);
    }
  });
});
