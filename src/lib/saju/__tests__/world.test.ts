/**
 * 세계 운세 — 천문 근사식, 촐킨, 생명수, 나라별 띠, 다른 나라 출생 시뮬레이션, 공유 코드.
 * 천문 값은 Meeus『Astronomical Algorithms』 예제와 맞춘다.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, it, expect } from 'vitest';
import { buildSeolgiIndex, type SeolgiRow } from '../seolgi-loader';
import { computeFourPillars, fromKST } from '../engine';
import { lunarToSolar } from '../lunar';
import {
  julianDay, sunLongitude, moonLongitude, ascendantLongitude, tzolkin, lifePath, zodiacByCountry, worldReading,
} from '../world';
import { simulateWorldBirth, biggestTwist, utcToKstWall, zonedWallToUTC, utcToZonedWall, WORLD_CITIES } from '../world-birth';
import { worldCode, parseWorldCode, worldCardLines, type WorldCardData } from '../world-card';

const INDEX = buildSeolgiIndex(JSON.parse(readFileSync(join(process.cwd(), 'public', 'seolgi.json'), 'utf-8')) as SeolgiRow[]);
const jd = (iso: string) => julianDay(new Date(iso));

describe('천문 근사', () => {
  it('달 황경 — Meeus 예제 47.a (1992-04-12 0h) 133.16°', () => {
    expect(moonLongitude(jd('1992-04-12T00:00:00Z'))).toBeCloseTo(133.162, 1);
  });
  it('태양 황경 — Meeus 예제 25.a (1992-10-13 0h) 199.91°', () => {
    expect(sunLongitude(jd('1992-10-13T00:00:00Z'))).toBeCloseTo(199.909, 1);
  });
  it('상승궁 — 적도에서 춘분점이 남중하면 게자리 0°, 하지점이 남중하면 천칭자리 0°', () => {
    // GMST 를 맞추는 대신 경도로 RAMC 를 돌린다: RAMC = GMST + lon
    const t = jd('2000-01-01T12:00:00Z');
    const gmst0 = 280.46061837; // J2000 정오 GMST
    expect(ascendantLongitude(t, 0, -gmst0)).toBeCloseTo(90, 0);
    expect(ascendantLongitude(t, 0, 90 - gmst0)).toBeCloseTo(180, 0);
  });
  it('해 뜰 무렵 상승궁은 태양 근처', () => {
    // 2024-03-20 런던 일출 06:03 UTC 전후
    const t = jd('2024-03-20T06:10:00Z');
    const diff = Math.abs(((ascendantLongitude(t, 51.5, -0.12) - sunLongitude(t) + 540) % 360) - 180);
    expect(diff).toBeLessThan(5);
  });
});

describe('마야 촐킨 · 수비학', () => {
  it('2012-12-21 = 4 아하우(태양)', () => {
    expect(tzolkin(2012, 12, 21)).toEqual({ number: 4, sign: 19 });
  });
  it('하루 지나면 숫자·날 이름이 하나씩 넘어간다', () => {
    expect(tzolkin(2012, 12, 22)).toEqual({ number: 5, sign: 0 });
  });
  it('생명수는 연·월·일을 따로 줄이고 11·22·33 은 남긴다', () => {
    expect(lifePath(1999, 4, 4)).toBe(9);
    expect(lifePath(1987, 11, 29)).toBe(11);
    expect(lifePath(2000, 1, 1)).toBe(4);
  });
});

describe('나라별 띠', () => {
  it('1999-02-10: 입춘 지나 한국·일본은 토끼, 설날(2-16) 전이라 중국 호랑이·베트남 호랑이', () => {
    const s = lunarToSolar(1999, 1, 1, false);
    const rows = zodiacByCountry({ year: 1999, month: 2, day: 10 }, 1999, { month: s.month, day: s.day });
    expect(rows.map(r => r.animal)).toEqual(['토끼', '호랑이', '토끼', '호랑이']);
  });
  it('1999-04-04: 베트남은 토끼 대신 고양이', () => {
    const rows = zodiacByCountry({ year: 1999, month: 4, day: 4 }, 1999, { month: 2, day: 16 });
    expect(rows.find(r => r.country === 'vn')!.animal).toBe('고양이');
  });
  it('1월 초생: 일본은 새해 띠, 한국은 입춘 전이라 전년 띠, 일본 돼지해는 멧돼지', () => {
    const rows = zodiacByCountry({ year: 2020, month: 1, day: 10 }, 2019, { month: 1, day: 25 });
    expect(rows.map(r => r.animal)).toEqual(['돼지', '돼지', '쥐', '돼지']);
    const jp = zodiacByCountry({ year: 2019, month: 6, day: 1 }, 2019, { month: 2, day: 5 }).find(r => r.country === 'jp')!;
    expect(jp.animal).toBe('멧돼지');
  });
});

describe('worldReading', () => {
  it('1999-04-04 05:00 KST: 서양 양자리, 베딕은 한 칸 밀린 물고기자리', () => {
    const birth = fromKST(1999, 4, 4, 5, 0);
    const w = worldReading({ birthUTC: birth.birthUTC, civil: { year: 1999, month: 4, day: 4 }, timeKnown: true, lat: 37.57, lon: 127 });
    expect(w.western.sun.sign).toBe(0);
    expect(w.vedic.sun.sign).toBe(11);
    expect(w.western.rising).not.toBeNull();
    expect(w.vedic.nakshatra).toBeGreaterThanOrEqual(0);
  });
  it('시간을 모르면 상승궁은 없고 달은 대략', () => {
    const birth = fromKST(1999, 4, 4, null);
    const w = worldReading({ birthUTC: birth.birthUTC, civil: { year: 1999, month: 4, day: 4 }, timeKnown: false, lat: 37.57, lon: 127 });
    expect(w.western.rising).toBeNull();
    expect(w.moonApprox).toBe(true);
  });
});

describe('시간대 변환', () => {
  it('한국 시계 ↔ UTC 가 서머타임(1988)까지 맞물린다', () => {
    expect(utcToKstWall(new Date('1988-06-01T00:00:00Z'))).toEqual({ year: 1988, month: 6, day: 1, hour: 10, minute: 0 });
    expect(utcToKstWall(new Date('1999-04-03T20:00:00Z'))).toEqual({ year: 1999, month: 4, day: 4, hour: 5, minute: 0 });
  });
  it('뉴욕 서머타임 · 인도 30분 시차', () => {
    expect(zonedWallToUTC('America/New_York', { year: 2021, month: 7, day: 1, hour: 12, minute: 0 }).toISOString()).toBe('2021-07-01T16:00:00.000Z');
    expect(zonedWallToUTC('America/New_York', { year: 2021, month: 1, day: 1, hour: 12, minute: 0 }).toISOString()).toBe('2021-01-01T17:00:00.000Z');
    expect(zonedWallToUTC('Asia/Kolkata', { year: 2000, month: 1, day: 1, hour: 0, minute: 0 }).toISOString()).toBe('1999-12-31T18:30:00.000Z');
    expect(utcToZonedWall('Asia/Kolkata', new Date('1999-12-31T18:30:00Z'))).toEqual({ year: 2000, month: 1, day: 1, hour: 0, minute: 0 });
  });
});

describe('다른 나라에서 태어났다면', () => {
  const inp = { year: 1999, month: 4, day: 4, hour: 5, minute: 0, sex: 'male' as const, longitudeE: 127, dayBoundaryRule: 'midnight' as const };

  it('한국 원국은 사이트 엔진 결과와 같다', () => {
    const sim = simulateWorldBirth(INDEX, inp, 'clock');
    const fp = computeFourPillars(INDEX, fromKST(1999, 4, 4, 5, 0, 127, 'midnight'), 'male');
    expect(sim.home.fp.day).toEqual(fp.day);
    expect(sim.home.fp.hour).toEqual(fp.hour);
    expect(sim.rows).toHaveLength(WORLD_CITIES.length);
  });

  it('같은 시계 시각: 카슈가르는 베이징 시계라 해 기준 시각이 세 시간 늦고 시주가 바뀐다', () => {
    const sim = simulateWorldBirth(INDEX, inp, 'clock');
    const ks = sim.rows.find(r => r.city.id === 'kashgar')!;
    expect(ks.local).toEqual({ year: 1999, month: 4, day: 4, hour: 5, minute: 0 });
    expect(ks.solarTime!.hour).toBe(2);
    expect(ks.changed.hour.some(Boolean)).toBe(true);
    expect(ks.fp.day).toEqual(sim.home.fp.day);
  });

  it('같은 순간: 연·월주는 그대로(절기는 순간으로 정한다), 서쪽 도시는 전날이라 일주가 바뀐다', () => {
    const sim = simulateWorldBirth(INDEX, inp, 'instant');
    for (const r of sim.rows) {
      expect(r.fp.year).toEqual(sim.home.fp.year);
      expect(r.fp.month).toEqual(sim.home.fp.month);
      expect(r.sun.sign).toBe(sim.home.sun.sign);
    }
    const ny = sim.rows.find(r => r.city.id === 'newyork')!;
    expect(ny.local.day).toBe(3);
    expect(ny.changed.day.some(Boolean)).toBe(true);
    expect(biggestTwist(sim.rows)!.changed.count).toBeGreaterThanOrEqual(4);
  });

  it('바뀐 글자 수는 0~8', () => {
    for (const mode of ['clock', 'instant'] as const) {
      for (const r of simulateWorldBirth(INDEX, inp, mode).rows) {
        expect(r.changed.count).toBeGreaterThanOrEqual(0);
        expect(r.changed.count).toBeLessThanOrEqual(8);
      }
    }
  });
});

describe('공유 코드', () => {
  const d: WorldCardData = {
    stem: '병', branch: '술', sun: 0, vedicSun: 11, nakshatra: 15, mayaNumber: 12, mayaSign: 9, lifePath: 9,
    kr: 3, cn: 3, jp: 3, twist: { city: 2, stem: '을', branch: '유', count: 3 }, mode: 'clock',
  };
  it('왕복', () => {
    expect(parseWorldCode(worldCode(d))).toEqual(d);
    const none = { ...d, nakshatra: null, twist: null, mode: 'instant' as const };
    expect(parseWorldCode(worldCode(none))).toEqual(none);
  });
  it('이상한 값은 거절', () => {
    expect(parseWorldCode('1_2_3')).toBeNull();
    expect(parseWorldCode('61_0_0_0_1_0_9_0_0_0_99_0_0_0')).toBeNull();
    expect(parseWorldCode('23_0_11_15_12_9_10_3_3_3_99_0_0_0')).toBeNull(); // 생명수 10 없음
    expect(parseWorldCode('23_0_11_15_12_9_9_3_3_3_40_22_3_0')).toBeNull(); // 없는 도시
    expect(parseWorldCode('<script>')).toBeNull();
  });
  it('카드 문구는 표에서만 나온다', () => {
    const l = worldCardLines(d);
    expect(l.rows.map(r => r.value)).toEqual(['병술일주', '양자리', '물고기자리', '개 · 12', '생명수 9']);
    expect(l.zodiacTwist).toBe('베트남에선 고양이띠');
    expect(l.cityLine).toBe('카슈가르에서 태어났다면 을유일주');
  });
});
