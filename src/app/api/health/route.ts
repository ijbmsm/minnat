/**
 * GET /api/health — 실서버가 Redis(캐시·횟수 제한)에 붙는지 확인하는 점검용.
 * 값이나 주소는 내보내지 않는다. 쓰기는 30초 뒤 사라지는 점검 키 하나뿐이다.
 */
import { NextResponse } from 'next/server';
import { Redis } from '@upstash/redis';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse> {
  const started = Date.now();
  let redis: 'ok' | 'down' | 'off' = 'off';
  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    try {
      const r = Redis.fromEnv({ retry: { retries: 0, backoff: () => 0 } });
      const key = `health:${started}`;
      await r.set(key, '1', { ex: 30 });
      redis = (await r.get<string | number>(key)) != null ? 'ok' : 'down';
    } catch {
      redis = 'down';
    }
  }
  return NextResponse.json(
    { redis, ms: Date.now() - started },
    { status: redis === 'down' ? 503 : 200, headers: { 'Cache-Control': 'no-store' } },
  );
}
