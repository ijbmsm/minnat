/**
 * 들어온 길(광고·게시물 표식)마다의 흐름 — 들어옴 → 입력 → 무료 결과 → 결제 버튼 → 결제 창 → 결제 (2026-12-28).
 * 사용자: "전환이 어떻게 돼서 사람들이 사용하고 어디서 이탈했는지 추적, 진짜 깔끔하게".
 *
 * 세는 규칙
 *  - 사람은 브라우저(visitor_id) 하나. 그 브라우저의 기록 중 하나라도 그 표식을 달고 있으면 그 길로 온 사람이다
 *    (표식은 같은 탭 안에서 계속 붙는다 — lib/analytics.ts sourceOf).
 *  - 각 단계는 "그 일을 한 번이라도 한 사람 수". 앞 단계를 안 거치고 뒤 단계만 찍힌 사람은 뒤 단계에서 뺀다
 *    (단계 수가 뒤로 갈수록 커지는 일이 없게 — 로그인하고 돌아온 사람은 앞 단계 기록이 이미 있다).
 *  - 메타의 자동 접속은 뺀다 (weekly-numbers.autoVisitorIds).
 *  - 결제 완료는 주문 장부(saju_purchases)에서 센다. 주문에 남은 visitor_id 로 잇는다. 운영자 0원·초대 무료는 뺀다.
 * 여기는 세는 규칙만 있다 (IO 없음).
 */
import { autoVisitorIds, isSale, type EventRow, type PurchaseRow } from './weekly-numbers';

export interface FunnelEvent extends EventRow {
  device?: string | null;
  props?: Record<string, unknown> | null;
}
export interface FunnelPurchase extends PurchaseRow { visitor_id?: string | null }

export type StepKey = 'visit' | 'start' | 'submit' | 'result' | 'unlock' | 'checkout' | 'pay' | 'paid';

/** 단계와 화면에 쓰는 이름 — 순서가 곧 흐름이다 */
export const FUNNEL_STEPS: ReadonlyArray<{ key: StepKey; label: string; events: string[] }> = [
  { key: 'visit', label: '들어옴', events: ['page_view'] },
  { key: 'start', label: '입력 시작', events: ['saju_form_start'] },
  { key: 'submit', label: '보기 누름', events: ['saju_form_submit'] },
  { key: 'result', label: '무료 결과', events: ['saju_lock_view', 'saju_result_view', 'saju_preview_view'] },
  { key: 'unlock', label: '결제 버튼', events: ['saju_unlock_click'] },
  { key: 'checkout', label: '결제 창', events: ['saju_checkout_view'] },
  { key: 'pay', label: '결제하기', events: ['saju_pay_click'] },
  { key: 'paid', label: '결제 완료', events: [] },
];

/** 화면이 읽어 와야 하는 이벤트 이름 전부 */
export const FUNNEL_EVENTS: string[] = [...new Set([...FUNNEL_STEPS.flatMap(s => s.events), 'saju_login_prompt', 'saju_graph_card_save', 'saju_paybox_view', 'saju_today_from_report'])];

export interface SourceFunnel {
  source: string;
  /** 단계마다 사람 수 (FUNNEL_STEPS 순서) */
  steps: number[];
  /** 로그인 안내로 넘어간 사람 (결제 버튼을 누른 사람 중 로그인 안 돼 있던 사람) */
  loginPrompt: number;
  /** 무료 결과에서 그래프 카드를 저장한(또는 펴 본) 사람 (2026-12-28) */
  cardSave: number;
  /** 새해 운세 무료 결과에서 맨 아래 결제 칸까지 내려가 본 사람 (2026-12-29 부터 찍힌다) */
  payboxView: number;
  /** 새해 운세 무료 결과에서 오늘의 사주로 넘어간 사람 (2026-12-29 부터) */
  todayGo: number;
  /** 폰으로 온 사람 수 */
  mobile: number;
  /** "보기" 를 눌렀는데 빠진 칸이 있어 못 넘어간 사람 — 무엇이 빠졌나 */
  stuck: { birth: number; sex: number };
  /** 가장 많이 빠진 곳 — 앞 단계에 10명도 안 되면 말하지 않는다 (null) */
  worst: { from: string; to: string; lost: number; of: number } | null;
}

