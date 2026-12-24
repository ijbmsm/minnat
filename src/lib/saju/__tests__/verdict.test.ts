import { describe, it, expect } from 'vitest';
import { DAY_LINE, DAY_RELATION_REASON, DAY_TITLE, TONE_DENSITY, cautionOnes, energyOf, lowLabel, roundShares, toneFill, topLabel } from '../verdict';
import { toneOf, type FlowTone } from '../flow';

const TONES: FlowTone[] = ['대길', '길', '평', '주의'];

describe('판정 한 곳 (verdict.ts)', () => {
  it('등급마다 제목과 카드 한 줄이 같은 행동을 말한다', () => {
    for (const t of TONES) {
      // 제목의 "… 하루" 와 한 줄의 "… 날이에요" 는 앞부분이 같다
      const head = DAY_TITLE[t].replace(/ 하루$/, '');
      expect(DAY_LINE[t]).toContain(head.replace(/^오늘은 /, ''));
    }
  });

  it('관계 문구는 판정을 내지 않는다 — "평소대로"·"하던 대로" 같은 결론이 없다', () => {
    for (const r of Object.values(DAY_RELATION_REASON)) {
      expect(r.line).not.toMatch(/평소대로|하던 대로|지내기 좋은/);
    }
    expect(DAY_RELATION_REASON.neutral.tag).toBeNull();
  });

  it('에너지는 등급과 같은 경계에서 나온다', () => {
    for (const s of [0, 29, 30, 41, 42, 61, 62, 77, 78, 100]) {
      const e = energyOf(s, toneOf(s));
      expect(e).toBe(s >= 78 ? 5 : s >= 62 ? 4 : s >= 42 ? 3 : s >= 30 ? 2 : 1);
    }
  });

  it('색 농도는 좋을수록 진하고, 조심은 빈 칸에 점선이다', () => {
    expect(TONE_DENSITY['대길']).toBeGreaterThan(TONE_DENSITY['길']);
    expect(TONE_DENSITY['길']).toBeGreaterThan(TONE_DENSITY['평']);
    expect(toneFill('주의', '#000').border).toContain('dashed');
    expect(toneFill('길', '#000').background).toContain('22%');
  });

  it('가장 낮은 것은 조심 등급일 때만 "조심할" 이라고 부른다', () => {
    expect(lowLabel('month', '주의')).toBe('조심할 달');
    expect(lowLabel('month', '평')).toBe('가장 낮은 달');
    expect(lowLabel('year', '평')).toBe('가장 낮은 해');
    expect(topLabel('month', 2)).toBe('가장 높은 두 달');
  });

  it('조심할 달은 조심 등급인 달 전부다 (34점·35점 둘 다)', () => {
    const months = [35, 34, 50].map(s => ({ s, tone: toneOf(s) }));
    expect(cautionOnes(months).map(m => m.s)).toEqual([35, 34]);
  });

  it('비율은 합이 100 이다 (3·2·2·1·0 → 38+25+25+12+0)', () => {
    const out = roundShares([3, 2, 2, 1, 0]);
    expect(out.reduce((a, b) => a + b, 0)).toBe(100);
    expect(out[4]).toBe(0);
    for (const v of [[1, 1, 1], [5, 1, 1, 1], [2, 2, 2, 1, 1], [0, 0, 0]]) {
      const r = roundShares(v);
      expect(r.reduce((a, b) => a + b, 0)).toBe(v.some(x => x > 0) ? 100 : 0);
    }
  });
});
