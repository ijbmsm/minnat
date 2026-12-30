/**
 * POST /api/saju/2027-report
 *   { person }            → 무료 맛보기 (열두 달 전체 점수·좋은 달·잠긴 편 제목). AI 없음, 저장 없음.
 *   로그인한 계정이 그 생일로 산 주문이 있으면 주문 번호 없이도 풀이를 연다 (2026-12-27 — 주문은 전부 계정에 붙는다).
 *   { person, orderId, situation? } → 결제 확인된 주문이면 정밀 풀이 (situation 은 할 것을 생활에 맞추는 데만 쓴다). 처음이면 AI 로 만들고 주문에 저장, 다음부터는 저장분.
 *   love(지금 상황)는 연애 재료의 말을 바꾼다. 글과 같이 주문에 남긴다(report.ctx) — 다시 열 때 근거 표가 글과 같은 말을 하도록.
 *   운영자 계정(SAJU_ADMIN_USER_ID)으로 로그인해 있으면 맛보기 응답에 admin: true 가 붙고, { person, admin: true } 로 결제 없이 풀이를 받는다.
 *   같은 생일·상황·버전이면 다시 쓰지 않는다 (app_kv 에 30일).
 * 생일은 계산에만 쓰고 저장하지 않는다 — 주문에는 생일의 해시만 있다 (같은 사람인지 맞춰 보는 용도).
 */
import { GENERATING_BODY } from '@/lib/saju/pipeline';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit, createLimiter } from '@/lib/ratelimit';
import { ipHashFrom, isAdmin } from '@/lib/saju/credits';
import { createClient } from '@/lib/supabase/server';
import { kvDel, kvGet, kvSet } from '@/lib/pg-kv';
import { PersonSchema } from '@/lib/saju/compat-server';
import { MonthlyCapError } from '@/lib/saju/spend';
import { teaserOf } from '@/lib/saju/report2027';
import { REPORT_PROMPT_VERSION, SITUATIONS } from '@/lib/saju/report2027-prompt';
import { generateReport2027, report2027Chart, reportDataFor } from '@/lib/saju/report2027-server';
import { subjectHash, subjectHashes } from '@/lib/saju/paywall/subject';
import { createServiceClient } from '@/lib/supabase/service';
import { SAJU_ERROR } from '@/lib/saju/error-copy';
import { LOVE_STATUSES, isLoveStatus, type LoveStatus } from '@/lib/saju/features/love-status';

