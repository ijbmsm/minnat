/**
 * GET /api/pay/payapp/status?order=… — 내 주문이 결제됐는지. 종합·묶음 결제 뒤 풀이 화면이 몇 초마다 묻는다.
 * 계정에 붙은 주문만 답한다. 결제 여부만 말하고 글은 주지 않는다 — 글은 각 풀이 라우트가 계정과 생일을 보고 연다.
 */
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { ORDER_RE } from '@/lib/saju/paywall/pay-wait';

export async function GET(req: NextRequest): Promise<NextResponse> {
  const orderId = (req.nextUrl.searchParams.get('order') ?? '').slice(0, 80);
  if (!ORDER_RE.test(orderId)) return NextResponse.json({ error: 'bad_order' }, { status: 400 });
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) return NextResponse.json({ error: 'login' }, { status: 401 });
  const { data } = await createServiceClient().from('saju_purchases').select('status, product')
    .eq('order_id', orderId).eq('user_id', user.id).maybeSingle<{ status: string; product: string }>();
  if (!data) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  return NextResponse.json({ status: data.status, product: data.product }, { headers: { 'Cache-Control': 'no-store' } });
}
