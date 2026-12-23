/**
 * pipeline.ts — 풀이 요청 처리 순서. IO 는 가짜로 넣고 "무엇을 어떤 순서로 불렀는지" 와 결과를 본다.
 * 원국 풀이·궁합·초대 수락이 이 흐름을 같이 쓰므로, 환불·킬스위치 규칙이 바뀌면 여기서 걸린다.
 */
import { describe, it, expect } from 'vitest';
import { parseSections, runPaidReading, generateSections, type PaidReadingDeps } from '../pipeline';
import { readingCacheKey, NATAL_FEATURES, COMPAT_FEATURE, sectionsPromptBlock } from '../features';
import { SECTION_TITLES, COMPAT_SECTION_TITLES } from '../sections';
import { SAJU_ERROR } from '../error-copy';

type Sec = { label?: string; title: string; body: string };
const RAW = JSON.stringify([{ label: '[총평]', title: 't', body: 'b' }]);

function fake(over: Partial<PaidReadingDeps<Sec, { via: string }>> = {}, opts: { cached?: string | null; charge?: 'credit' | 'daily' | 'none' | 'limit'; cap?: boolean; llmFails?: boolean; llmRaw?: string } = {}) {
  const calls: string[] = [];
  const store = new Map<string, string>();
  if (opts.cached) store.set('k', opts.cached);
  const deps: PaidReadingDeps<Sec, { via: string }> = {
    refresh: false, cacheKey: 'k', cacheTtl: 60,
    cacheGet: async (k) => { calls.push('cacheGet'); return store.get(k) ?? null; },
    cacheSet: async (k, v, ttl) => { calls.push(`cacheSet:${ttl ?? '-'}`); store.set(k, v); },
    cacheDel: async (k) => { calls.push('cacheDel'); store.delete(k); },
    loadSeen: async () => { calls.push('loadSeen'); return null; },
    onSeen: async () => { calls.push('onSeen'); },
    seenCredit: () => ({ via: 'seen' }),
    charge: async () => {
      calls.push('charge');
      const c = opts.charge ?? 'credit';
      if (c === 'none') return { ok: false, balance: 0, earn: ['x'] };
      if (c === 'limit') return { ok: false, reason: 'daily_limit', balance: 0, earn: [] };
      return { ok: true, credit: { via: c }, refundable: c === 'credit' };
    },
    creditMessage: '잔액 없음',
    refund: async () => { calls.push('refund'); },
    reserveLLM: async () => { calls.push('reserve'); return opts.cap ? 'cap' : 'ok'; },
    releaseLLM: async () => { calls.push('release'); },
    callLLM: async () => { calls.push('llm'); if (opts.llmFails) throw new Error('boom'); return opts.llmRaw ?? RAW; },
    parse: parseSections,
    save: async () => { calls.push('save'); return 'rid'; },
    rewardReferrer: () => { calls.push('reward'); },
    ...over,
  };
  return { deps, calls, store };
}

describe('parseSections', () => {
  it('대괄호 라벨을 벗기고 빈 섹션은 버린다', () => {
    const out = parseSections(JSON.stringify([{ label: '[총평]', title: 1, body: 'x' }, { title: '', body: '' }]));
    expect(out).toEqual([{ label: '총평', title: '1', body: 'x' }]);
  });
  it('섹션이 하나도 없으면 throw', () => {
    expect(() => parseSections('[]')).toThrow();
  });
});

describe('runPaidReading — 같은 풀이 두 번 쓰지 않기', () => {
  it('이미 쓰는 중이면 크레딧·AI 없이 409 generating', async () => {
    const { deps, calls } = fake({ claim: async () => { calls.push('claim'); return false; }, release: async () => { calls.push('unlock'); } });
    const r = await runPaidReading(deps);
    expect(r.ok).toBe(false);
    if (!r.ok) { expect(r.status).toBe(409); expect(r.body.error).toBe('generating'); }
    expect(calls).toEqual(['loadSeen', 'claim']);
  });
  it('잡으면 저장까지 한 뒤에 푼다', async () => {
    const { deps, calls } = fake({ claim: async () => { calls.push('claim'); return true; }, release: async () => { calls.push('unlock'); } });
    const r = await runPaidReading(deps);
    expect(r.ok).toBe(true);
    expect(calls.indexOf('claim')).toBeLessThan(calls.indexOf('charge'));
    expect(calls.indexOf('save')).toBeLessThan(calls.indexOf('unlock'));
    expect(calls[calls.length - 1]).toBe('unlock');
  });
  it('AI 가 실패해도 푼다', async () => {
    const { deps, calls } = fake({ claim: async () => true, release: async () => { calls.push('unlock'); } }, { llmFails: true });
    const r = await runPaidReading(deps);
    expect(r.ok).toBe(false);
    expect(calls).toContain('unlock');
  });
  it('이미 본 풀이면 잡지 않는다', async () => {
    const { deps, calls } = fake({ loadSeen: async () => ({ id: 'old', sections: [{ title: 'a', body: 'b' }] }), claim: async () => { calls.push('claim'); return false; } });
    const r = await runPaidReading(deps);
    expect(r.ok).toBe(true);
    expect(calls).not.toContain('claim');
  });
});

