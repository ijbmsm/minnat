import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { lockPlan, lockedPlan, veilSections, soldProducts, priceOf, PRODUCTS, PRODUCT_FOR, SOLD_READINGS, FREE_LABELS, won, objParticle } from '../paywall/catalog';
import { checkFeedback } from '../paywall/payapp';
import { SECTION_TITLES, COMPAT_SECTION_TITLES } from '../sections';

const secs = (labels: string[]) => labels.map(label => ({ label, title: `${label} 제목` }));
const ALL = ['full', 'love', 'career', 'compat'] as const;

describe('사주 상품표 (2026-12-24 사용자 결정)', () => {
  it('상품은 셋, 전부 1,000원 — 페이앱 최소 결제 금액 아래로 내려가지 않는다', () => {
    expect(Object.keys(PRODUCTS).sort()).toEqual(['compat', 'duo', 'full', 'report2027']);
    for (const id of Object.keys(PRODUCTS) as (keyof typeof PRODUCTS)[]) {
      expect(priceOf(id)).toBe(1000);
      expect(priceOf(id)).toBeGreaterThanOrEqual(1000);
    }
    expect(PRODUCTS.report2027.name).toBe('2027 새해 운세');
  });
  it('종합 풀이는 종합 상품이, 연애·직업·궁합은 묶음 하나가 연다', () => {
    expect(PRODUCT_FOR).toEqual({ full: 'full', love: 'duo', career: 'duo', compat: 'compat' });
    expect(PRODUCTS.duo.unlocks.sort()).toEqual(['career', 'love']);
    expect(PRODUCTS.compat.unlocks).toEqual(['compat']);
  });
  it('무료 라벨은 실제 섹션 라벨에 있다 (라벨이 바뀌면 여기서 걸린다)', () => {
    for (const t of ['full', 'love', 'career'] as const) {
      for (const l of FREE_LABELS[t]) expect(SECTION_TITLES[t]).toContain(l);
    }
    for (const l of FREE_LABELS.compat) expect(COMPAT_SECTION_TITLES).toContain(l);
  });
});

describe('잠금 판정', () => {
  it('팔지 않는 풀이는 전부 열린다 — 지금 코드가 무료로 짜여 있으면 무료', () => {
    for (const t of ALL) {
      if (SOLD_READINGS.includes(t)) continue;
      expect(lockPlan(t, secs(t === 'compat' ? COMPAT_SECTION_TITLES : SECTION_TITLES[t]), new Set()).every(p => p === null)).toBe(true);
    }
  });
  it('파는 풀이: 종합은 앞 3편만 열리고 나머지 7편이 잠긴다', () => {
    const plan = lockPlan('full', secs(SECTION_TITLES.full), new Set(), ALL);
    expect(plan.filter(p => p === null)).toHaveLength(3);
    expect(plan.filter(p => p === 'full')).toHaveLength(7);
  });
  it('산 사람에게는 다 열린다. 묶음은 연애·직업·궁합을 함께 연다', () => {
    expect(lockPlan('full', secs(SECTION_TITLES.full), new Set(['full']), ALL).every(p => p === null)).toBe(true);
    for (const t of ['love', 'career'] as const) {
      expect(lockPlan(t, secs(SECTION_TITLES[t]), new Set(['duo']), ALL).every(p => p === null)).toBe(true);
      // 다른 상품을 가졌다고 열리지 않는다
      expect(lockPlan(t, secs(SECTION_TITLES[t]), new Set(['full']), ALL).filter(p => p === 'duo').length).toBe(5); // 네 편 + 끝의 해볼 것
    }
    expect(lockPlan('compat', secs(COMPAT_SECTION_TITLES), new Set(['compat']), ALL).every(p => p === null)).toBe(true);
    // 연애·직업 묶음을 사도 궁합은 열리지 않는다 (2026-12-27 궁합 분리)
    expect(lockPlan('compat', secs(COMPAT_SECTION_TITLES), new Set(['duo']), ALL).some(p => p === 'compat')).toBe(true);
  });
  it('라벨 없는 옛 저장분은 앞에서부터 센다', () => {
    expect(lockPlan('career', [{}, {}, {}], new Set(), ALL)).toEqual([null, 'duo', 'duo']);
  });
});

