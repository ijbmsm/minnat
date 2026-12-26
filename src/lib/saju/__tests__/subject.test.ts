import { describe, expect, it } from 'vitest';
import { hoursOfSijin, legacySubjectHash, sijinOf, subjectHash, subjectHashes, subjectKey } from '../paywall/subject';

// 2026-12-27 플랜 5 W1 — "같은 사람" 은 연·월·일·시진·성별로 정한다. 분과 경도는 보지 않는다.
// 예전에는 대전 14시 20분으로 산 사람이 다음 날 14시 0분·서울로 채워진 폼을 내면 다른 사람이 돼 다시 잠겼다.
describe('같은 사람 기준', () => {
  const base = { year: 1990, month: 5, day: 17, hour: 14, minute: 20, sex: 'female', longitudeE: 127.38 };

  it('분과 경도가 달라도 같은 사람이다', async () => {
    const again = { ...base, minute: 0, longitudeE: 127.0 };
    expect(subjectKey(again)).toBe(subjectKey(base));
    expect(await subjectHash(again)).toBe(await subjectHash(base));
  });

  it('시진 가운데 시각으로 보내도 같은 사람이다 (새해 운세 화면: 신시 → 16:30, 사주 화면: 15시)', async () => {
    expect(await subjectHash({ ...base, hour: 16, minute: 30 })).toBe(await subjectHash({ ...base, hour: 15, minute: 0 }));
  });

  it('시진·날·성별이 다르면 다른 사람이다', async () => {
    const h = await subjectHash(base);
    expect(await subjectHash({ ...base, hour: 17 })).not.toBe(h);
    expect(await subjectHash({ ...base, day: 18 })).not.toBe(h);
    expect(await subjectHash({ ...base, sex: 'male' })).not.toBe(h);
    expect(await subjectHash({ ...base, hour: null })).not.toBe(h);
  });

  it('시진 — 23시와 0시는 같은 자시, 1시부터 축시', () => {
    expect(sijinOf(23)).toBe(0);
    expect(sijinOf(0)).toBe(0);
    expect(sijinOf(1)).toBe(1);
    expect(sijinOf(2)).toBe(1);
    expect(sijinOf(15)).toBe(8);
    expect(sijinOf(16)).toBe(8);
    expect(sijinOf(22)).toBe(11);
    expect(sijinOf(null)).toBe('x');
    for (let h = 0; h < 24; h++) expect(hoursOfSijin(h)).toContain(h);
    expect(hoursOfSijin(0)).toEqual([23, 0]);
  });

  it('예전 주문(시·분·경도까지 든 값)도 같은 사람으로 읽는다', async () => {
    const hashes = await subjectHashes(base);
    expect(hashes).toHaveLength(2);
    expect(hashes).toContain(await legacySubjectHash(base));
    expect(hashes).toContain(await subjectHash(base));
    // 예전 값은 분이 다르면 달랐다 — 그래서 새 값으로 옮긴다
    expect(await legacySubjectHash({ ...base, minute: 0 })).not.toBe(await legacySubjectHash(base));
  });
});