const Body = z.object({ person: PersonSchema, orderId: z.string().max(80).optional(), situation: z.enum(SITUATIONS).nullable().optional(), love: z.enum(LOVE_STATUSES).nullable().optional(), admin: z.boolean().optional() });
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
  // 결제 확인(orderId)은 문자로 결제하는 동안 4초마다 묻는다 → 하루 60번 한도에 걸리지 않게 뺀다.
  // AI 글은 주문마다 한 번만 만들고 저장분을 돌려주니 비용은 늘지 않는다.
  if (!body.orderId && !(await checkRateLimit(limiter, ipHash ?? 'noip')).allowed) {
    return NextResponse.json({ error: '오늘은 여기까지예요. 내일 다시 열려요.' }, { status: 429 });
  }
  const p = { ...body.person, minute: body.person.minute ?? 0 };

  let data;
  try { data = reportDataFor(p, body.love ?? null); }
  catch { return NextResponse.json({ error: '생일을 다시 확인해 주세요.' }, { status: 400 }); }

  // dayStem: 종합 풀이처럼 화면 강조색을 일간 오행 색으로 맞춘다 (2026-12-23 "쇠맛" 의견)
  // 운영자 계정 — 결제 없이 연다. 로그인 쿠키로만 판정한다 (요청 본문의 admin 은 "열어 달라" 는 뜻일 뿐, 권한이 아니다)
  const userId = await currentUserId();
  const admin = !body.orderId && isAdmin(userId);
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
  // 결제 확인 — 서버가 받은 페이앱 통보로만 paid 가 된다
  const db = createServiceClient();
  const hashes = await subjectHashes(p);
  // 주문 번호가 없어도, 이 계정이 이 생일로 산 주문이 있으면 그 주문으로 연다 (2026-12-27 플랜 5 W1).
  // 예전에는 주문 번호가 주소(?order=)에만 있어 탭을 닫으면 다시 열 길이 없었다
  let orderId = body.orderId;
  if (!orderId && userId) {
    const { data: mine } = await db.from('saju_purchases').select('order_id')
      .eq('user_id', userId).eq('product', 'report2027').eq('status', 'paid').in('subject_hash', hashes)
      .order('paid_at', { ascending: false }).limit(1);
    orderId = (mine?.[0] as { order_id: string } | undefined)?.order_id;
  }
  if (!orderId) return NextResponse.json({ teaser: teaserOf(data), hourKnown: data.hourKnown, dayStem: report2027Chart(p).pillars.day.stem, ...(admin ? { admin: true } : {}) });

  const { data: order } = await db.from('saju_purchases')
    .select('order_id, product, status, subject_hash, user_id, report, report_version')
    .eq('order_id', orderId).maybeSingle<{ order_id: string; product: string; status: string; subject_hash: string | null; user_id: string | null; report: unknown; report_version: string | null }>();
  if (!order || order.product !== 'report2027') return NextResponse.json({ error: '주문을 찾지 못했어요.' }, { status: 404 });
  // 주문은 계정에 붙는다 — 다른 계정이나 로그인하지 않은 기기에서는 주문 번호만으로 열리지 않는다 (예전 주문은 계정이 없어 번호로 연다)
  if (order.user_id && order.user_id !== userId) return NextResponse.json({ error: 'login' }, { status: 401 });
  // status 를 같이 준다 — 화면이 취소·실패를 "아직 결제 전" 과 가려서 기다리기를 멈춘다
  if (order.status !== 'paid') return NextResponse.json({ status: order.status }, { status: 402 });
  if (!order.subject_hash || !hashes.includes(order.subject_hash)) return NextResponse.json({ error: '결제한 생일과 달라요.' }, { status: 409 });
  // 저장된 글이 먼저다 — 지시문 버전이 올라도 산 글을 다시 쓰지 않는다 (플랜 5 W3). 근거 표는 글을 쓸 때의 상황으로 다시 계산한다
  if (order.report) {
    const ctx = (order.report as { ctx?: { love?: unknown; data?: unknown; chart?: unknown } }).ctx;
    // 글을 쓸 때의 계산값을 같이 남겨 둔다 — 다시 들어올 때 시각을 조금 달리 넣어도(시진 가운데 시각 등) 글과 표가 어긋나지 않는다
    if (ctx?.data) return NextResponse.json({ data: ctx.data, text: order.report, chart: ctx.chart });
    const love: LoveStatus | null = isLoveStatus(ctx?.love) ? ctx.love : null;
    return NextResponse.json({ data: reportDataFor(p, love), text: order.report, chart: report2027Chart(p, love) });
  }

  // 쓰는 중 표시 — 1분쯤 걸려서 끊기거나 새로고침한 화면이 다시 청한다. 없으면 같은 글을 두 번 쓰고 덮어쓴다. 함수가 죽어도 3분 뒤 풀린다
  const lockKey = `saju:report2027:writing:${order.order_id}`;
  if (await kvGet(lockKey)) return NextResponse.json(GENERATING_BODY, { status: 409 });
  await kvSet(lockKey, '1', 180);
  try {
    const love = body.love ?? null;
    const out = await generateReport2027(p, null, body.situation ?? null, love);
    const chart = report2027Chart(p, love);
    // 생일 원문은 남기지 않는다 — 계산값(점수·여덟 글자)과 고른 상황만 글과 같이 둔다
    await db.from('saju_purchases').update({
      report: { ...out.text, ctx: { love, situation: body.situation ?? null, data: out.data, chart } }, report_version: REPORT_PROMPT_VERSION,
    }).eq('order_id', order.order_id);
    console.info(`[report2027] ${order.order_id} quality=${JSON.stringify(out.quality)} dropped=${out.dropped.length}`);
    // 무엇이 왜 지워졌는지 — 숫자만으로는 "할 것이 전부 기본 문장" 같은 일을 뒤에서 알 수 없었다 (2026-12-28)
    if (out.dropped.length) console.info(`[report2027] ${order.order_id} dropped=${JSON.stringify(out.dropped.map(d => `${d.where}: ${d.why}`))}`);
    return NextResponse.json({ data: out.data, text: out.text, chart });
  } catch (e) {
    if (e instanceof MonthlyCapError) return NextResponse.json({ error: '지금 풀이를 만들 수 없어요. 결제는 그대로 남아 있으니 잠시 뒤 다시 열어 주세요.' }, { status: 503 });
    console.error('[report2027] 생성 실패', e);
    return NextResponse.json({ error: '풀이를 만들지 못했어요. 결제는 그대로 남아 있으니 다시 열어 주세요.' }, { status: 500 });
  } finally { await kvDel(lockKey); }
}
