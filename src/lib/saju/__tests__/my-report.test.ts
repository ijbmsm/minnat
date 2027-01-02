import { beforeEach, describe, expect, it, vi } from 'vitest';

/** 주문 장부·잠깐 저장·AI 를 흉내 낸 것 — 운영 DB 에는 닿지 않는다 */
const h = vi.hoisted(() => ({
  rows: new Map<string, Record<string, unknown>>(), kv: new Map<string, string>(), taken: new Map<string, number>(),
  writes: 0, failWrites: 0, kvOk: true, dbDown: false,
}));
vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: () => ({
    from: () => {
      const eqs: [string, unknown][] = []; let patch: Record<string, unknown> | null = null;
      const hit = () => [...h.rows.values()].filter(r => eqs.every(([k, v]) => (r[k] ?? null) === v));
      const q = {
        select: () => q, update: (v: Record<string, unknown>) => { patch = v; return q; },
        eq: (k: string, v: unknown) => { eqs.push([k, v]); return q; }, is: (k: string, v: unknown) => { eqs.push([k, v]); return q; },
        maybeSingle: async () => (h.dbDown ? { data: null, error: { message: 'down' } } : { data: hit()[0] ?? null, error: null }),
        then: (ok: (v: unknown) => void) => { if (patch) hit().forEach(r => Object.assign(r, patch)); ok({ error: null }); },
      };
      return q;
    },
  }),
}));
vi.mock('@/lib/pg-kv', () => ({
  kvGet: async (k: string) => h.kv.get(k) ?? null,
  kvSet: async (k: string, v: string) => { if (h.kvOk) h.kv.set(k, v); return h.kvOk; },
  kvDel: async (k: string) => { h.kv.delete(k); },
  rateTake: async (k: string, n: number) => { const c = (h.taken.get(k) ?? 0) + 1; h.taken.set(k, c); return c <= n; },
}));
vi.mock('../report2027-server', () => ({
  generateReport2027: async () => { h.writes++; await new Promise(r => setTimeout(r, 5)); if (h.failWrites-- > 0) throw new Error('ai'); return { data: { d: 1 }, text: { headline: { t: '글' } }, dropped: [], quality: {} }; },
  report2027Chart: () => ({ c: 1 }), reportDataFor: () => ({ d: 1 }),
}));

import { keyOfOrder, myHref, opensAlone, orderOfKey, isPrivatePath } from '../my-report';
import { keepInput, myReport, readyOwned, saveToAccount, writeForOrder, type KeptInput } from '../my-report-server';
import { forgetOrder, listOrders, markPaid, paidFor, rememberOrder } from '../my-orders';
import { newOrderId } from '../paywall/adapter';
import { ORDER_RE } from '../paywall/pay-wait';
import { safeNext } from '@/lib/login';

const input = { person: { year: 1990, month: 1, day: 1, hour: null, minute: 0, sex: 'female', longitudeE: 127, dayBoundaryRule: 'midnight' }, situation: null, love: null } as KeptInput;
const order = (v: Record<string, unknown> = {}) => { const id = newOrderId('report2027'); h.rows.set(id, { order_id: id, product: 'report2027', status: 'paid', user_id: null, report: null, ...v }); return { id, k: keyOfOrder(id)! }; };
const OLD = 'sj_report2027_mabcdef1_0123456789ab';

beforeEach(() => { h.rows.clear(); h.kv.clear(); h.taken.clear(); h.writes = 0; h.failWrites = 0; h.kvOk = true; h.dbDown = false; });

describe('산 풀이의 주소', () => {
  it('새 주문은 128비트라 주소만으로 열리고, 결제 통보가 알아보는 모양이다', () => {
    const id = newOrderId('report2027');
    expect(id).toMatch(ORDER_RE);
    expect(orderOfKey(keyOfOrder(id))).toBe(id);
    expect(opensAlone(keyOfOrder(id)!)).toBe(true);
    expect(newOrderId('full')).toMatch(ORDER_RE);
    expect(keyOfOrder(newOrderId('full'))).toBeNull();
  });
  it('엉뚱한 열쇠는 주문으로 바뀌지 않는다', () => { for (const k of ['', 'x', '../a', null, 3, 'abcdefg-zz']) expect(orderOfKey(k)).toBeNull(); });
  it('로그인을 다녀와도 그 주소로 돌아온다', () => {
    const { k } = order();
    expect(safeNext(myHref(k, true))).toBe(myHref(k, true));
    expect(isPrivatePath(myHref(k))).toBe(true);
    expect(isPrivatePath('/saju/2027/report')).toBe(false);
  });
});

