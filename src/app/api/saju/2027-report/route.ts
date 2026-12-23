/**
 * POST /api/saju/2027-report
 *   { person }            → 무료 맛보기 (열두 달 전체 점수·좋은 달·잠긴 편 제목). AI 없음, 저장 없음.
 *   { person, orderId, situation? } → 결제 확인된 주문이면 정밀 풀이 (situation 은 할 것을 생활에 맞추는 데만 쓴다). 처음이면 AI 로 만들고 주문에 저장, 다음부터는 저장분.
 * 생일은 계산에만 쓰고 저장하지 않는다 — 주문에는 생일의 해시만 있다 (같은 사람인지 맞춰 보는 용도).
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit, createLimiter } from '@/lib/ratelimit';
import { ipHashFrom } from '@/lib/saju/credits';
import { PersonSchema } from '@/lib/saju/compat-server';
import { MonthlyCapError } from '@/lib/saju/spend';
import { teaserOf } from '@/lib/saju/report2027';
import { REPORT_PROMPT_VERSION, SITUATIONS } from '@/lib/saju/report2027-prompt';
import { generateReport2027, report2027Chart, reportDataFor } from '@/lib/saju/report2027-server';
import { subjectHash } from '@/lib/saju/paywall/payapp';
import { createServiceClient } from '@/lib/supabase/service';
import { SAJU_ERROR } from '@/lib/saju/error-copy';

const Body = z.object({ person: PersonSchema, orderId: z.string().max(80).optional(), situation: z.enum(SITUATIONS).nullable().optional() });
const limiter = createLimiter('saju-2027-report', 60, '1 d');

export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: z.infer<typeof Body>;
  try { body = Body.parse(await req.json()); }
  catch { return NextResponse.json({ error: SAJU_ERROR.badRequest }, { status: 400 }); }
  const ipHash = await ipHashFrom(req.headers);
  // 결제 확인(orderId)은 문자로 결제하는 동안 4초마다 묻는다 → 하루 60번 한도에 걸리지 않게 뺀다.
  // AI 글은 주문마다 한 번만 만들고 저장분을 돌려주니 비용은 늘지 않는다.
  if (!body.orderId && !(await checkRateLimit(limiter, ipHash ?? 'noip')).allowed) {
    return NextResponse.json({ error: '오늘은 여기까지예요. 내일 다시 열려요.' }, { status: 429 });
  }
  const p = { ...body.person, minute: body.person.minute ?? 0 };

  let data;
  try { data = reportDataFor(p); }
  catch { return NextResponse.json({ error: '생일을 다시 확인해 주세요.' }, { status: 400 }); }

  // dayStem: 종합 풀이처럼 화면 강조색을 일간 오행 색으로 맞춘다 (2026-12-23 "쇠맛" 의견)
  if (!body.orderId) return NextResponse.json({ teaser: teaserOf(data), hourKnown: data.hourKnown, dayStem: report2027Chart(p).pillars.day.stem });

  // 결제 확인 — 서버가 받은 페이앱 통보로만 paid 가 된다
  const db = createServiceClient();
  const { data: order } = await db.from('saju_purchases')
    .select('order_id, product, status, subject_hash, report, report_version')
    .eq('order_id', body.orderId).maybeSingle<{ order_id: string; product: string; status: string; subject_hash: string | null; report: unknown; report_version: string | null }>();
  if (!order || order.product !== 'report2027') return NextResponse.json({ error: '주문을 찾지 못했어요.' }, { status: 404 });
  if (order.status !== 'paid') return NextResponse.json({ status: order.status }, { status: 402 });
  if (order.subject_hash !== await subjectHash(p)) return NextResponse.json({ error: '결제한 생일과 달라요.' }, { status: 409 });
  if (order.report && order.report_version === REPORT_PROMPT_VERSION) return NextResponse.json({ data, text: order.report, chart: report2027Chart(p) });

  try {
    const out = await generateReport2027(p, null, body.situation ?? null);
    await db.from('saju_purchases').update({ report: out.text, report_version: REPORT_PROMPT_VERSION }).eq('order_id', order.order_id);
    console.info(`[report2027] ${order.order_id} quality=${JSON.stringify(out.quality)} dropped=${out.dropped.length}`);
    return NextResponse.json({ data, text: out.text, chart: report2027Chart(p) });
  } catch (e) {
    if (e instanceof MonthlyCapError) return NextResponse.json({ error: '지금 풀이를 만들 수 없어요. 결제는 그대로 남아 있으니 잠시 뒤 다시 열어 주세요.' }, { status: 503 });
    console.error('[report2027] 생성 실패', e);
    return NextResponse.json({ error: '풀이를 만들지 못했어요. 결제는 그대로 남아 있으니 다시 열어 주세요.' }, { status: 500 });
  }
}
