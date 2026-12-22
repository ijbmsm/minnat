import { describe, it, expect } from 'vitest';
import { TTI, relationsOf, ttiBySlug, ttiYear } from '../zodiac-year';

describe('띠별 한 해 (2027 정미년)', () => {
  it('2027 은 정미년', () => {
    const t = ttiYear(ttiBySlug('horse')!, 2027);
    expect(t.yearStem + t.yearBranch).toBe('정미');
  });
  it('미(양)와의 관계 — 전통 표', () => {
    const rel = (slug: string) => ttiYear(ttiBySlug(slug)!, 2027).relations;
    expect(rel('horse')).toEqual(['육합']);
    expect(rel('ox')).toEqual(['충', '형']);
    expect(rel('rat')).toEqual(['해', '원진']);
    expect(rel('rabbit')).toEqual(['삼합']);
    expect(rel('pig')).toEqual(['삼합']);
    expect(rel('dog')).toEqual(['형', '파']);
    expect(rel('sheep')).toEqual(['본명']);
    expect(rel('tiger')).toEqual([]);
  });
  it('관계는 대칭', () => {
    for (const a of TTI) for (const b of TTI) expect(relationsOf(a.branch, b.branch)).toEqual(relationsOf(b.branch, a.branch));
  });
  it('달: 입춘부터 다음 해 1월까지 12달, 말띠는 미월(7월)이 육합·인월(2월)이 삼합, 자월(12월)이 충', () => {
    const t = ttiYear(ttiBySlug('horse')!, 2027);
    expect(t.goodMonths.map((m) => m.month)).toEqual([2, 7, 10]);
    expect(t.roughMonths.map((m) => `${m.year}-${m.month}`)).toEqual(['2027-12']);
  });
  it('태어난 해는 12년마다', () => {
    const t = ttiYear(ttiBySlug('horse')!, 2027);
    expect(t.birthYears).toContain(1990);
    expect(t.birthYears).toContain(2002);
    expect(t.birthYears.every((y) => (y - 1990) % 12 === 0)).toBe(true);
  });
  it('slug 는 12개, 겹치지 않는다', () => {
    expect(new Set(TTI.map((t) => t.slug)).size).toBe(12);
    expect(ttiBySlug('nope')).toBeNull();
  });
});
