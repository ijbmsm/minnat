import { describe, it, expect } from 'vitest';
import { weeklyNumbers, weekStartMs, isSale, sourceName, type EventRow, type PurchaseRow } from '../weekly-numbers';

const ev = (event: string, at: string, visitor: string | null, path = '/saju', extra: Partial<EventRow> = {}): EventRow =>
  ({ event, path, visitor_id: visitor, source: null, referrer: null, created_at: at, ...extra });
const buy = (over: Partial<PurchaseRow> = {}): PurchaseRow =>
  ({ provider: 'payapp', product: 'full', amount: 1000, status: 'paid', paid_at: '2026-12-23T03:00:00Z', user_id: 'u1', ...over });

// 2026-12-27 은 일요일. 그 주는 12-21(월) ~ 12-27(일).
const NOW = new Date('2026-12-27T03:00:00Z');

describe('한 주의 경계 (한국 시간 월요일 0시)', () => {
  it('일요일 밤 11시 59분(KST)은 그 주, 월요일 0시(KST)는 다음 주', () => {
    const sun = weekStartMs(new Date('2026-12-27T14:59:00Z')); // KST 일 23:59
    const mon = weekStartMs(new Date('2026-12-27T15:00:00Z')); // KST 월 00:00
    expect(new Date(sun).toISOString()).toBe('2026-12-20T15:00:00.000Z'); // 12-21 00:00 KST
    expect(new Date(mon).toISOString()).toBe('2026-12-27T15:00:00.000Z'); // 12-28 00:00 KST
  });
});

describe('주간 숫자', () => {
  it('사람 수는 브라우저마다 한 번만 센다', () => {
    const r = weeklyNumbers([
      ev('page_view', '2026-12-22T01:00:00Z', 'a'), ev('page_view', '2026-12-23T01:00:00Z', 'a'),
      ev('page_view', '2026-12-23T01:00:00Z', 'b', '/politics'),
      ev('saju_form_submit', '2026-12-23T01:00:00Z', 'a'), ev('saju_form_submit', '2026-12-23T02:00:00Z', 'a'),
      ev('saju_result_view', '2026-12-23T02:00:00Z', 'a'), ev('saju_lock_view', '2026-12-23T02:00:00Z', 'a'),
      ev('saju_checkout_view', '2026-12-23T02:00:00Z', 'a'),
      ev('page_view', '2026-12-23T01:00:00Z', null),
    ], [], NOW);
    expect(r.weeks).toHaveLength(8);
    expect(r.weeks[0]).toMatchObject({ start: '2026-12-21', label: '12.21~12.27', visitors: 2, sajuVisitors: 1, formSubmit: 1, resultView: 1, lockView: 1, checkoutView: 1, paid: 0 });
  });

  it('지난주 방문은 지난주 줄에, 여덟 주보다 오래된 것은 버린다', () => {
    const r = weeklyNumbers([ev('page_view', '2026-12-15T01:00:00Z', 'a'), ev('page_view', '2026-10-01T01:00:00Z', 'z')], [], NOW);
    expect(r.weeks[1]).toMatchObject({ start: '2026-12-14', visitors: 1 });
    expect(r.weeks.reduce((s, w) => s + w.visitors, 0)).toBe(1);
  });

  it('"/saju2" 같은 주소는 사주 방문으로 세지 않는다', () => {
    const r = weeklyNumbers([ev('page_view', '2026-12-22T01:00:00Z', 'a', '/saju2'), ev('page_view', '2026-12-22T01:00:00Z', 'b', '/saju/2027')], [], NOW);
    expect(r.weeks[0].sajuVisitors).toBe(1);
  });

  it('운영자 0원 열기·초대 무료·환불·결제 전 주문은 결제가 아니다', () => {
    expect(isSale(buy())).toBe(true);
    expect(isSale(buy({ provider: 'admin', amount: 0 }))).toBe(false);
    expect(isSale(buy({ provider: 'invite', amount: 0, product: 'compat_invite' }))).toBe(false);
    expect(isSale(buy({ status: 'refunded' }))).toBe(false);
    expect(isSale(buy({ status: 'pending', paid_at: null }))).toBe(false);
  });

  it('결제는 paid_at 의 주에 세고, 50건 기준에서는 운영자 계정의 결제를 뺀다', () => {
    const r = weeklyNumbers([], [
      buy(), buy({ product: 'duo', user_id: 'u2' }), buy({ user_id: 'op' }),
      buy({ paid_at: '2026-12-16T03:00:00Z', product: 'report2027', user_id: null }),
      buy({ provider: 'admin', amount: 0, user_id: 'op' }),
    ], NOW, { adminIds: ['op'] });
    expect(r.weeks[0]).toMatchObject({ paid: 3, revenue: 3000 });
    expect(r.weeks[1]).toMatchObject({ paid: 1, revenue: 1000 });
    expect(r).toMatchObject({ totalPaid: 4, totalRevenue: 4000, operatorPaid: 1, countedForGoal: 3 });
    expect(r.products[0]).toEqual({ product: 'full', paid: 2, revenue: 2000 });
  });

  it('들어온 길: 표식이 먼저, 없으면 참조 도메인, 없으면 직접 — 최근 4주의 사주 방문자만', () => {
    expect(sourceName({ source: 'threads', referrer: 'google.com' })).toBe('threads');
    expect(sourceName({ source: null, referrer: 'google.com' })).toBe('google.com');
    expect(sourceName({ source: null, referrer: null })).toBe('직접 들어옴');
    const r = weeklyNumbers([
      ev('page_view', '2026-12-22T01:00:00Z', 'a', '/saju', { source: 'threads' }),
      ev('page_view', '2026-12-22T02:00:00Z', 'b', '/saju/2027', { source: 'threads' }),
      ev('page_view', '2026-12-22T02:00:00Z', 'c', '/saju', { referrer: 'google.com' }),
      ev('page_view', '2026-12-22T02:00:00Z', 'd', '/politics', { source: 'kakao' }),
      ev('page_view', '2026-11-10T02:00:00Z', 'e', '/saju', { source: 'old' }),
    ], [], NOW);
    expect(r.sources).toEqual([{ name: 'threads', visitors: 2 }, { name: 'google.com', visitors: 1 }]);
  });
});
