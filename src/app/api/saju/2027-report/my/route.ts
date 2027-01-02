/**
 * POST /api/saju/2027-report/my { k, save? } — 산 새해 운세 한 권의 지금 상태. 산 풀이 화면이 몇 초마다 묻는다.
 * 쓰는 일은 응답을 보낸 뒤에 한다 — 폰이 연결을 끊어도 글이 쓰인다. save 는 로그인한 사람이 "저장" 을 눌렀을 때만 온다.
 */
import { after, NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { orderOfKey } from '@/lib/saju/my-report';
import { myReport, saveToAccount, writeForOrder } from '@/lib/saju/my-report-server';
import { SAJU_ERROR } from '@/lib/saju/error-copy';

export const maxDuration = 300;
const Body = z.object({ k: z.string().max(60), save: z.boolean().optional() });

export async function POST(req: NextRequest): Promise<NextResponse> {
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: SAJU_ERROR.badRequest }, { status: 400 });
  const { k, save } = body.data;
  let userId: string | null = null;
  try { userId = (await (await createClient()).auth.getUser()).data.user?.id ?? null; } catch { /* 로그인 안 한 것으로 */ }
  try {
    if (save && userId) await saveToAccount(k, userId);
    const r = await myReport(k, userId);
    const orderId = orderOfKey(k);
    if (r.state === 'writing' && orderId) after(() => writeForOrder(orderId));
    return NextResponse.json(r, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error('[report2027] 산 풀이를 읽지 못함', e);
    return NextResponse.json({ error: SAJU_ERROR.server }, { status: 500 });
  }
}
