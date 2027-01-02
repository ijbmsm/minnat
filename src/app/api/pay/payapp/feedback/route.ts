/**
 * POST /api/pay/payapp/feedback — 페이앱 결제 통보 (feedbackurl). 상품은 여기서만 연다.
 * 검증 실패는 FAIL 을 돌려준다(페이앱이 다시 보낸다). 성공하면 본문 SUCCESS.
 */
import { after, NextRequest } from 'next/server';
import { checkFeedback, payappServerConfig } from '@/lib/saju/paywall/payapp';
import { createServiceClient } from '@/lib/supabase/service';
import { writeForOrder } from '@/lib/saju/my-report-server';

// 새해 운세는 통보를 받은 뒤 이어서 글까지 쓴다 (1분쯤)
export const maxDuration = 300;

const text = (s: string, status = 200) => new Response(s, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

export async function POST(req: NextRequest): Promise<Response> {
  const cfg = payappServerConfig();
  if (!cfg) return text('FAIL', 503);
  const fd = await req.formData();
  const form: Record<string, string> = {};
  fd.forEach((v, k) => { if (typeof v === 'string') form[k] = v; });

  const db = createServiceClient();
  const orderId = (form.var1 ?? '').slice(0, 80);
  const { data: order } = await db.from('saju_purchases').select('order_id, amount, status, product').eq('order_id', orderId)
    .maybeSingle<{ order_id: string; amount: number; status: string; product: string }>();
  const chk = checkFeedback(form, cfg, order);
  if (!chk.ok) { console.warn('[payapp] 통보 거절', chk.reason, orderId); return text('FAIL', 400); }

  const now = new Date().toISOString();
  const save = (v: Record<string, string>) => db.from('saju_purchases').update(v).eq('order_id', orderId);
  let failed = false;
  // 환불된 주문은 늦게 다시 온 결제 통보로 되살아나지 않는다
  if (chk.state === 'paid' && order!.status !== 'paid' && order!.status !== 'refunded') {
    failed = !!(await save({ status: 'paid', paid_at: now, provider_payment_id: chk.mulNo ?? '' })).error;
  } else if (chk.state === 'cancelled' && order!.status === 'pending') {
    failed = !!(await save({ status: 'cancelled' })).error;
  } else if (chk.state === 'refunded' || chk.state === 'partial_refund') {
    failed = !!(await save({ status: 'refunded', refunded_at: now })).error;
  }
  // 못 적었는데 SUCCESS 를 주면 페이앱이 다시 보내지 않아 돈만 나간 주문이 된다
  if (failed) { console.error('[payapp] 통보를 적지 못함', chk.state); return text('FAIL', 500); }
  // 손님이 창을 닫아도 글이 쓰이게, 결제가 확인된 자리에서 바로 쓴다
  if (chk.state === 'paid' && order!.product === 'report2027') after(() => writeForOrder(orderId));
  return text('SUCCESS');
}
