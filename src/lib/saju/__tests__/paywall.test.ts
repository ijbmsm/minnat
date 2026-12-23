import { describe, it, expect } from 'vitest';
import { lockPlan, variantFor, priceOf, PRODUCTS, FREE_LABELS, won, objParticle } from '../paywall/catalog';
import { parseMode, safeMode, clientMode, clientVariantOverride } from '../paywall/mode';
import { SECTION_TITLES, COMPAT_SECTION_TITLES } from '../sections';

const secs = (labels: string[]) => labels.map(label => ({ label, title: `${label} 제목` }));

describe('사주 단품 잠금 구간', () => {
  it('무료 라벨은 실제 섹션 라벨에 있다 (라벨이 바뀌면 여기서 걸린다)', () => {
    for (const t of ['full', 'love', 'career'] as const) {
      for (const l of FREE_LABELS[t]) expect(SECTION_TITLES[t]).toContain(l);
    }
    for (const l of FREE_LABELS.compat) expect(COMPAT_SECTION_TITLES).toContain(l);
    for (const l of PRODUCTS.newyear.unlocks!.labels!) expect(SECTION_TITLES.full).toContain(l);
  });

  it('종합 풀이: 앞 3편만 열리고 나머지 8편이 잠긴다', () => {
    const plan = lockPlan('full', secs(SECTION_TITLES.full), new Set());
    expect(plan.filter(p => p === null)).toHaveLength(3);
    expect(plan.filter(p => p !== null)).toHaveLength(8);
    // 올해·내년은 신년운세로도 열 수 있다
    const iYear = SECTION_TITLES.full.indexOf('올해');
    expect(plan[iYear]).toEqual(['full', 'newyear']);
    expect(plan[SECTION_TITLES.full.indexOf('강점')]).toEqual(['full']);
  });

  it('신년운세를 가지면 올해·내년만 열린다', () => {
    const plan = lockPlan('full', secs(SECTION_TITLES.full), new Set(['newyear']));
    expect(plan[SECTION_TITLES.full.indexOf('올해')]).toBeNull();
    expect(plan[SECTION_TITLES.full.indexOf('내년')]).toBeNull();
    expect(plan[SECTION_TITLES.full.indexOf('처방')]).toEqual(['full']);
  });

  it('통째로 산 풀이는 다 열린다', () => {
    expect(lockPlan('love', secs(SECTION_TITLES.love), new Set(['love'])).every(p => p === null)).toBe(true);
    // 다른 상품을 가졌다고 열리지 않는다
    expect(lockPlan('love', secs(SECTION_TITLES.love), new Set(['career'])).filter(p => p).length).toBe(4);
  });

  it('라벨 없는 옛 저장분은 앞에서부터 센다', () => {
    const plan = lockPlan('career', [{}, {}, {}], new Set());
    expect(plan).toEqual([null, ['career'], ['career']]);
  });
});

describe('가격 변형', () => {
  it('A/B 가 꺼져 있으면 모두 정가', () => {
    for (const id of ['a1b2c3d4', 'zz99yy88', 'q'.repeat(20)]) expect(variantFor(id, false)).toBe('base');
    expect(priceOf('love', 'base')).toBe(1900);
    expect(priceOf('full', 'base')).toBe(2900);
    expect(priceOf('question', 'base')).toBe(990);
  });

  it('켜면 같은 방문자는 늘 같은 쪽, 대략 절반씩 나뉜다', () => {
    const ids = Array.from({ length: 400 }, (_, i) => `visitor${i}abc`);
    const v = ids.map(id => variantFor(id, true));
    expect(ids.map(id => variantFor(id, true))).toEqual(v);
    const low = v.filter(x => x === 'ab_low').length;
    expect(low).toBeGreaterThan(140);
    expect(low).toBeLessThan(260);
  });

  it('싼 쪽은 개별 운세만 990원, 종합 풀이는 그대로', () => {
    expect(priceOf('love', 'ab_low')).toBe(990);
    expect(priceOf('compat', 'ab_low')).toBe(990);
    expect(priceOf('full', 'ab_low')).toBe(2900);
    expect(won(1900)).toBe('1,900원');
  });
});

describe('결제 모드', () => {
  it('live 는 아직 fake 로 내려간다', () => {
    expect(safeMode('live')).toBe('fake');
    expect(parseMode('LIVE')).toBe('live');
    expect(parseMode('nope')).toBeNull();
  });

  it('?paywall= 은 이 탭에 기억되고 forced 로 표시된다', () => {
    const m = new Map<string, string>();
    const store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } };
    expect(clientMode('?paywall=fake', store)).toEqual({ mode: 'fake', forced: true });
    expect(clientMode('', store)).toEqual({ mode: 'fake', forced: true });
    expect(clientMode('?paywall=off', store)).toEqual({ mode: 'off', forced: true });
    expect(clientMode('', null)).toEqual({ mode: 'off', forced: false });
    expect(clientVariantOverride('?price=low')).toBe('ab_low');
    expect(clientVariantOverride('')).toBeNull();
  });
});

describe('조사', () => {
  it('받침에 맞춘다', () => {
    expect(objParticle('종합 사주 풀이')).toBe('를');
    expect(objParticle('연애운')).toBe('을');
    expect(objParticle('2027 신년운세')).toBe('를');
  });
});

describe('2027 정밀 풀이 가격 (2026-12-23 사용자 결정 1,000원)', () => {
  it('1,000원이고, 페이앱 최소 결제 1,000원 아래로 내려가지 않는다', () => {
    expect(priceOf('report2027', 'base')).toBe(1000);
    expect(priceOf('report2027', 'ab_low')).toBe(1000);
  });
});
