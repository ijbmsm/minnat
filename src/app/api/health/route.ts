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
  let reason: string | undefined;
  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    // 값은 내보내지 않고 형태만 본다: 주소가 https REST 주소인지, 앞뒤 공백·따옴표가 붙었는지.
    const url = process.env.UPSTASH_REDIS_REST_URL;
    if (!/^https:\/\//.test(url)) reason = 'url_not_https_rest';
    else if (url !== url.trim() || /["']/.test(url)) reason = 'url_has_space_or_quote';
    try {
      const r = Redis.fromEnv({ retry: { retries: 0, backoff: () => 0 } });
      const key = `health:${started}`;
      await r.set(key, '1', { ex: 30 });
      redis = (await r.get<string | number>(key)) != null ? 'ok' : 'down';
    } catch (e) {
      redis = 'down';
      const msg = e instanceof Error ? e.message : String(e);
      // 토큰은 오류 문구에 들어가지 않는다. 원인 분류만 돌려준다.
      reason ??= /ENOTFOUND|getaddrinfo/i.test(msg) ? 'host_not_found'
        : /unauthori|WRONGPASS|invalid.*token|401/i.test(msg) ? 'auth_failed'
        : /NOPERM|read.?only/i.test(msg) ? 'token_read_only'
        : 'other';
      console.error('[health] redis check failed:', reason, msg.slice(0, 200));
    }
  }
  return NextResponse.json(
    { redis, ...(reason ? { reason } : {}), ms: Date.now() - started },
    { status: redis === 'down' ? 503 : 200, headers: { 'Cache-Control': 'no-store' } },
  );
}
