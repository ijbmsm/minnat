/**
 * POST /api/pay/payapp/feedback — 페이앱 결제 통보 (feedbackurl). 상품은 여기서만 연다.
 * 검증 실패는 FAIL 을 돌려준다(페이앱이 다시 보낸다). 성공하면 본문 SUCCESS.
 */
import { NextRequest } from 'next/server';
import { checkFeedback, payappServerConfig } from '@/lib/saju/paywall/payapp';
import { createServiceClient } from '@/lib/supabase/service';

const text = (s: string, status = 200) => new Response(s, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

export async function POST(req: NextRequest): Promise<Response> {
  const cfg = payappServerConfig();
  if (!cfg) return text('FAIL', 503);
  const fd = await req.formData();
  const form: Record<string, string> = {};
  fd.forEach((v, k) => { if (typeof v === 'string') form[k] = v; });

  const db = createServiceClient();
  const orderId = (form.var1 ?? '').slice(0, 80);
  const { data: order } = await db.from('saju_purchases').select('order_id, amount, status').eq('order_id', orderId)
    .maybeSingle<{ order_id: string; amount: number; status: string }>();
  const chk = checkFeedback(form, cfg, order);
  if (!chk.ok) { console.warn('[payapp] 통보 거절', chk.reason, orderId); return text('FAIL', 400); }

  const now = new Date().toISOString();
  if (chk.state === 'paid' && order!.status !== 'paid') {
    await db.from('saju_purchases').update({ status: 'paid', paid_at: now, provider_payment_id: chk.mulNo }).eq('order_id', orderId);
  } else if (chk.state === 'cancelled' && order!.status === 'pending') {
    await db.from('saju_purchases').update({ status: 'cancelled' }).eq('order_id', orderId);
  } else if (chk.state === 'refunded' || chk.state === 'partial_refund') {
    await db.from('saju_purchases').update({ status: 'refunded', refunded_at: now }).eq('order_id', orderId);
  }
  return text('SUCCESS');
}
