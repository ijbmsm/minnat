/**
 * POST /api/pay/payapp/order — 2027 정밀 풀이 주문을 만들고 페이앱 결제창에 넣을 값을 돌려준다.
 * 페이앱 계정 값(PAYAPP_*)이 없으면 503 — 화면은 fake door 로 남는다.
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { PersonSchema } from '@/lib/saju/compat-server';
import { PRODUCTS, priceOf } from '@/lib/saju/paywall/catalog';
import { newOrderId } from '@/lib/saju/paywall/adapter';
import { payappServerConfig, subjectHash } from '@/lib/saju/paywall/payapp';
import { envMode, report2027DoorOn } from '@/lib/saju/paywall/mode';
import { createServiceClient } from '@/lib/supabase/service';

const Body = z.object({ person: PersonSchema, variant: z.enum(['base', 'ab_low']).default('base'), visitorId: z.string().max(64).optional() });

export async function POST(req: NextRequest): Promise<NextResponse> {
  const cfg = payappServerConfig();
  // 사이트 전체 모드가 off 여도 2027 정밀 풀이 문이 열려 있으면 받는다 (2026-12-22 결정: 이 상품만 결제)
  if (!cfg || (envMode() === 'off' && !report2027DoorOn())) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  let body: z.infer<typeof Body>;
  try { body = Body.parse(await req.json()); }
  catch { return NextResponse.json({ error: '잘못된 요청 형식' }, { status: 400 }); }

  const product = PRODUCTS.report2027;
  const amount = priceOf('report2027', body.variant);
  const orderId = newOrderId('report2027');
  const { error } = await createServiceClient().from('saju_purchases').insert({
    order_id: orderId, provider: 'payapp', product: product.id, amount, price_variant: body.variant,
    visitor_id: body.visitorId ?? null, subject_hash: await subjectHash({ ...body.person, minute: body.person.minute ?? 0 }),
  });
  if (error) return NextResponse.json({ error: '주문을 만들지 못했어요.' }, { status: 500 });

  const origin = req.nextUrl.origin;
  return NextResponse.json({
    orderId,
    params: {
      userid: cfg.userid,
      shopname: process.env.NEXT_PUBLIC_PAYAPP_SHOPNAME ?? '술자리',
      goodname: product.name,
      price: String(amount),
      var1: orderId,
      feedbackurl: `${origin}/api/pay/payapp/feedback`,
      returnurl: `${origin}/saju/2027/report?order=${orderId}`,
      // 결제창(PC 웹)은 폰번호를 받아 결제요청 문자를 보내고, 구매자는 문자 링크로 결제한다.
      // 2026-12-23 첫 시험: smsuse=n 이라 문자가 안 갔다 → 기본값(y)로 둔다.
      // 문자를 보낸 뒤 결제창은 원래 창을 닫으려 하는데, 이 탭(_self)에서 열었으니 닫히지 않고 확인 버튼이 먹통이 됐다.
      // redirect=self + redirecturl 로 이 탭을 풀이 화면으로 돌려 결제가 끝날 때까지 기다리게 한다.
      redirect: 'self',
      redirecturl: `${origin}/saju/2027/report?order=${orderId}`,
      // 통보(feedbackurl)가 SUCCESS 를 못 받으면 5분마다 최대 10번 다시 보낸다 (문서: checkretry=y)
      checkretry: 'y',
    },
  });
}
