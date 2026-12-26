/**
 * POST /api/pay/payapp/order — 주문(2027 새해 운세 · 종합 풀이 · 연애·직업 묶음 · 궁합 풀이)을 만들고 페이앱 결제창에 넣을 값을 돌려준다.
 * 페이앱 계정 값(PAYAPP_*)이 없으면 503 — 화면은 결제를 열 수 없다고 알린다.
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { PersonSchema } from '@/lib/saju/compat-server';
import { PRODUCTS, priceOf } from '@/lib/saju/paywall/catalog';
import { newOrderId } from '@/lib/saju/paywall/adapter';
import { payappServerConfig } from '@/lib/saju/paywall/payapp';
import { subjectHash, subjectHashes } from '@/lib/saju/paywall/subject';
import { createServiceClient } from '@/lib/supabase/service';
import { createClient } from '@/lib/supabase/server';

const Body = z.object({
  person: PersonSchema, visitorId: z.string().max(64).optional(),
  /** 무엇을 사는지. 없으면 2027 새해 운세 (예전 화면) */
  product: z.enum(['report2027', 'full', 'duo', 'compat']).default('report2027'),
  /** 결제 뒤 돌아올 화면 (사주 화면 안의 주소만). 종합·묶음은 보던 풀이 화면으로 돌아온다 */
  back: z.string().max(300).optional(),
});

/** 돌아올 주소 — 우리 사주 화면 안의 경로만 받는다 (열린 리다이렉트 방지) */
function backPath(back: string | undefined, orderId: string): string {
  const ok = back && /^\/saju(\/[A-Za-z0-9\-_/]*)?(\?[A-Za-z0-9\-_=&%.]*)?$/.test(back) ? back : '/saju/2027/report';
  const [path, query = ''] = ok.split('?');
  const q = new URLSearchParams(query);
  q.set('order', orderId);
  return `${path}?${q.toString()}`;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const cfg = payappServerConfig();
  if (!cfg) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  let body: z.infer<typeof Body>;
  try { body = Body.parse(await req.json()); }
  catch { return NextResponse.json({ error: '잘못된 요청 형식' }, { status: 400 }); }

  // 돈을 받는 주문은 전부 계정에 붙는다 (2026-12-27 사용자: "로그인 먼저 하게 해. 돈 받는 거잖아").
  // 예전에는 2027 새해 운세만 로그인 없이 주문 번호로 열었다 — 탭을 닫으면 다시 열 길이 없었고, 같은 생일로 또 결제됐다.
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) return NextResponse.json({ error: 'login' }, { status: 401 });
  const userId = user.id;

  const person = { ...body.person, minute: body.person.minute ?? 0 };
  const subject = await subjectHash(person);
  // 이미 이 생일로 산 상품이면 다시 받지 않는다 — 결제하고 창을 닫아 나머지가 아직 안 쓰인 사람이 또 결제하지 않게.
  // 화면은 already 를 받으면 결제창을 열지 않고 풀이를 다시 받는다 (새해 운세는 그 주문 번호로 연다)
  const { data: had } = await createServiceClient().from('saju_purchases').select('order_id')
    .eq('user_id', userId).eq('product', body.product).eq('status', 'paid').in('subject_hash', await subjectHashes(person))
    .order('paid_at', { ascending: false }).limit(1);
  if (had?.length) return NextResponse.json({ already: true, orderId: (had[0] as { order_id: string }).order_id });

  const product = PRODUCTS[body.product];
  const amount = priceOf(body.product);
  const orderId = newOrderId(body.product);
  const { error } = await createServiceClient().from('saju_purchases').insert({
    order_id: orderId, provider: 'payapp', product: product.id, amount, price_variant: 'base', user_id: userId,
    visitor_id: body.visitorId ?? null, subject_hash: subject,
  });
  if (error) return NextResponse.json({ error: '주문을 만들지 못했어요.' }, { status: 500 });

  const origin = req.nextUrl.origin;
  const back = `${origin}${backPath(body.product === 'report2027' ? undefined : body.back, orderId)}`;
  return NextResponse.json({
    orderId,
    params: {
      userid: cfg.userid,
      shopname: process.env.NEXT_PUBLIC_PAYAPP_SHOPNAME ?? '술자리',
      goodname: product.name,
      price: String(amount),
      var1: orderId,
      feedbackurl: `${origin}/api/pay/payapp/feedback`,
      returnurl: back,
      // 결제창(PC 웹)은 폰번호를 받아 결제요청 문자를 보내고, 구매자는 문자 링크로 결제한다.
      // 2026-12-23 첫 시험: smsuse=n 이라 문자가 안 갔다 → 기본값(y)로 둔다.
      // 문자를 보낸 뒤 결제창은 원래 창을 닫으려 하는데, 이 탭(_self)에서 열었으니 닫히지 않고 확인 버튼이 먹통이 됐다.
      // redirect=self + redirecturl 로 이 탭을 보던 화면으로 돌려 결제가 끝날 때까지 기다리게 한다.
      redirect: 'self',
      redirecturl: back,
      // 통보(feedbackurl)가 SUCCESS 를 못 받으면 5분마다 최대 10번 다시 보낸다 (문서: checkretry=y)
      checkretry: 'y',
    },
  });
}