describe('runPaidReading', () => {
  it('이미 본 풀이는 크레딧 없이 바로 돌려준다', async () => {
    const { deps, calls } = fake({ loadSeen: async () => ({ id: 'old', sections: [{ title: 'a', body: 'b' }] }), onSeen: async () => { calls.push('onSeen'); } });
    const r = await runPaidReading(deps);
    expect(r).toEqual({ ok: true, sections: [{ title: 'a', body: 'b' }], cached: true, readingId: 'old', credit: { via: 'seen' } });
    expect(calls).toEqual(['onSeen']);
  });

  it('refresh 면 이미 본 풀이·캐시를 건너뛰고 새로 만든다', async () => {
    const { deps, calls } = fake({ refresh: true }, { cached: RAW });
    const r = await runPaidReading(deps);
    expect(r.ok && r.cached).toBe(false);
    expect(calls).toEqual(['charge', 'reserve', 'llm', 'cacheSet:60', 'save', 'reward']);
  });

  it('일일 한도 429, 잔액 0 은 402 + 기능별 문구', async () => {
    const limit = await runPaidReading(fake({}, { charge: 'limit' }).deps);
    expect(limit).toMatchObject({ ok: false, status: 429, body: { error: 'daily_limit' } });
    const none = await runPaidReading(fake({}, { charge: 'none' }).deps);
    expect(none).toEqual({ ok: false, status: 402, body: { error: 'credit', message: '잔액 없음', balance: 0, earn: ['x'] } });
  });

  it('Redis 에 있으면 LLM 없이 저장만', async () => {
    const { deps, calls } = fake({}, { cached: RAW });
    const r = await runPaidReading(deps);
    expect(r).toMatchObject({ ok: true, cached: true, readingId: 'rid', credit: { via: 'credit' } });
    expect(calls).toEqual(['loadSeen', 'charge', 'cacheGet', 'save', 'reward']);
  });

  it('손상된 캐시는 지우고 새로 만든다', async () => {
    const { deps, calls } = fake({}, { cached: 'not json' });
    const r = await runPaidReading(deps);
    expect(r.ok).toBe(true);
    expect(calls).toEqual(['loadSeen', 'charge', 'cacheGet', 'cacheDel', 'reserve', 'llm', 'cacheSet:60', 'save', 'reward']);
  });

  it('월 한도: 깎은 크레딧만 되돌리고 503', async () => {
    const credit = fake({}, { cap: true });
    expect(await runPaidReading(credit.deps)).toMatchObject({ ok: false, status: 503, body: { error: 'monthly_cap' } });
    expect(credit.calls).toContain('refund');
    const daily = fake({}, { cap: true, charge: 'daily' });
    await runPaidReading(daily.deps);
    expect(daily.calls.includes('refund')).toBe(false);
  });

  it('LLM 실패: 예약 해제 → 환불 → 502', async () => {
    const { deps, calls } = fake({}, { llmFails: true });
    expect(await runPaidReading(deps)).toEqual({ ok: false, status: 502, body: { error: SAJU_ERROR.aiFailed } });
    expect(calls.slice(-3)).toEqual(['llm', 'release', 'refund']);
  });

  it('파싱 실패: 환불하고 원문과 함께 502, 캐시에 넣지 않는다', async () => {
    const { deps, calls, store } = fake({}, { llmRaw: 'garbage' });
    expect(await runPaidReading(deps)).toEqual({ ok: false, status: 502, body: { error: SAJU_ERROR.aiFailed } });
    expect(calls.slice(-2)).toEqual(['llm', 'refund']);
    expect(store.has('k')).toBe(false);
  });

  it('킬스위치 자체 오류는 환불 후 그대로 던진다', async () => {
    const { deps, calls } = fake({ reserveLLM: async () => { throw new Error('redis down'); } });
    let thrown = false;
    try { await runPaidReading(deps); } catch { thrown = true; }
    expect(thrown).toBe(true);
    expect(calls).toContain('refund');
  });
});

describe('generateSections (초대 수락)', () => {
  it('onFail 이 없어도 동작한다', async () => {
    const { deps } = fake({}, { cap: true });
    const r = await generateSections({ ...deps, useCache: true });
    expect(r).toMatchObject({ ok: false, status: 503 });
  });
});

describe('features 레지스트리', () => {
  it('화면 섹션 라벨 = 프롬프트 섹션 라벨', () => {
    for (const t of ['full', 'today', 'love', 'career'] as const) {
      const block = sectionsPromptBlock(NATAL_FEATURES[t].sections, NATAL_FEATURES[t].preamble);
      for (const label of SECTION_TITLES[t]) expect(block.includes(`[${label}] `)).toBe(true);
    }
    expect(COMPAT_SECTION_TITLES).toEqual(COMPAT_FEATURE.sections.map(s => s.label));
  });

  it('캐시 키 범위: 연도는 KST 기준, 오늘은 KST 날짜', () => {
    // 2027-01-01 00:30 KST = 2026-12-31 15:30 UTC
    const now = new Date(Date.UTC(2026, 11, 31, 15, 30));
    expect(readingCacheKey('K', NATAL_FEATURES.full, { now })).toBe('K:y2027');
    expect(readingCacheKey('K', NATAL_FEATURES.today, { now })).toBe('K:20270101');
    expect(readingCacheKey('K', NATAL_FEATURES.love, { now, concern: '이직' })).toBe(`K:y2027:q${Buffer.from('이직').toString('base64').slice(0, 12)}`);
  });
});
