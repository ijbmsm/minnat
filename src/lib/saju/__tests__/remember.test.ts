import { describe, it, expect } from 'vitest';
import { parseRemembered, toRemembered, rememberedLabel } from '../remember';

const base = {
  year: 1994, month: 3, day: 5, hour: 14, minute: 30, sex: 'female' as const,
  longitudeE: 127.0, dayBoundaryRule: 'midnight' as const, applyHapHwa: false,
};

describe('remember — 이 기기에 생일 기억하기', () => {
  it('저장한 값을 그대로 다시 읽는다', () => {
    const r = toRemembered({ ...base, name: '민지' }, new Date('2026-12-20T00:00:00Z'));
    expect(parseRemembered(JSON.stringify(r))).toEqual(r);
  });

  it('고민은 남기지 않는다', () => {
    const r = toRemembered({ ...base, concern: '이직해도 될까' });
    expect(JSON.stringify(r)).not.toContain('이직');
    expect('concern' in r).toBe(false);
  });

  it('시간을 모르면 null 로 남는다', () => {
    const r = toRemembered({ ...base, hour: null, minute: 0 });
    expect(parseRemembered(JSON.stringify(r))?.hour).toBeNull();
  });

  it('모양이 틀리면 버린다', () => {
    expect(parseRemembered(null)).toBeNull();
    expect(parseRemembered('not json')).toBeNull();
    expect(parseRemembered(JSON.stringify({ ...base }))).toBeNull(); // v 없음
    expect(parseRemembered(JSON.stringify({ ...base, v: 1, month: 13 }))).toBeNull();
    expect(parseRemembered(JSON.stringify({ ...base, v: 1, sex: 'x' }))).toBeNull();
    expect(parseRemembered(JSON.stringify({ ...base, v: 1, hour: 24 }))).toBeNull();
    expect(parseRemembered(JSON.stringify({ ...base, v: 1, longitudeE: 'seoul' }))).toBeNull();
  });

  it('이름은 다듬고 20자로 자른다', () => {
    const r = toRemembered({ ...base, name: '  ' + '가'.repeat(30) + ' ' });
    expect(r.name).toBe('가'.repeat(20));
    expect(toRemembered({ ...base, name: '   ' }).name).toBeUndefined();
  });

  it('보여 줄 이름표', () => {
    expect(rememberedLabel(base)).toBe('1994년 3월 5일생');
    expect(rememberedLabel({ ...base, name: '민지' })).toBe('민지 · 1994년 3월 5일생');
  });
});
