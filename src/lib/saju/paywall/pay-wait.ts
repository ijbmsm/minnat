/**
 * 결제하고 돌아온 화면이 결제 확인을 기다리는 한 곳 (2026-12-30) — 새해 운세·종합·묶음·궁합이 같이 쓴다.
 * 예전에는 둘이라, 새해 운세는 취소·늦어짐을 말해 주는데 나머지는 아무 말 없이 잠금 화면으로 돌아왔다.
 */
import { call } from '../call';

export const PAID_WAIT_MS = 4000;
/** 4초 x 150 = 10분 — 문자 링크로 폰에서 결제하는 동안 기다린다 */
export const PAID_WAIT_TRIES = 150;
/** 주문 번호 모양 — 화면과 서버(api/pay/payapp/status)가 같이 쓴다 */
export const ORDER_RE = /^sj_(full|duo|compat|report2027)_[a-z0-9]+_(?:[0-9a-f]{12}|[0-9a-f]{32})$/;

/** paid 결제됨 · canceled 취소나 실패 · refunded 환불 · login 로그인이 풀림 · missing 이 계정의 주문이 아님 · late 10분 동안 확인 안 됨 */
export type PayEnd = 'paid' | 'canceled' | 'refunded' | 'login' | 'missing' | 'late';

export async function waitForOrder(order: string, o: { alive: () => boolean; sleep?: (ms: number) => Promise<void> }): Promise<{ end: PayEnd; product?: string } | null> {
  const sleep = o.sleep ?? (ms => new Promise<void>(r => setTimeout(r, ms)));
  for (let i = 0; i < PAID_WAIT_TRIES; i++) {
    if (i) await sleep(PAID_WAIT_MS);
    if (!o.alive()) return null;
    const r = await call<{ status?: string; product?: string }>(`/api/pay/payapp/status?order=${encodeURIComponent(order)}`);
    if (!o.alive()) return null;
    if (r.ok) {
      if (r.data.status === 'paid') return { end: 'paid', product: r.data.product };
      if (r.data.status === 'refunded') return { end: 'refunded' };
      if (r.data.status && r.data.status !== 'pending') return { end: 'canceled' };
    } else if (r.kind === 'login') return { end: 'login' };
    else if (r.kind === 'missing' || r.kind === 'rejected') return { end: 'missing' };
    // 끊김·서버 오류·몰림은 다음 확인으로
  }
  return { end: 'late' };
}

/** 주소에서 주문 번호를 떼도 되는가 — 로그인이 풀렸거나 늦어진 주문은 남겨야 다시 이어서 확인한다 */
export function dropsOrder(end: PayEnd): boolean { return end !== 'login' && end !== 'late'; }

/** 결제가 끝나지 않았을 때의 안내. 문구는 agy 검토를 거친다 */
export const PAY_END_COPY: Record<Exclude<PayEnd, 'paid'>, string> = {
  canceled: '결제가 끝나지 않아서 돈은 나가지 않았어요. 다시 하려면 아래 결제 버튼을 눌러 주세요.',
  refunded: '환불된 주문이에요. 다시 보려면 아래 결제 버튼을 눌러 주세요.',
  login: '로그인이 풀려서 결제를 확인하지 못했어요. 다시 로그인하면 이어서 확인해요.',
  missing: '지금 로그인한 계정의 주문이 아니에요. 주문한 계정으로 다시 로그인해 주세요.',
  late: '아직 결제가 확인되지 않았어요. 결제했다면 이 화면을 새로고침해 주세요. 돈이 나갔는데 열리지 않으면 help@drinkplace.kr 로 알려 주세요. 확인하고 전액 돌려드려요.',
};
