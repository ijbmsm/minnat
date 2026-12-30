/**
 * 로그인 없는 오늘의 사주 — 기기마다 하루 한 번 (2026-12-24 사용자 결정). 서버 전용.
 * 왜: 첫 무료 글 앞에 로그인을 세워 두면 결제 창까지 오는 사람이 없다. 12-30 광고 손님은 일곱 중 여섯이 그 로그인에서 나갔다.
 *
 * 세는 것 셋: 기기(쿠키) 1 · IP 5 · 서비스 전체 50. 예전에는 IP 하나로만 세서 통신사 주소를 나눠 쓰는 남이 본 것으로 막힐 수 있었다.
 * IP 와 전체 상한은 쿠키를 지워 가며 부르는 것을 막는다 (월 호출 상한 800 을 한 사람이 다 쓰지 못하게).
 * 셀 수 없으면(DB 오류) 열지 않는다. 월 호출 상한(spend.ts)도 그대로 건다.
 * 계정이 없어 저장하지 않는다. 같은 원국·같은 날은 공용 캐시에서 나가고 세지 않는다.
 */
import { createHash, randomUUID } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { createServiceClient } from '@/lib/supabase/service';
import { kvDel, kvGet, kvSet } from '@/lib/pg-kv';
import { cacheGet, cacheSet } from './cache';
import { kstToday } from './credits';
import { SAJU_ERROR } from './error-copy';
import { GENERATING_BODY } from './pipeline';
import { MonthlyCapError, releaseLLMCall, reserveLLMCall } from './spend';

export const ANON_LIMIT = { device: 1, ip: 5, all: 50 } as const;
const COOKIE = 'sj_anon';
const LOCK_SEC = 180;
const hash = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 32);

/** 셋을 차례로 센다. 하나라도 넘으면 앞에서 센 것을 되돌린다. device 를 마지막에 — 기기가 막힌 것만 "오늘 이미 봤다" 다 */
export async function takeAnon(
  who: { device: string; ip: string },
  db: { take: (who: string, limit: number) => Promise<boolean | null>; giveBack: (who: string) => Promise<void> },
): Promise<{ ok: true; undo: () => Promise<void> } | { ok: false; reason: 'anon_used' | 'anon_closed' }> {
  const steps: [string, number, 'anon_used' | 'anon_closed'][] = [
    ['all', ANON_LIMIT.all, 'anon_closed'], [who.ip, ANON_LIMIT.ip, 'anon_closed'], [who.device, ANON_LIMIT.device, 'anon_used'],
  ];
  const done: string[] = [];
  const undo = async () => { for (const w of done.splice(0)) await db.giveBack(w); };
  for (const [w, limit, reason] of steps) {
    const ok = await db.take(w, limit);
    if (ok !== true) { await undo(); return { ok: false, reason: ok === false ? reason : 'anon_closed' }; }
    done.push(w);
  }
  return { ok: true, undo };
}

export async function anonToday<S>(req: NextRequest, a: {
  cacheKey: string; cacheTtl?: number;
  /** 저장됐는지만 묻는다 — 새로 쓰지도 세지도 않는다 */
  peek: boolean;
  write: () => Promise<S[]>;
  respond: (sections: S[], cached: boolean) => object;
}): Promise<NextResponse> {
  const hit = await cacheGet(a.cacheKey);
  if (hit) {
    try { const secs = JSON.parse(hit) as S[]; if (secs.length) return NextResponse.json(a.respond(secs, true)); } catch { /* 깨진 캐시는 새로 쓴다 */ }
  }
  // 쓰는 중 표시 — 새로고침한 사람이 "오늘 이미 봤어요" 로 막히지 않고 쓰던 글을 기다리게 한다. 함수가 죽어도 3분 뒤 풀린다
  const lockKey = `saju:anon:writing:${a.cacheKey}`;
  const writing = !!(await kvGet(lockKey));
  if (a.peek) return NextResponse.json({ pending: true, generating: writing }, { status: 202 });
  if (writing) return NextResponse.json(GENERATING_BODY, { status: 409 });

  const day = kstToday();
  const cookie = req.cookies.get(COOKIE)?.value;
  const device = cookie && /^[0-9a-f-]{36}$/.test(cookie) ? cookie : randomUUID();
  const withCookie = (res: NextResponse) => {
    if (device !== cookie) res.cookies.set(COOKIE, device, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 180 * 86400 });
    return res;
  };
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? '127.0.0.1';
  const db = createServiceClient();
  const taken = await takeAnon({ device: hash(`saju-anon-device:${device}`), ip: hash(`saju-anon:${ip}`) }, {
    take: async (who, limit) => {
      try {
        const { data, error } = await db.rpc('saju_anon_take', { p_day: day, p_who: who, p_limit: limit });
        if (error) { console.warn('[saju] 로그인 없는 오늘의 사주 — 횟수를 셀 수 없어 닫는다:', error.message); return null; }
        return data === true;
      } catch (err) { console.warn('[saju] 로그인 없는 오늘의 사주 — 횟수를 셀 수 없어 닫는다:', String(err).slice(0, 120)); return null; }
    },
    giveBack: async (who) => { try { await db.rpc('saju_anon_giveback', { p_day: day, p_who: who }); } catch { /* 못 돌려줘도 내일 다시 열린다 */ } },
  });
  if (!taken.ok) return withCookie(NextResponse.json({ error: SAJU_ERROR.login, reason: taken.reason }, { status: 401 }));

  try { await reserveLLMCall(null); }
  catch (err) {
    await taken.undo();
    if (err instanceof MonthlyCapError) return NextResponse.json({ error: 'monthly_cap', message: '이번 달 준비된 풀이가 다 나갔어요. 다음 달 1일에 다시 열려요.' }, { status: 503 });
    throw err;
  }
  await kvSet(lockKey, '1', LOCK_SEC);
  try {
    const sections = await a.write();
    await cacheSet(a.cacheKey, JSON.stringify(sections), a.cacheTtl);
    return withCookie(NextResponse.json(a.respond(sections, false)));
  } catch (err) {
    await releaseLLMCall(null);
    await taken.undo();
    console.error(`[saju] 로그인 없는 오늘의 사주 실패: ${err instanceof Error ? err.message : err}`);
    return NextResponse.json({ error: SAJU_ERROR.aiFailed }, { status: 502 });
  } finally { await kvDel(lockKey); }
}