describe('산 풀이를 쓰고 연다', () => {
  it('결제되면 한 번 쓰고, 맡아 둔 생일을 지운다', async () => {
    const { id, k } = order(); await keepInput(id, input);
    expect((await myReport(k, null)).state).toBe('writing');
    await Promise.all([writeForOrder(id), writeForOrder(id), writeForOrder(id)]);
    expect(h.writes).toBe(1);
    expect([...h.kv.keys()].filter(x => x.includes('input'))).toEqual([]);
    const r = await myReport(k, null);
    expect(r).toMatchObject({ state: 'ready', owner: 'none', text: { headline: { t: '글' } } });
    expect(r.text).not.toHaveProperty('ctx');
    await writeForOrder(id); expect(h.writes).toBe(1);
  });
  it('결제 전·취소·환불이면 쓰지도 열지도 않는다', async () => {
    for (const [status, state] of [['pending', 'pending'], ['cancelled', 'canceled'], ['refunded', 'refunded']]) {
      const { id, k } = order({ status, report: { ctx: { data: {} } } }); await keepInput(id, input); await writeForOrder(id);
      const r = await myReport(k, null);
      expect(r.state).toBe(state); expect(r.text).toBeUndefined();
    }
    expect(h.writes).toBe(0);
  });
  it('한 번 실패하면 그 자리에서 다시 쓴다', async () => { const { id, k } = order(); await keepInput(id, input); h.failWrites = 1; await writeForOrder(id); expect((await myReport(k, null)).state).toBe('ready'); });
  it('쓸 재료가 없으면 끝없이 기다리게 하지 않는다', async () => { const { id, k } = order(); await writeForOrder(id); expect((await myReport(k, null)).state).toBe('failed'); });
  it('장부를 못 읽은 것을 없는 풀이라고 말하지 않는다', async () => { const { k } = order(); h.dbDown = true; await expect(myReport(k, null)).rejects.toThrow(); });
  it('재료를 못 맡으면 false — 결제를 열지 않는다', async () => { h.kvOk = false; expect(await keepInput('x', input)).toBe(false); });
});

describe('누구에게 열리나', () => {
  const report = { headline: { t: '글' }, ctx: { data: {}, chart: {} } };
  it('예전 주문은 산 계정에만 열린다', async () => {
    h.rows.set(OLD, { order_id: OLD, product: 'report2027', status: 'paid', user_id: 'a', report });
    const k = keyOfOrder(OLD)!;
    expect(await myReport(k, null)).toEqual({ state: 'login' });
    expect(await myReport(k, 'b')).toEqual({ state: 'missing' });
    expect((await myReport(k, 'a')).state).toBe('ready');
  });
  it('계정에 저장해도 주소로 계속 열리고, 남이 가로채지 못한다', async () => {
    const { k } = order({ report });
    await saveToAccount(k, 'a'); expect((await myReport(k, 'a')).owner).toBe('mine');
    await saveToAccount(k, 'b'); expect(await myReport(k, 'b')).toMatchObject({ state: 'ready', owner: 'other' });
    expect((await myReport(k, null)).state).toBe('ready');
  });
  it('결제 안 된 주문은 저장되지 않는다', async () => { const { id, k } = order({ status: 'pending' }); await saveToAccount(k, 'a'); expect(h.rows.get(id)!.user_id).toBeNull(); });
  it('실패했던 주문도 산 사람이 생일을 다시 넣으면 쓴다', async () => {
    const { id, k } = order({ user_id: 'a' }); await writeForOrder(id); h.taken.clear();
    await readyOwned(id, input); await writeForOrder(id); expect((await myReport(k, 'a')).state).toBe('ready');
  });
});

describe('이 기기의 목록', () => {
  const box = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
  it('결제된 것만 산 것으로 치고, 결제 성공은 한 번만 센다', () => {
    const s = box(), { k } = order(); rememberOrder({ k, who: 'w', label: 'l' }, s);
    expect(paidFor('w', s)).toBeNull(); expect(markPaid(k, s)).toBe(true); expect(markPaid(k, s)).toBe(false);
    expect(paidFor('w', s)?.k).toBe(k); expect(paidFor('다른 사람', s)).toBeNull(); forgetOrder(k, s); expect(listOrders(s)).toEqual([]);
  });
  it('안 산 주문은 이틀 뒤 사라지고, 산 것은 남는다. 깨진 값은 버린다', () => {
    const s = box(), a = order().k, b = order().k; rememberOrder({ k: a, who: 'a', label: '' }, s, 0); rememberOrder({ k: b, who: 'b', label: '' }, s, 0);
    s.setItem('saju:my-orders', JSON.stringify([...JSON.parse(s.getItem('saju:my-orders')!).map((o: { k: string }) => ({ ...o, paid: o.k === a })), { k: 'x' }]));
    expect(listOrders(s, 3 * 86400_000).map(o => o.k)).toEqual([a]);
    s.setItem('saju:my-orders', '{'); expect(listOrders(s)).toEqual([]);
  });
});
