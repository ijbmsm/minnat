/**
 * 결제 어댑터 — 화면은 이 인터페이스만 부른다. PG 를 바꿔도(포트원 → 해외 결제) 화면은 그대로다.
 *
 * 지금 있는 것:
 *   fakeDoor  돈을 받지 않는다. 누른 사실만 남기고 { kind: 'fake' } 를 돌려준다.
 *   portone   포트원 V2 테스트 결제. NEXT_PUBLIC_PORTONE_STORE_ID·NEXT_PUBLIC_PORTONE_CHANNEL_KEY 가
 *             있어야 쓴다. SDK 는 쓸 때만 불러온다(번들에 넣지 않는다). 실결제 확인(서버 검증)은
 *             아직 없으므로 test 모드에서만 고른다.
 *
 * 실결제(live)를 열 때 붙일 것: 서버에서 결제 건 조회로 금액 검증 → saju_purchases 저장 → 웹훅.
 */
import type { ProductId } from './catalog';
import type { PaywallMode } from './mode';

export interface PayRequest {
  product: ProductId;
  name: string;
  amount: number;
  /** 우리 쪽 주문 번호 */
  orderId: string;
}

export type PayResult =
  | { kind: 'fake' }
  | { kind: 'paid'; paymentId: string }
  | { kind: 'cancelled' }
  | { kind: 'failed'; reason: string };

export interface PaymentAdapter {
  id: 'fake' | 'portone';
  pay(req: PayRequest): Promise<PayResult>;
}

export const fakeDoor: PaymentAdapter = {
  id: 'fake',
  async pay() { return { kind: 'fake' }; },
};

function portoneConfig(): { storeId: string; channelKey: string } | null {
  const storeId = (process.env.NEXT_PUBLIC_PORTONE_STORE_ID ?? '').trim();
  const channelKey = (process.env.NEXT_PUBLIC_PORTONE_CHANNEL_KEY ?? '').trim();
  return storeId && channelKey ? { storeId, channelKey } : null;
}

type PortOneSdk = { requestPayment(opts: Record<string, unknown>): Promise<{ code?: string; message?: string; paymentId?: string } | undefined> };

async function loadPortOne(): Promise<PortOneSdk | null> {
  const w = window as unknown as { PortOne?: PortOneSdk };
  if (w.PortOne) return w.PortOne;
  await new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.portone.io/v2/browser-sdk.js';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('sdk'));
    document.head.appendChild(s);
  });
  return w.PortOne ?? null;
}

export const portone: PaymentAdapter = {
  id: 'portone',
  async pay(req) {
    const cfg = portoneConfig();
    if (!cfg) return { kind: 'failed', reason: 'not_configured' };
    let sdk: PortOneSdk | null;
    try { sdk = await loadPortOne(); } catch { return { kind: 'failed', reason: 'sdk_load' }; }
    if (!sdk) return { kind: 'failed', reason: 'sdk_load' };
    const res = await sdk.requestPayment({
      storeId: cfg.storeId,
      channelKey: cfg.channelKey,
      paymentId: req.orderId,
      orderName: req.name,
      totalAmount: req.amount,
      currency: 'CURRENCY_KRW',
      payMethod: 'CARD',
    });
    if (!res) return { kind: 'failed', reason: 'no_response' };
    if (res.code === 'FAILURE_TYPE_PG' && /취소|cancel/i.test(res.message ?? '')) return { kind: 'cancelled' };
    if (res.code) return { kind: 'failed', reason: res.code.slice(0, 40) };
    return { kind: 'paid', paymentId: res.paymentId ?? req.orderId };
  },
};

/** 모드에 맞는 어댑터. test 인데 키가 없으면 fake 로 떨어진다 */
export function adapterFor(mode: PaywallMode): PaymentAdapter {
  if (mode === 'test' && portoneConfig()) return portone;
  return fakeDoor;
}

export function newOrderId(product: ProductId): string {
  const a = new Uint8Array(6);
  crypto.getRandomValues(a);
  return `sj_${product}_${Date.now().toString(36)}_${Array.from(a, b => b.toString(16).padStart(2, '0')).join('')}`;
}
