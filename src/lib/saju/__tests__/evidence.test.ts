import { describe, it, expect } from 'vitest';
import { calcSajuServer } from '../server';
import { buildFactSheet } from '../factsheet';
import { buildPrompt } from '../prompt';
import { NATAL_FEATURES } from '../features';
import { assignEvidence, evidencePool, EVIDENCE_MAX_USE, type Evidence } from '../evidence';
import { currentDaeun } from '../chart';

// 2026-12-24 사용자 비평 3차 (44세 역할): "근거가 물 없음·배움 많음·월급 글자 없음 셋으로 스물한 편을 돈다"
const BIRTHS: [number, number, number, number, 'male' | 'female'][] = [
  [1990, 6, 15, 14, 'female'], [1985, 11, 2, 7, 'male'], [2001, 1, 28, 22, 'female'], [1978, 8, 9, 3, 'male'],
];
const poolOf = (b: typeof BIRTHS[number], type: 'full' | 'love' | 'career'): Evidence[] => {
  const fs = buildFactSheet(calcSajuServer(b[0], b[1], b[2], b[3], b[4], 127, 0, 'midnight'), 'free', type, {});
  const cur = currentDaeun(fs.daeun, 2026);
  return evidencePool({ dayMaster: fs.dayMaster, pillars: fs.pillars, elements: fs.elements, tenGodCounts: fs.tenGodCounts, bodyStrength: fs.bodyStrength,
    advanced: fs.advanced, sinsal: fs.sinsal, sex: b[4], currentDaeun: cur ? { sipshinStem: cur.sipshinStem, startYear: cur.startYear } : null,
    yearAhead: { year: 2027, sipshinStem: fs.seyun[1].sipshinStem, sipshinBranch: fs.seyun[1].sipshinBranch } });
};

describe('근거 배정 (evidence.ts)', () => {
  it('후보는 넉넉하다 — 여덟 개 이상, 같은 사주면 같은 순서', () => {
    for (const b of BIRTHS) {
      const a = poolOf(b, 'full');
      expect(a.length, String(b)).toBeGreaterThanOrEqual(8);
      expect(a.map(e => e.id)).toEqual(poolOf(b, 'full').map(e => e.id));
      expect(new Set(a.map(e => e.id)).size).toBe(a.length);
    }
  });

  it('한 사실은 풀이 하나에 두 번까지만 근거가 된다', () => {
    for (const b of BIRTHS) for (const type of ['full', 'love', 'career'] as const) {
      const labels = NATAL_FEATURES[type].sections.map(s => s.label);
      const plan = assignEvidence(poolOf(b, type), labels);
      const count = new Map<string, number>();
      for (const es of Object.values(plan)) for (const e of es) count.set(e.id, (count.get(e.id) ?? 0) + 1);
      expect(Math.max(...count.values()), `${b} ${type}`).toBeLessThanOrEqual(EVIDENCE_MAX_USE);
    }
  });

  it('종합 열 편 가운데 일곱 편 이상이 서로 다른 첫 근거를 받는다', () => {
    for (const b of BIRTHS) {
      const plan = assignEvidence(poolOf(b, 'full'), NATAL_FEATURES.full.sections.map(s => s.label));
      const firsts = Object.values(plan).map(es => es[0].id);
      expect(new Set(firsts).size, String(b)).toBeGreaterThanOrEqual(7);
    }
  });

  it('시기를 다루는 편과 해볼 것 편에는 배정하지 않는다', () => {
    const plan = assignEvidence(poolOf(BIRTHS[0], 'love'), NATAL_FEATURES.love.sections.map(s => s.label));
    expect(plan['타이밍']).toBeUndefined();
    expect(plan['해볼 것']).toBeUndefined();
    expect(plan['민낯']?.length).toBeGreaterThan(0);
  });

  it('지시문에 [근거 배정] 이 들어가고, 오늘의 사주에는 없다', () => {
    const fp = calcSajuServer(1990, 6, 15, 14, 'female', 127, 0, 'midnight');
    for (const type of ['full', 'love', 'career'] as const) {
      expect(buildPrompt(buildFactSheet(fp, 'free', type, {}), { tier: 'free', type, sex: 'female' }).user, type).toContain('[근거 배정');
    }
    expect(buildPrompt(buildFactSheet(fp, 'free', 'today', {}), { tier: 'free', type: 'today', sex: 'female' }).user).not.toContain('[근거 배정');
  });
});
