/**
 * POST /api/saju/2027-report
 *   { person }            → 무료 맛보기 (열두 달 전체 점수·좋은 달·잠긴 편 제목). AI 없음, 저장 없음.
 *   로그인한 계정이 그 생일로 이미 샀으면 { mine: 열쇠 } — 산 풀이는 2027-report/my 가 연다.
 *   운영자 계정(SAJU_ADMIN_USER_ID)으로 로그인해 있으면 맛보기 응답에 admin: true 가 붙고, { person, admin: true } 로 결제 없이 풀이를 받는다.
 *   같은 생일·상황·버전이면 다시 쓰지 않는다 (app_kv 에 30일).
 * 여기서는 생일을 저장하지 않는다. 산 사람의 생일만 글을 다 쓸 때까지 맡아 둔다 (my-report-server.ts).
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit, createLimiter } from '@/lib/ratelimit';
import { ipHashFrom, isAdmin } from '@/lib/saju/credits';
import { createClient } from '@/lib/supabase/server';
import { kvGet, kvSet } from '@/lib/pg-kv';
import { PersonSchema } from '@/lib/saju/compat-server';
import { teaserOf } from '@/lib/saju/report2027';
import { REPORT_PROMPT_VERSION, SITUATIONS } from '@/lib/saju/report2027-prompt';
import { generateReport2027, report2027Chart, reportDataFor } from '@/lib/saju/report2027-server';
import { subjectHash, subjectHashes } from '@/lib/saju/paywall/subject';
import { createServiceClient } from '@/lib/supabase/service';
import { keyOfOrder } from '@/lib/saju/my-report';
import { readyOwned } from '@/lib/saju/my-report-server';
import { SAJU_ERROR } from '@/lib/saju/error-copy';
import { LOVE_STATUSES } from '@/lib/saju/features/love-status';

const Body = z.object({ person: PersonSchema, situation: z.enum(SITUATIONS).nullable().optional(), love: z.enum(LOVE_STATUSES).nullable().optional(), admin: z.boolean().optional() });
const limiter = createLimiter('saju-2027-report', 60, '1 d');

/** 지금 로그인한 계정 — 로그인하지 않았거나 확인에 실패하면 null */
async function currentUserId(): Promise<string | null> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    return user?.id ?? null;
  } catch { return null; }
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: z.infer<typeof Body>;
  try { body = Body.parse(await req.json()); }
  catch { return NextResponse.json({ error: SAJU_ERROR.badRequest }, { status: 400 }); }
  const ipHash = await ipHashFrom(req.headers);
  if (!(await checkRateLimit(limiter, ipHash ?? 'noip')).allowed) {
    return NextResponse.json({ error: '오늘은 여기까지예요. 내일 다시 열려요.' }, { status: 429 });
  }
  const p = { ...body.person, minute: body.person.minute ?? 0 };

  let data;
  try { data = reportDataFor(p, body.love ?? null); }
  catch { return NextResponse.json({ error: '생일을 다시 확인해 주세요.' }, { status: 400 }); }

  // dayStem: 종합 풀이처럼 화면 강조색을 일간 오행 색으로 맞춘다 (2026-12-23 "쇠맛" 의견)
  // 운영자 계정 — 결제 없이 연다. 로그인 쿠키로만 판정한다 (요청 본문의 admin 은 "열어 달라" 는 뜻일 뿐, 권한이 아니다)
  const userId = await currentUserId();
  const admin = isAdmin(userId);
  if (admin && body.admin) {
    const love = body.love ?? null;
    const key = `saju:report2027:admin:${REPORT_PROMPT_VERSION}:${await subjectHash(p)}:${body.situation ?? 'x'}:${love ?? 'x'}`;
    try {
      const hit = await kvGet(key);
      if (hit) return NextResponse.json({ data, text: JSON.parse(hit), chart: report2027Chart(p, love) });
      const out = await generateReport2027(p, null, body.situation ?? null, love);
      await kvSet(key, JSON.stringify(out.text), 30 * 86400);
      console.info(`[report2027] admin quality=${JSON.stringify(out.quality)} dropped=${out.dropped.length}`);
      return NextResponse.json({ data: out.data, text: out.text, chart: report2027Chart(p, love) });
    } catch (e) {
      console.error('[report2027] 운영자 생성 실패', e);
      return NextResponse.json({ error: '풀이를 만들지 못했어요. 다시 눌러 주세요.' }, { status: 500 });
    }
  }
  // 로그인한 계정이 이 생일로 이미 샀으면 산 풀이의 주소를 준다 — 여는 길은 그 화면 하나다 (my-report.ts)
  if (userId) {
    const { data: mine } = await createServiceClient().from('saju_purchases').select('order_id')
      .eq('user_id', userId).eq('product', 'report2027').eq('status', 'paid').in('subject_hash', await subjectHashes(p))
      .order('paid_at', { ascending: false }).limit(1);
    const orderId = (mine?.[0] as { order_id: string } | undefined)?.order_id;
    const k = orderId ? keyOfOrder(orderId) : null;
    if (orderId && k) {
      await readyOwned(orderId, { person: p, situation: body.situation ?? null, love: body.love ?? null });
      return NextResponse.json({ mine: k });
    }
  }
  return NextResponse.json({ teaser: teaserOf(data), hourKnown: data.hourKnown, dayStem: report2027Chart(p).pillars.day.stem, ...(admin ? { admin: true } : {}) });
}
