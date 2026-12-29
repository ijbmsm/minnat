import { describe, it, expect } from 'vitest';
import { FUNNEL_STEPS, sourceFunnels, type FunnelEvent, type FunnelPurchase } from '../source-funnel';

let t = Date.parse('2026-12-29T01:00:00Z');
const ev = (event: string, v: string, extra: Partial<FunnelEvent> = {}): FunnelEvent =>
  ({ event, path: '/saju/2027/report', visitor_id: v, source: 'meta_graph', referrer: null, country: 'KR', device: 'mobile', created_at: new Date((t += 20_000)).toISOString(), ...extra });
const buy = (v: string | null, over: Partial<FunnelPurchase> = {}): FunnelPurchase =>
  ({ provider: 'payapp', product: 'report2027', amount: 1000, status: 'paid', paid_at: '2026-12-29T03:00:00Z', user_id: 'u', visitor_id: v, ...over });
const idx = (k: string) => FUNNEL_STEPS.findIndex(s => s.key === k);

describe('들어온 길마다의 흐름', () => {
  it('단계마다 한 번이라도 한 사람을 센다 — 뒤로 갈수록 줄어든다', () => {
    const events = [
      ev('page_view', 'a'), ev('saju_form_start', 'a'), ev('saju_form_submit', 'a', { props: { ok: true } }), ev('saju_lock_view', 'a'),
      ev('saju_unlock_click', 'a'), ev('saju_login_prompt', 'a'), ev('saju_checkout_view', 'a'), ev('saju_pay_click', 'a'), ev('saju_graph_card_save', 'a'), ev('saju_paybox_view', 'a'), ev('saju_paybox_view', 'b'), ev('saju_today_from_report', 'b'),
      ev('page_view', 'b'), ev('saju_form_start', 'b'), ev('saju_form_submit', 'b', { props: { ok: false, missing: 'sex' } }),
      ev('page_view', 'c', { device: 'desktop' }),
    ];
    const [f] = sourceFunnels(events, [buy('a')]);
    expect(f.source).toBe('meta_graph');
    expect(f.steps).toEqual([3, 2, 2, 1, 1, 1, 1, 1]);
    expect(f.loginPrompt).toBe(1);
    expect(f.cardSave).toBe(1);
    expect(f.payboxView).toBe(2);
    expect(f.todayGo).toBe(1);
    expect(f.mobile).toBe(2);
    expect(f.stuck).toEqual({ birth: 0, sex: 1 });
  });

  it('앞 단계 없이 뒤 단계만 찍힌 사람은 뒤 단계에서 뺀다', () => {
    const [f] = sourceFunnels([ev('page_view', 'a'), ev('saju_checkout_view', 'a')], []);
    expect(f.steps[idx('visit')]).toBe(1);
    expect(f.steps[idx('checkout')]).toBe(0);
  });

  it('입력 시작·보기 누름 기록이 없던 때의 방문 — 결과를 봤으면 앞 두 단계도 지난 것으로 센다', () => {
    const [f] = sourceFunnels([ev('page_view', 'a'), ev('saju_lock_view', 'a')], []);
    expect(f.steps.slice(0, 4)).toEqual([1, 1, 1, 1]);
  });

  it('메타의 자동 접속과 표식 없는 방문은 세지 않는다. 운영자 0원 주문은 결제가 아니다', () => {
    const events = [
      ev('page_view', 'bot', { country: 'US' }),
      ev('page_view', 'direct', { source: null }),
      ev('page_view', 'a'), ev('saju_lock_view', 'a'), ev('saju_unlock_click', 'a'), ev('saju_checkout_view', 'a'), ev('saju_pay_click', 'a'),
    ];
    const fs = sourceFunnels(events, [buy('a', { provider: 'admin', amount: 0 })]);
    expect(fs).toHaveLength(1);
    expect(fs[0].steps[idx('visit')]).toBe(1);
    expect(fs[0].steps[idx('paid')]).toBe(0);
  });

  it('가장 많이 빠진 곳 — 앞 단계가 10명이 안 되면 말하지 않는다', () => {
    const few = sourceFunnels([ev('page_view', 'a'), ev('page_view', 'b')], [])[0];
    expect(few.worst).toBeNull();
    const many: FunnelEvent[] = [];
    for (let i = 0; i < 20; i++) many.push(ev('page_view', `v${i}`));
    for (let i = 0; i < 12; i++) many.push(ev('saju_form_start', `v${i}`), ev('saju_form_submit', `v${i}`), ev('saju_lock_view', `v${i}`));
    many.push(ev('saju_unlock_click', 'v0'));
    expect(sourceFunnels(many, [])[0].worst).toEqual({ from: '무료 결과', to: '결제 버튼', lost: 11, of: 12 });
  });

  it('표식이 둘이면 길마다 따로, 많이 온 순으로', () => {
    const fs = sourceFunnels([ev('page_view', 'a'), ev('page_view', 'b'), ev('page_view', 'c', { source: 'threads_tti' })], []);
    expect(fs.map(f => [f.source, f.steps[0]])).toEqual([['meta_graph', 2], ['threads_tti', 1]]);
  });
});
