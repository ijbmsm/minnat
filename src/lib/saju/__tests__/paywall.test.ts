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
    expect(Object.keys(PRODUCTS).sort()).toEqual(['full', 'report2027', 'trio']);
    for (const id of Object.keys(PRODUCTS) as (keyof typeof PRODUCTS)[]) {
      expect(priceOf(id)).toBe(1000);
      expect(priceOf(id)).toBeGreaterThanOrEqual(1000);
    }
    expect(PRODUCTS.report2027.name).toBe('2027 새해 운세');
  });
  it('종합 풀이는 종합 상품이, 연애·직업·궁합은 묶음 하나가 연다', () => {
    expect(PRODUCT_FOR).toEqual({ full: 'full', love: 'trio', career: 'trio', compat: 'trio' });
    expect(PRODUCTS.trio.unlocks.sort()).toEqual(['career', 'compat', 'love']);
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
      expect(lockPlan(t, secs(SECTION_TITLES[t]), new Set(['trio']), ALL).every(p => p === null)).toBe(true);
      // 다른 상품을 가졌다고 열리지 않는다
      expect(lockPlan(t, secs(SECTION_TITLES[t]), new Set(['full']), ALL).filter(p => p === 'trio').length).toBe(5); // 네 편 + 끝의 해볼 것
    }
    expect(lockPlan('compat', secs(COMPAT_SECTION_TITLES), new Set(['trio']), ALL).every(p => p === null)).toBe(true);
  });
  it('라벨 없는 옛 저장분은 앞에서부터 센다', () => {
    expect(lockPlan('career', [{}, {}, {}], new Set(), ALL)).toEqual([null, 'trio', 'trio']);
  });
});

describe('서버가 잠긴 편의 본문을 뺀다 (2026-12-24 유료 전환)', () => {
  const full = (labels: string[]): { label: string; title: string; body: string; locked?: boolean }[] => labels.map(label => ({ label, title: `${label} 제목`, body: `${label} 본문` }));
  it('종합·연애·직업·궁합을 판다. 오늘의 사주는 팔지 않는다', () => {
    expect([...SOLD_READINGS].sort()).toEqual(['career', 'compat', 'full', 'love']);
    expect(soldProducts().map(p => p.id).sort()).toEqual(['full', 'report2027', 'trio']);
  });
  it('사지 않은 사람: 무료 편만 본문이 있고, 잠긴 편은 라벨·제목만 남는다', () => {
    const out = veilSections('love', full(SECTION_TITLES.love), false);
    expect(out.filter(x => !x.locked).map(x => x.label)).toEqual(FREE_LABELS.love);
    for (const x of out.filter(y => y.locked)) { expect(x.body).toBe(''); expect(x.title).not.toBe(''); }
    expect(JSON.stringify(out)).not.toContain('인연 본문');
    expect(lockedPlan('love', out).filter(p => p === 'trio')).toHaveLength(5);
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
    for (const p of ['full', 'trio', 'report2027']) {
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

// 2026-12-25 사용자: "유승민 계정은 일단 돈 안 받게" — 운영자 계정은 환경변수로만 정하고, 그 계정에는 잠금이 없다
import { readingOpenFor } from '../paywall/entitle';
import { afterEach, vi } from 'vitest';

describe('운영자 계정은 결제 없이 열린다', () => {
  const me = { year: 2000, month: 1, day: 1, hour: null, minute: 0, sex: 'male', longitudeE: 127 };
  afterEach(() => { vi.unstubAllEnvs(); });

  it('SAJU_ADMIN_USER_ID 에 든 계정이면 파는 풀이가 전부 열린다 (DB 를 보지 않는다)', async () => {
    vi.stubEnv('SAJU_ADMIN_USER_ID', 'admin-1, admin-2');
    for (const r of ['full', 'love', 'career', 'compat']) expect(await readingOpenFor('admin-2', r, me)).toBe(true);
  });

  it('로그인하지 않았거나 설정이 비어 있으면 열리지 않는다', async () => {
    vi.stubEnv('SAJU_ADMIN_USER_ID', 'admin-1');
    expect(await readingOpenFor(null, 'full', me)).toBe(false);
    vi.stubEnv('SAJU_ADMIN_USER_ID', '');
    vi.stubEnv('SUPABASE_SERVICE_KEY', '');
    // 설정이 없으면 아무도 운영자가 아니다 — 구매 기록을 보러 가고, 확인하지 못하면 잠근 채로 둔다
    expect(await readingOpenFor('', 'full', me)).toBe(false);
  });
});

// 2026-12-25 사용자: 첫 화면 카드에 "연애운 1,000원" — "왜 아직도 연애운 따로 빠져??"
import { priceTag } from '../paywall/catalog';
import * as nodeFs from 'fs';
const globSync = (nodeFs as unknown as { globSync: (p: string) => string[] }).globSync;

describe('값 꼬리표 — 묶음 풀이는 묶음이라고 적는다', () => {
  it('연애·직업·궁합은 값만 적지 않고 묶음 글자가 붙는다', () => {
    for (const r of ['love', 'career', 'compat']) {
      expect(priceTag(r).label).toBe('연애·직업·궁합 3종 1,000원');
      expect(priceTag(r, { short: true }).label).toBe('3종 묶음 1,000원');
    }
    expect(priceTag('full')).toEqual({ price: 1000 });
    expect(priceTag('today')).toEqual({ price: null });
  });

  it('화면에서 묶음 풀이의 값을 readingPrice 로 바로 붙이지 않는다 (priceTag 를 쓴다)', () => {
    const hits: string[] = [];
    for (const f of [...globSync('src/components/saju-*.tsx'), ...globSync('src/app/saju/**/*.tsx')]) {
      readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
        if (/readingPrice\(\s*['"](love|career|compat)['"]\s*\)/.test(l) || /readingPrice\(\s*(t|featured|l)\.(id|kind)\s*\)/.test(l)) hits.push(`${f}:${i + 1}`);
      });
    }
    expect(hits).toEqual([]);
  });
});
