/**
 * 운영자 계정의 두 번째 문 (2026-12-25 사용자 결정).
 * 운영자 계정도 손님과 같은 잠금 화면을 본다 — 결제 버튼은 진짜 결제고, 그 옆에 "운영자 계정으로 열기" 가 하나 더 보인다.
 *   GET  → { admin } : 지금 로그인한 계정이 운영자인가 (화면이 버튼을 보일지 정한다)
 *   POST { person, product } → 그 생일·상품에 0원 주문(provider = admin, status = paid)을 남긴다.
 *        그 뒤로는 산 사람과 같은 길(entitle.readingOpenFor → 나머지 이어 쓰기)로 열린다.
 * 권한은 로그인 쿠키로만 본다. 매출·결제 건수를 셀 때는 provider = 'admin' 을 뺀다.
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { PersonSchema } from '@/lib/saju/compat-server';
import { isAdmin } from '@/lib/saju/credits';
import { newOrderId } from '@/lib/saju/paywall/adapter';
import { subjectHash, subjectHashes } from '@/lib/saju/paywall/subject';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';

const Body = z.object({ person: PersonSchema, product: z.enum(['full', 'duo', 'compat']) });

async function adminUserId(): Promise<string | null> {
  try {
    const { data: { user } } = await (await createClient()).auth.getUser();
    return user && isAdmin(user.id) ? user.id : null;
  } catch { return null; }
}

export async function GET(): Promise<NextResponse> {
  return NextResponse.json({ admin: !!(await adminUserId()) }, { headers: { 'Cache-Control': 'private, no-store' } });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const userId = await adminUserId();
  if (!userId) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  let body: z.infer<typeof Body>;
  try { body = Body.parse(await req.json()); }
  catch { return NextResponse.json({ error: '잘못된 요청 형식' }, { status: 400 }); }

  const db = createServiceClient();
  const person = { ...body.person, minute: body.person.minute ?? 0 };
  const subject = await subjectHash(person);
  const { data: had } = await db.from('saju_purchases').select('id')
    .eq('user_id', userId).eq('product', body.product).eq('status', 'paid').in('subject_hash', await subjectHashes(person)).limit(1);
  if (had?.length) return NextResponse.json({ ok: true, already: true });

  const { error } = await db.from('saju_purchases').insert({
    order_id: newOrderId(body.product), provider: 'admin', product: body.product, amount: 0, price_variant: 'base',
    status: 'paid', paid_at: new Date().toISOString(), user_id: userId, subject_hash: subject,
  });
  if (error) return NextResponse.json({ error: '열지 못했어요.' }, { status: 500 });
  return NextResponse.json({ ok: true });
}