const MIN_FOR_WORST = 10;

export function sourceFunnels(events: FunnelEvent[], purchases: FunnelPurchase[], opts: { sinceMs?: number } = {}): SourceFunnel[] {
  const since = opts.sinceMs ?? 0;
  const rows = events.filter(e => e.visitor_id && Date.parse(e.created_at) >= since);
  const auto = autoVisitorIds(rows);

  // 브라우저 → 표식 (가장 먼저 찍힌 것)
  const sourceOf = new Map<string, string>();
  for (const e of [...rows].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))) {
    const s = e.source?.trim();
    if (s && !auto.has(e.visitor_id!) && !sourceOf.has(e.visitor_id!)) sourceOf.set(e.visitor_id!, s);
  }

  const did = new Map<string, Map<string, Set<string>>>(); // 표식 → 이벤트 이름 → 브라우저들
  const mobile = new Map<string, Set<string>>();
  const stuck = new Map<string, { birth: Set<string>; sex: Set<string> }>();
  const bag = (src: string, name: string) => {
    if (!did.has(src)) did.set(src, new Map());
    const m = did.get(src)!;
    if (!m.has(name)) m.set(name, new Set());
    return m.get(name)!;
  };
  for (const e of rows) {
    const src = sourceOf.get(e.visitor_id!);
    if (!src) continue;
    bag(src, e.event).add(e.visitor_id!);
    if (e.device === 'mobile') { if (!mobile.has(src)) mobile.set(src, new Set()); mobile.get(src)!.add(e.visitor_id!); }
    if (e.event === 'saju_form_submit' && e.props && e.props.ok === false) {
      if (!stuck.has(src)) stuck.set(src, { birth: new Set(), sex: new Set() });
      const k = e.props.missing === 'sex' ? 'sex' : 'birth';
      stuck.get(src)![k].add(e.visitor_id!);
    }
  }
  for (const p of purchases) {
    if (!isSale(p) || !p.visitor_id || Date.parse(p.paid_at!) < since) continue;
    const src = sourceOf.get(p.visitor_id);
    if (src) bag(src, '__paid').add(p.visitor_id);
  }

  const out: SourceFunnel[] = [];
  for (const [source, m] of did) {
    let prev: Set<string> | null = null;
    const steps: number[] = [];
    for (const st of FUNNEL_STEPS) {
      const here = new Set<string>();
      for (const name of st.key === 'paid' ? ['__paid'] : st.events) for (const v of m.get(name) ?? []) here.add(v);
      // 입력 시작·보기 누름은 2026-12-28 부터 찍힌다 — 그 전 기록은 결과만 있다. 결과를 본 사람은 앞 두 단계를 지난 사람이다
      if (st.key === 'start' || st.key === 'submit') for (const name of ['saju_lock_view', 'saju_result_view', 'saju_preview_view']) for (const v of m.get(name) ?? []) here.add(v);
      const kept: Set<string> = prev ? new Set([...here].filter(v => prev!.has(v))) : here;
      steps.push(kept.size);
      prev = kept;
    }
    let worst: SourceFunnel['worst'] = null;
    for (let i = 1; i < steps.length; i++) {
      const of = steps[i - 1], lost = of - steps[i];
      if (of < MIN_FOR_WORST || lost <= 0) continue;
      if (!worst || lost / of > worst.lost / worst.of) worst = { from: FUNNEL_STEPS[i - 1].label, to: FUNNEL_STEPS[i].label, lost, of };
    }
    out.push({
      source, steps, loginPrompt: m.get('saju_login_prompt')?.size ?? 0, cardSave: m.get('saju_graph_card_save')?.size ?? 0, payboxView: m.get('saju_paybox_view')?.size ?? 0, todayGo: m.get('saju_today_from_report')?.size ?? 0, mobile: mobile.get(source)?.size ?? 0,
      stuck: { birth: stuck.get(source)?.birth.size ?? 0, sex: stuck.get(source)?.sex.size ?? 0 }, worst,
    });
  }
  return out.filter(f => f.steps[0] > 0).sort((a, b) => b.steps[0] - a.steps[0] || a.source.localeCompare(b.source));
}
