/**
 * POST /api/t — 1st-party 측정 비콘. 브라우저가 navigator.sendBeacon 으로 보낸다.
 * 실패해도 화면에는 영향이 없다 (항상 204). 봇·모르는 이벤트는 조용히 버린다.
 */
import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/service';
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { ipHashFrom } from '@/lib/saju/credits';
import { cleanId, cleanPath, cleanProps, deviceOf, isBotUA, isSiteEvent, referrerHost } from '@/lib/site-events';

const limiter = process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  ? new Ratelimit({ redis: Redis.fromEnv(), limiter: Ratelimit.slidingWindow(240, '10 m'), prefix: 'rl:t' })
  : null;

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

  if (limiter) {
    const key = (await ipHashFrom(req.headers)) ?? 'noip';
    try {
      const { success } = await limiter.limit(key);
      if (!success) return NO_CONTENT();
    } catch { /* 레디스가 죽어도 측정은 계속 */ }
  }

  const src = typeof body.src === 'string' ? body.src.toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 40) || null : null;

  try {
    await createServiceClient().from('site_events').insert({
      event: body.e,
      path: cleanPath(body.p),
      visitor_id: cleanId(body.v),
      session_id: cleanId(body.s),
      referrer: referrerHost(typeof body.r === 'string' ? body.r : null, req.nextUrl.hostname),
      source: src,
      device: deviceOf(ua),
      country: req.headers.get('x-vercel-ip-country')?.slice(0, 2) ?? null,
      props: cleanProps(body.props),
    });
  } catch (err) {
    console.warn('[api/t] insert 실패', err instanceof Error ? err.message : err);
  }
  return NO_CONTENT();
}
