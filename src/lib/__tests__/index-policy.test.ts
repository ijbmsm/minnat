import { describe, it, expect } from 'vitest';
import { isGoogleThin } from '../index-policy';

const NOW = new Date('2026-12-14T00:00:00Z').getTime();
const old = '2026-10-01T00:00:00Z';
const fresh = '2026-12-10T00:00:00Z';

describe('isGoogleThin', () => {
  it('오래된 논란 발언·보도 모음은 구글에서 뺀다', () => {
    expect(isGoogleThin({ category: 'controversial_statement', created_at: old }, false, NOW)).toBe(true);
    expect(isGoogleThin({ category: 'media_coverage', created_at: old }, false, NOW)).toBe(true);
  });
  it('30일 안 된 기사는 둔다', () => {
    expect(isGoogleThin({ category: 'media_coverage', created_at: fresh }, false, NOW)).toBe(false);
  });
  it('사건 추적에 묶인 기사는 둔다', () => {
    expect(isGoogleThin({ category: 'media_coverage', created_at: old }, true, NOW)).toBe(false);
  });
  it('공식 처분·법안 기록은 둔다', () => {
    expect(isGoogleThin({ category: 'criminal_conviction', created_at: old }, false, NOW)).toBe(false);
    expect(isGoogleThin({ category: 'bill_proposed', created_at: old }, false, NOW)).toBe(false);
  });
});
