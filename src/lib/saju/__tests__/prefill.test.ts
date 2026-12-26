import { describe, expect, it } from 'vitest';
import { canPrefill } from '../prefill';

// 2026-12-27 채점 중 발견 — 운영에서 생일을 치는 사이에 프로필이 도착해 친 생년월일이 프로필 생일로 바뀌었다
describe('늦게 온 값으로 입력 칸 채우기', () => {
  const empty = { name: '', year: '', month: '', day: '', hour: '', unknownHour: false, sex: '' };

  it('아무것도 안 넣었으면 채운다', () => {
    expect(canPrefill(empty)).toBe(true);
  });

  it('하나라도 넣기 시작했으면 채우지 않는다', () => {
    expect(canPrefill({ ...empty, year: '2004' })).toBe(false);
    expect(canPrefill({ ...empty, month: '3' })).toBe(false);
    expect(canPrefill({ ...empty, hour: '15' })).toBe(false);
    expect(canPrefill({ ...empty, unknownHour: true })).toBe(false);
    expect(canPrefill({ ...empty, sex: 'female' })).toBe(false);
    expect(canPrefill({ ...empty, name: '하늘' })).toBe(false);
  });
});
