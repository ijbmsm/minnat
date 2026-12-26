/**
 * GET /api/pay/payapp/status?order=… — 내 주문이 결제됐는지. 종합·묶음 결제 뒤 풀이 화면이 몇 초마다 묻는다.
 * 계정에 붙은 주문만 답한다 (2027 새해 운세는 api/saju/2027-report 가 주문 번호와 생일로 확인한다).
 */
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';

export async function GET(req: NextRequest): Promise<NextResponse> {
  const orderId = (req.nextUrl.searchParams.get('order') ?? '').slice(0, 80);
  if (!/^sj_(full|duo|compat)_[a-z0-9]+_[0-9a-f]{12}$/.test(orderId)) return NextResponse.json({ error: 'bad_order' }, { status: 400 });
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) return NextResponse.json({ error: 'login' }, { status: 401 });
  const { data } = await createServiceClient().from('saju_purchases').select('status, product')
    .eq('order_id', orderId).eq('user_id', user.id).maybeSingle<{ status: string; product: string }>();
  if (!data) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  return NextResponse.json({ status: data.status, product: data.product }, { headers: { 'Cache-Control': 'no-store' } });
}