describe('서버가 잠긴 편의 본문을 뺀다 (2026-12-24 유료 전환)', () => {
  const full = (labels: string[]): { label: string; title: string; body: string; locked?: boolean }[] => labels.map(label => ({ label, title: `${label} 제목`, body: `${label} 본문` }));
  it('종합·연애·직업·궁합을 판다. 오늘의 사주는 팔지 않는다', () => {
    expect([...SOLD_READINGS].sort()).toEqual(['career', 'compat', 'full', 'love']);
    expect(soldProducts().map(p => p.id).sort()).toEqual(['compat', 'duo', 'full', 'report2027']);
  });
  it('사지 않은 사람: 무료 편만 본문이 있고, 잠긴 편은 라벨·제목만 남는다', () => {
    const out = veilSections('love', full(SECTION_TITLES.love), false);
    expect(out.filter(x => !x.locked).map(x => x.label)).toEqual(FREE_LABELS.love);
    for (const x of out.filter(y => y.locked)) { expect(x.body).toBe(''); expect(x.title).not.toBe(''); }
    expect(JSON.stringify(out)).not.toContain('인연 본문');
    expect(lockedPlan('love', out).filter(p => p === 'duo')).toHaveLength(5);
  });
  it('산 사람·유료 전환 전에 받아 둔 사람(open)은 전부 그대로', () => {
    const src = full(SECTION_TITLES.full);
    expect(veilSections('full', src, true)).toBe(src);
  });
  it('오늘의 사주와 모르는 풀이 이름은 건드리지 않는다', () => {
    const src = full(['에너지', '집중', '주의']);
    expect(veilSections('today', src, false)).toBe(src);
    expect(veilSections('whatever', src, false)).toBe(src);
  });
  it('결제 통보: 종합·묶음 주문 번호도 받는다. 모르는 상품은 거절', () => {
    const cfg = { userid: 'u', linkkey: 'k', linkval: 'v' };
    const form = (id: string) => ({ userid: 'u', linkkey: 'k', linkval: 'v', var1: id, price: '1000', pay_state: '4', mul_no: '7' });
    for (const p of ['full', 'duo', 'compat', 'report2027']) {
      expect(checkFeedback(form(`sj_${p}_abc123_0123456789ab`), cfg, { amount: 1000 }).ok).toBe(true);
    }
    expect(checkFeedback(form('sj_other_abc123_0123456789ab'), cfg, { amount: 1000 }).reason).toBe('order_id');
  });
});

describe('스위치는 없다', () => {
  it('결제 모드 파일·가짜 결제 문·가격 A/B 가 남아 있지 않다', () => {
    const root = process.cwd();
    expect(existsSync(join(root, 'src/lib/saju/paywall/mode.ts'))).toBe(false);
    for (const f of ['src/lib/saju/paywall/catalog.ts', 'src/lib/saju/paywall/adapter.ts', 'src/components/saju-paywall.tsx', 'src/lib/saju/credits.ts', 'src/app/api/pay/payapp/order/route.ts']) {
      const src = readFileSync(join(root, f), 'utf8');
      expect(src).not.toMatch(/NEXT_PUBLIC_SAJU_PAYWALL|NEXT_PUBLIC_SAJU_PRICE_AB|NEXT_PUBLIC_REPORT2027_DOOR|process\.env\.SAJU_FREE_MODE|fakeDoor|abPrice/);
    }
  });
});

describe('조사', () => {
  it('받침에 맞춘다', () => {
    expect(objParticle('풀이')).toBe('를');
    expect(objParticle('연애운')).toBe('을');
    expect(won(1000)).toBe('1,000원');
  });
});

// 2026-12-25 사용자: 입구 둘 — 운영자 계정도 손님과 같은 잠금 화면을 보고, "운영자 계정으로 열기" 가 0원 주문을 남겨야 열린다
import { PAID_SINCE, isLegacyRow, legacyReadingFor, readingOpenFor } from '../paywall/entitle';
import { afterEach, vi } from 'vitest';

describe('운영자 계정도 저절로 열리지 않는다', () => {
  const me = { year: 2000, month: 1, day: 1, hour: null, minute: 0, sex: 'male', longitudeE: 127 };
  afterEach(() => { vi.unstubAllEnvs(); });

  it('SAJU_ADMIN_USER_ID 에 든 계정이어도 구매 기록이 없으면 잠겨 있다', async () => {
    vi.stubEnv('SAJU_ADMIN_USER_ID', 'admin-1, admin-2');
    vi.stubEnv('SUPABASE_SERVICE_KEY', '');
    // 구매 기록을 보러 가고, 확인하지 못하면 잠근 채로 둔다
    for (const r of ['full', 'love', 'career', 'compat']) expect(await readingOpenFor('admin-2', r, me)).toBe(false);
  });

  it('로그인하지 않았으면 열리지 않는다', async () => {
    vi.stubEnv('SAJU_ADMIN_USER_ID', 'admin-1');
    expect(await readingOpenFor(null, 'full', me)).toBe(false);
  });
});

// 2026-12-27 사용자: "이전에 받았던 본문이면 그냥 바로 떠야지 왜 로딩을 하면서 다시 쓰고 있어?"
// 유료 전환 전에 받아 둔 것은 "그 글" 이 열려 있다 — 새로 쓰는 글까지 무료가 되지는 않는다
describe('받아 둔 풀이는 그 글만 열린다', () => {
  it('전환 전에 저장된 줄만 예전 줄이다', () => {
    const t = new Date(PAID_SINCE).getTime();
    expect(isLegacyRow(new Date(t - 1000).toISOString())).toBe(true);
    expect(isLegacyRow(new Date(t).toISOString())).toBe(false);
    expect(isLegacyRow(new Date(t + 1000).toISOString())).toBe(false);
    expect(isLegacyRow(null)).toBe(false);
  });

  it('팔지 않는 풀이·로그인 없는 요청에는 받아 둔 글을 찾지 않는다', async () => {
    const me = { year: 2000, month: 1, day: 1, hour: null, minute: 0, sex: 'male', longitudeE: 127 };
    expect(await legacyReadingFor('u1', 'today', me, 'k')).toBeNull();
    expect(await legacyReadingFor(null, 'full', me, 'k')).toBeNull();
  });
});
