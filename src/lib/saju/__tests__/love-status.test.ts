import { describe, expect, it } from 'vitest';
import { NATAL_FEATURES, readingCacheKey, loveStatusFromKey, LOVE_STATUSES } from '../features';
import { loveStatusNote } from '../prompt';
const { love: LOVE, career: CAREER } = NATAL_FEATURES;

describe('연애운의 지금 상황', () => {
  const now = new Date('2026-12-24T03:00:00Z');

  it('고르지 않으면 풀이 키가 예전과 같다 — 받아 둔 풀이의 다시 보기가 깨지지 않는다', () => {
    expect(readingCacheKey('k', LOVE, { now })).toBe('k:y2026');
    expect(readingCacheKey('k', LOVE, { now, loveStatus: null })).toBe('k:y2026');
  });

  it('고르면 키 끝에 붙고, 저장된 키에서 되읽는다 (고민이 같이 있어도)', () => {
    for (const s of LOVE_STATUSES) {
      const key = readingCacheKey('k', LOVE, { now, concern: '잘 맞을까', loveStatus: s });
      expect(key.endsWith(`:s${s}`)).toBe(true);
      expect(loveStatusFromKey(key)).toBe(s);
    }
    expect(loveStatusFromKey(readingCacheKey('k', CAREER, { now }))).toBeUndefined();
    expect(loveStatusFromKey(null)).toBeUndefined();
  });

  it('AI 에 넘기는 말은 고른 상황에서만 나온다', () => {
    expect(loveStatusNote(undefined)).toBe('');
    expect(loveStatusNote('dating')).toContain('연애 중');
    expect(loveStatusNote('single')).toContain('솔로');
  });
});
