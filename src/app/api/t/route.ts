/**
 * POST /api/t — 1st-party 측정 비콘. 브라우저가 navigator.sendBeacon 으로 보낸다.
 * 실패해도 화면에는 영향이 없다 (항상 204). 봇·모르는 이벤트는 조용히 버린다.
 */
import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/service';
import { rateTake } from '@/lib/pg-kv';
import { ipHashFrom } from '@/lib/saju/credits';
import { cleanId, cleanPath, cleanProps, deviceOf, inAppOf, isBotUA, isSiteEvent, referrerHost } from '@/lib/site-events';

const NO_CONTENT = () => new NextResponse(null, { status: 204 });

export async function POST(req: NextRequest): Promise<NextResponse> {
  const ua = req.headers.get('user-agent');
  if (isBotUA(ua)) return NO_CONTENT();

  let body: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 4000) return NO_CONTENT();
    body = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return NO_CONTENT();
  }
  if (!isSiteEvent(body.e)) return NO_CONTENT();

  {
    // 10분에 240번까지. 세지 못해도 측정은 계속한다
    const key = (await ipHashFrom(req.headers)) ?? 'noip';
    if ((await rateTake(`rl:t:${key}`, 240, 600)) === false) return NO_CONTENT();
  }

  const src = typeof body.src === 'string' ? body.src.toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 40) || null : null;

  try {
    const row = {
      event: body.e,
      path: cleanPath(body.p),
      visitor_id: cleanId(body.v),
      session_id: cleanId(body.s),
      referrer: referrerHost(typeof body.r === 'string' ? body.r : null, req.nextUrl.hostname),
      source: src,
      device: deviceOf(ua),
      in_app: inAppOf(ua),
      country: req.headers.get('x-vercel-ip-country')?.slice(0, 2) ?? null,
      props: cleanProps(body.props),
    };
    const db = createServiceClient();
    const { error } = await db.from('site_events').insert(row);
    // 068 전 DB(in_app 칸 없음)에서도 기록이 끊기지 않게 칸을 빼고 한 번 더 넣는다
    if (error && /in_app/.test(error.message)) {
      const { in_app: _drop, ...rest } = row;
      void _drop;
      await db.from('site_events').insert(rest);
    }
  } catch (err) {
    console.warn('[api/t] insert 실패', err instanceof Error ? err.message : err);
  }
  return NO_CONTENT();
}
