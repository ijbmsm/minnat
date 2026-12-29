import { describe, expect, it } from 'vitest';
import {
  ashtakoota, isMoonFacts, KOOTA_MAX, lahiriAyanamsa, moonFacts, moonSiderealLongitude,
  moonTropicalLongitude, weakestKoota, type MoonFacts, type Vashya,
} from '../kundali';

/** 항성황도 경도 하나로 MoonFacts 를 만든다 (moonFacts 와 같은 규칙) */
function at(lon: number): MoonFacts {
  const r = Math.floor(lon / 30);
  const first = lon % 30 < 15;
  const v: Vashya = r <= 1 ? 0 : [2, 5, 6, 10].includes(r) ? 1 : r === 3 || r === 11 ? 2 : r === 4 ? 3 : r === 7 ? 4 : r === 8 ? (first ? 1 : 0) : (first ? 0 : 2);
  return { nak: Math.floor(lon / (360 / 27)), rashi: r, vashya: v, sure: true };
}
const ALL = Array.from({ length: 360 }, (_, i) => at(i + 0.5));

describe('달 위치', () => {
  it('Meeus 47.a 예제: 1992-04-12 0h TD 의 달 경도 133.162655°', () => {
    // 책은 TD 기준. ΔT(약 59초)만큼 UTC 를 앞당긴다. 우리는 장주기 섭동·章動 없이 계산해 0.02° 안쪽이면 된다 (낙샤트라 한 칸은 13.3°)
    const ms = Date.UTC(1992, 3, 12) - 59000;
    expect(Math.abs(moonTropicalLongitude(ms) - 133.162655)).toBeLessThan(0.02);
  });

  it('라히리 아야남샤: 1950 ≈ 23.15°, 2024 ≈ 24.19°', () => {
    expect(lahiriAyanamsa(Date.UTC(1950, 0, 1))).toBeCloseTo(23.15, 1);
    expect(lahiriAyanamsa(Date.UTC(2024, 0, 1))).toBeCloseTo(24.19, 1);
  });

  it('항성황도 경도는 0~360', () => {
    for (let y = 1930; y <= 2030; y += 7) {
      const lon = moonSiderealLongitude(Date.UTC(y, 5, 15));
      expect(lon).toBeGreaterThanOrEqual(0);
      expect(lon).toBeLessThan(360);
    }
  });

  it('시각을 모르면 하루 안에 달자리가 바뀌는 날은 sure=false', () => {
    // 달은 하루에 약 13° 움직이고 낙샤트라 한 칸은 13.33° — 대부분의 날은 하루 안에 칸이 바뀐다
    let unsure = 0;
    for (let d = 1; d <= 60; d++) {
      const noon = Date.UTC(2000, 0, d, 3);
      const f = moonFacts(noon, [Date.UTC(2000, 0, d - 1, 15), Date.UTC(2000, 0, d, 15)]);
      expect(isMoonFacts(f)).toBe(true);
      if (!f.sure) unsure++;
    }
    expect(unsure).toBeGreaterThan(30);
    expect(moonFacts(Date.UTC(2000, 0, 1, 3)).sure).toBe(true);
  });
});

describe('아쉬타 쿠타 36점', () => {
  it('방향이 없다 (친구 궁합이라 두 방향 평균)', () => {
    for (const a of ALL) for (const b of ALL) expect(ashtakoota(a, b).total).toBe(ashtakoota(b, a).total);
  });

  it('항목마다 만점을 넘지 않고 합이 36 이하', () => {
    for (const a of ALL) for (const b of ALL.filter((_, i) => i % 7 === 0)) {
      const m = ashtakoota(a, b);
      for (const [k, max] of Object.entries(KOOTA_MAX)) {
        expect(m.kootas[k as keyof typeof KOOTA_MAX]).toBeGreaterThanOrEqual(0);
        expect(m.kootas[k as keyof typeof KOOTA_MAX]).toBeLessThanOrEqual(max);
      }
      expect(m.total).toBeLessThanOrEqual(36);
    }
  }, 20_000);   // 비교가 30만 번쯤이라 느린 CI 에서 기본 5초를 넘긴다

  it('같은 낙샤트라끼리는 나디가 같아서 28점 (나디 0)', () => {
    const a = at(100);
    const m = ashtakoota(a, a);
    expect(m.kootas.nadi).toBe(0);
    expect(m.total).toBe(28);
    expect(weakestKoota(m)).toBe('nadi');
  });

  it('원수 요니(말-물소)는 0점: 아슈위니 vs 하스타', () => {
    expect(ashtakoota(at(5), at(165)).kootas.yoni).toBe(0);
  });

  it('바쿠트 2/12·5/9·6/8 은 0점', () => {
    expect(ashtakoota(at(10), at(40)).kootas.bhakoot).toBe(0);   // 양 → 황소 (2/12)
    expect(ashtakoota(at(10), at(130)).kootas.bhakoot).toBe(0);  // 양 → 사자 (5/9)
    expect(ashtakoota(at(10), at(160)).kootas.bhakoot).toBe(0);  // 양 → 처녀 (6/8)
    expect(ashtakoota(at(10), at(70)).kootas.bhakoot).toBe(7);   // 양 → 쌍둥이 (3/11)
  });

  it('시각 모르는 사람이 끼면 unsure', () => {
    expect(ashtakoota({ ...at(10), sure: false }, at(200)).unsure).toBe(true);
  });
});
