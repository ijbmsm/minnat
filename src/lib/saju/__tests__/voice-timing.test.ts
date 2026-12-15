import { describe, it, expect } from 'vitest';
import { nearDaeun } from '../features/focus';
import { isOldVoice } from '../voice';

describe('nearDaeun — 타이밍은 지금부터 20년 안 대운만', () => {
  const daeun = [1999, 2009, 2019, 2029, 2039, 2049, 2059, 2069].map(startYear => ({ startYear }));
  it('지금 대운과 20년 안에 시작하는 대운만 남긴다', () => {
    expect(nearDaeun(daeun, 2026).map(d => d.startYear)).toEqual([2019, 2029, 2039]);
  });
  it('끝난 대운·먼 대운(60대 이후)은 빠진다', () => {
    const years = nearDaeun(daeun, 2026).map(d => d.startYear);
    expect(years).not.toContain(2009);
    expect(years).not.toContain(2059);
  });
});

describe('isOldVoice — 저장된 풀이가 예전 말투인지', () => {
  it('2.3.0 이전은 예전 말투', () => {
    expect(isOldVoice('2.2.0')).toBe(true);
    expect(isOldVoice('1.9.9')).toBe(true);
    expect(isOldVoice(null)).toBe(true);
  });
  it('2.3.0 이후는 새 말투', () => {
    expect(isOldVoice('2.3.0')).toBe(false);
    expect(isOldVoice('2.3.1')).toBe(false);
    expect(isOldVoice('2.10.0')).toBe(false);
  });
});
