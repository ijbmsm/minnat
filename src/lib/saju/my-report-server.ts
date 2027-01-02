/**
 * 산 새해 운세를 쓰고 여는 한 곳 — 서버 전용. 결제 통보(feedback)와 산 풀이 화면(2027-report/my)이 같이 쓴다.
 *
 * 글은 결제가 확인되는 순간 서버가 쓴다. 손님이 창을 닫아도 쓰이고, 다시 오면 열려 있다.
 * 그러려면 생일이 필요해서 주문할 때 잠깐 맡아 두고(app_kv, 30일) 다 쓰면 지운다. 주문 장부에는 전처럼 해시만 남는다.
 */
import { createServiceClient } from '@/lib/supabase/service';
import { kvDel, kvGet, kvSet, rateTake } from '@/lib/pg-kv';
import { REPORT_PROMPT_VERSION, type Report2027Text, type Situation } from './report2027-prompt';
import { generateReport2027, report2027Chart, reportDataFor, type ReportPerson } from './report2027-server';
import type { LoveStatus } from './features/love-status';
import type { Report2027Chart, Report2027Data } from './report2027';
import { opensAlone, orderOfKey, type MyOwner, type MyState } from './my-report';

export interface KeptInput { person: ReportPerson; situation: Situation | null; love: LoveStatus | null }
export interface MyReply { state: MyState; owner?: MyOwner; data?: Report2027Data; text?: Report2027Text; chart?: Report2027Chart }

const inputKey = (orderId: string) => `saju:report2027:input:${orderId}`;
const lockKey = (orderId: string) => `saju:report2027:write:${orderId}`;
const busyKey = (orderId: string) => `saju:report2027:busy:${orderId}`;
const triesKey = (orderId: string) => `saju:report2027:tries:${orderId}`;
const failKey = (orderId: string) => `saju:report2027:failed:${orderId}`;
const KEEP_SEC = 30 * 86400;
/** 한 번 쓰는 데 넉넉한 시간 — 이 안에는 다른 요청이 같은 글을 또 쓰지 않는다 */
const LOCK_SEC = 290;
const MAX_TRIES = 4;

/** 글을 쓸 재료를 맡아 둔다. 못 맡으면 false — 그때는 결제를 받지 않는다(돈을 받고 못 쓰는 일이 없게) */
export function keepInput(orderId: string, input: KeptInput): Promise<boolean> {
  return kvSet(inputKey(orderId), JSON.stringify(input), KEEP_SEC);
}

interface Row { order_id: string; product: string; status: string; user_id: string | null; report: (Report2027Text & { ctx?: { data?: Report2027Data; chart?: Report2027Chart } }) | null }
async function rowOf(orderId: string): Promise<Row | null> {
  const { data, error } = await createServiceClient().from('saju_purchases').select('order_id, product, status, user_id, report').eq('order_id', orderId).maybeSingle<Row>();
  // 못 읽은 것을 "없는 주소" 라고 말하지 않는다
  if (error) throw new Error(error.message);
  return data?.product === 'report2027' ? data : null;
}

/** 결제된 주문의 글을 쓴다. 이미 썼거나 누가 쓰는 중이면 아무것도 하지 않는다. 던지지 않는다 */
export async function writeForOrder(orderId: string): Promise<void> {
  let mine = false;
  try {
    const row = await rowOf(orderId);
    if (!row || row.status !== 'paid' || row.report) return;
    // 둘을 같이 본다: 잠금은 동시에 온 요청을 가르고(시각 구간이 바뀌면 풀린다), 표시는 그 구간을 넘겨 쓰는 중인 것을 가린다
    if (await kvGet(busyKey(orderId))) return;
    if (await rateTake(lockKey(orderId), 1, LOCK_SEC) !== true) return;
    mine = true;
    await kvSet(busyKey(orderId), '1', LOCK_SEC);
    if (await rateTake(triesKey(orderId), MAX_TRIES, 86400) === false) { await kvSet(failKey(orderId), '1', 86400); return; }
    const raw = await kvGet(inputKey(orderId));
    if (!raw) { console.error('[report2027] 결제됐는데 쓸 재료가 없다', orderId.slice(0, 24)); await kvSet(failKey(orderId), '1', 86400); return; }
    const { person, situation, love } = JSON.parse(raw) as KeptInput;
    for (let i = 1; i <= 2; i++) {
      try {
        const out = await generateReport2027(person, null, situation, love);
        // 먼저 쓴 글이 있으면 덮지 않는다 — 산 글은 바뀌지 않는다
        const { error } = await createServiceClient().from('saju_purchases').update({
          report: { ...out.text, ctx: { love, situation, data: out.data, chart: report2027Chart(person, love) } }, report_version: REPORT_PROMPT_VERSION,
        }).eq('order_id', orderId).is('report', null);
        if (error) throw new Error(error.message);
        await kvDel(inputKey(orderId)); await kvDel(failKey(orderId));
        console.info(`[report2027] quality=${JSON.stringify(out.quality)} dropped=${JSON.stringify(out.dropped.map(d => `${d.where}: ${d.why}`))}`);
        return;
      } catch (e) { console.error(`[report2027] 생성 실패 (${i}번째)`, e); }
    }
  } catch (e) { console.error('[report2027] 쓰기 준비 실패', e); }
  finally { if (mine) await kvDel(busyKey(orderId)); }
}

/** 이 주소가 지금 보여 줄 것. writing 이면 부르는 쪽이 writeForOrder 를 뒤에서 돌린다 */
export async function myReport(k: string, userId: string | null): Promise<MyReply> {
  const orderId = orderOfKey(k);
  const row = orderId ? await rowOf(orderId) : null;
  if (!row) return { state: 'missing' };
  const owner: MyOwner = !row.user_id ? 'none' : row.user_id === userId ? 'mine' : 'other';
  if (!opensAlone(k) && owner !== 'mine') return { state: userId ? 'missing' : 'login' };
  if (row.status === 'refunded') return { state: 'refunded' };
  if (row.status === 'pending') return { state: 'pending' };
  if (row.status !== 'paid') return { state: 'canceled' };
  if (!row.report) return { state: await kvGet(failKey(row.order_id)) ? 'failed' : 'writing', owner };
  const { ctx, ...text } = row.report;
  if (!ctx?.data) return { state: 'failed', owner };
  return { state: 'ready', owner, text: text as Report2027Text, data: ctx.data, chart: ctx.chart };
}

/** 방금 산 풀이를 계정에 붙인다. 이미 다른 계정에 있으면 그대로 둔다 (주소로는 계속 열린다) */
export async function saveToAccount(k: string, userId: string): Promise<void> {
  const orderId = orderOfKey(k);
  if (!orderId || !opensAlone(k)) return;
  await createServiceClient().from('saju_purchases').update({ user_id: userId }).eq('order_id', orderId).eq('status', 'paid').is('user_id', null);
}

/** 계정이 이 생일로 산 주문을 열 수 있게 채운다 — 글이 없으면 재료를, 예전 글에 계산값이 없으면 계산값을 */
export async function readyOwned(orderId: string, input: KeptInput): Promise<void> {
  const row = await rowOf(orderId);
  if (!row) return;
  if (!row.report) { await keepInput(orderId, input); await kvDel(failKey(orderId)); return; }
  if (row.report.ctx?.data) return;
  await createServiceClient().from('saju_purchases').update({
    report: { ...row.report, ctx: { ...row.report.ctx, love: input.love, data: reportDataFor(input.person, input.love), chart: report2027Chart(input.person, input.love) } },
  }).eq('order_id', orderId);
}
