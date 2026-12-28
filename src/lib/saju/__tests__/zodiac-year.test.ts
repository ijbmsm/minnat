import { describe, it, expect } from 'vitest';
import { samjaeSpan, TTI, relationsOf, ttiBySlug, ttiYear } from '../zodiac-year';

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

import { samjaeOf } from '../zodiac-year';

describe('삼재', () => {
  it('2027 정미년 날삼재는 돼지·토끼·양띠, 나머지는 없음', () => {
    const on = TTI.filter((t) => samjaeOf(t.branch, 2027)).map((t) => `${t.name}:${samjaeOf(t.branch, 2027)}`);
    expect(on).toEqual(['토끼띠:날삼재', '양띠:날삼재', '돼지띠:날삼재']);
  });
  it('2025 들삼재 → 2026 눌삼재 (해묘미띠), 2028 들삼재는 호랑이·말·개띠', () => {
    expect(samjaeOf('해', 2025)).toBe('들삼재');
    expect(samjaeOf('해', 2026)).toBe('눌삼재');
    expect(TTI.filter((t) => samjaeOf(t.branch, 2028) === '들삼재').map((t) => t.name)).toEqual(['호랑이띠', '말띠', '개띠']);
  });
});

describe('삼재 세 해 (새해 운세의 삼재 편)', () => {
  it('2027년(미년)은 돼지·토끼·양띠의 날삼재 — 2025~2027', () => {
    for (const b of ['해', '묘', '미'] as const) expect(samjaeSpan(b, 2027)).toEqual({ now: '날삼재', from: 2025, to: 2027 });
  });
  it('삼재가 아닌 띠는 다음 삼재 세 해를 준다', () => {
    expect(samjaeSpan('신', 2027)).toEqual({ now: null, from: 2034, to: 2036 }); // 원숭이·쥐·용띠는 인묘진년
    expect(samjaeSpan('오', 2027)).toEqual({ now: null, from: 2028, to: 2030 }); // 호랑이·말·개띠는 신유술년
    expect(samjaeSpan('유', 2027)).toEqual({ now: null, from: 2031, to: 2033 }); // 뱀·닭·소띠는 해자축년
  });
  it('들삼재·눌삼재 해에는 그 세 해의 첫 해를 맞게 준다', () => {
    expect(samjaeSpan('미', 2025)).toEqual({ now: '들삼재', from: 2025, to: 2027 });
    expect(samjaeSpan('미', 2026)).toEqual({ now: '눌삼재', from: 2025, to: 2027 });
  });
});
