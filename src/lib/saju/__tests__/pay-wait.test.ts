import { afterEach, describe, expect, it, vi } from 'vitest';
import { ORDER_RE, PAID_WAIT_TRIES, PAY_END_COPY, dropsOrder, waitForOrder, type PayEnd } from '../paywall/pay-wait';
import { veilSections, lockedPlan } from '../paywall/catalog';

type Step = { status?: number; json?: unknown } | 'cut';
function server(steps: Step[]) {
  let n = 0;
  vi.stubGlobal('fetch', vi.fn(async () => {
    const s = steps[Math.min(n++, steps.length - 1)];
    if (s === 'cut') throw new TypeError('x');
    return new Response(JSON.stringify(s.json ?? {}), { status: s.status ?? 200 });
  }));
  return () => n;
}
afterEach(() => vi.unstubAllGlobals());
const go = (alive = () => true) => waitForOrder('o', { alive, sleep: async () => {} });
const st = (status: string) => ({ json: { status, product: 'full' } });

describe('결제 확인 기다리기', () => {
  it('확인될 때까지 묻고, 끊김과 서버 오류는 넘긴다', async () => {
    const n = server([st('pending'), 'cut', { status: 500 }, { status: 429 }, st('paid')]);
    expect(await go()).toEqual({ end: 'paid', product: 'full' });
    expect(n()).toBe(5);
  });
  it.each([[st('canceled'), 'canceled'], [st('failed'), 'canceled'], [st('refunded'), 'refunded'], [{ status: 401 }, 'login'], [{ status: 404 }, 'missing'], [st('pending'), 'late']] as [Step, PayEnd][])('%j → %s', async (s, end) => {
    const n = server([s]);
    expect((await go())?.end).toBe(end);
    expect(n()).toBe(end === 'late' ? PAID_WAIT_TRIES : 1);
  });
  it('화면을 떠나면 멈춘다', async () => { server([st('pending')]); expect(await go(() => false)).toBeNull(); });
  it('로그인이 풀렸거나 늦어지면 주문 번호를 남긴다', () => {
    expect((['paid', 'canceled', 'refunded', 'login', 'missing', 'late'] as PayEnd[]).filter(e => !dropsOrder(e))).toEqual(['login', 'late']);
  });
  it('끝나지 않은 까닭마다 안내가 있다', () => { for (const t of Object.values(PAY_END_COPY)) expect(t.length).toBeGreaterThan(10); });
  it('파는 상품 넷의 주문 번호를 모두 안다', () => {
    for (const p of ['full', 'duo', 'compat', 'report2027']) expect(ORDER_RE.test(`sj_${p}_abc1_0123456789ab`)).toBe(true);
  });
});

describe('산 사람의 덜 쓰인 풀이', () => {
  it('다시 잠그지 않고 "쓰는 중" 으로 준다 — 결제 직후 글쓰기가 실패하고 새로고침해도', () => {
    const secs = [{ label: '총평', title: 'a', body: '글' }, { label: '약점', title: 'b', body: '' }];
    const out = veilSections('full', secs, true) as (typeof secs[number] & { pending?: boolean; locked?: boolean })[];
    expect(out[1].pending).toBe(true);
    expect(lockedPlan('full', out).every(x => x === null)).toBe(true);
  });
});
