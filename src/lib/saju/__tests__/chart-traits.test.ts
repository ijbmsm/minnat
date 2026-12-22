import { describe, expect, it } from 'vitest';
import { chartTraits, chartTraitsOf } from '../chart-traits';
import { roastGroupOf } from '../roast';
import { calcSajuServer } from '../server';
import { DAY_MASTER_PROFILE } from '../interpret';

describe('chartTraits — 대표 카드 한 줄·키워드는 여덟 글자 전체에서', () => {
  it('묶음은 팩폭 3줄과 같은 기준(roastGroupOf)으로 고른다', () => {
    const ratios = { 목: 0.5, 화: 0.3, 토: 0.1, 금: 0.1, 수: 0 };
    const t = chartTraits('병', ratios, 'strong', '태양');
    expect(t.group).toBe(roastGroupOf('병', ratios));
    expect(t.keywords).toHaveLength(3);
    expect(t.keywords[2]).toBe('뚝심');
    expect(t.detail).toContain('태양(병화)');
    expect(t.detail).toContain('수(물) 기운은 비어 있어요');
  });

  it('같은 일간이라도 나머지 글자가 다르면 문구가 달라진다', () => {
    const a = chartTraits('병', { 목: 0.6, 화: 0.2, 토: 0.1, 금: 0.05, 수: 0.05 }, 'strong');
    const b = chartTraits('병', { 목: 0.05, 화: 0.15, 토: 0.6, 금: 0.1, 수: 0.1 }, 'weak');
    expect(a.line).not.toBe(b.line);
    expect(a.keywords).not.toEqual(b.keywords);
  });

  it('일간 고정 문구(DAY_MASTER_PROFILE.vibe)를 쓰지 않는다', () => {
    const fp = calcSajuServer(1999, 4, 4, 5, 'male', 127, 0, 'midnight');
    const t = chartTraitsOf(fp);
    expect(t.line).not.toBe(DAY_MASTER_PROFILE[fp.day.stem].vibe);
    expect(t.keywords.some(k => DAY_MASTER_PROFILE[fp.day.stem].keyword.includes(k))).toBe(false);
  });

  it('비어 있는 오행이 없으면 그 말을 붙이지 않는다', () => {
    const t = chartTraits('갑', { 목: 0.3, 화: 0.2, 토: 0.2, 금: 0.15, 수: 0.15 }, 'neutral');
    expect(t.detail).not.toContain('비어 있어요');
    expect(t.keywords[2]).toBe('균형감');
  });
});
