/**
 * GET /api/health — 실서버가 캐시·횟수 제한 저장소(Postgres, supabase/062)에 붙는지 확인하는 점검용.
 * 값이나 주소는 내보내지 않는다. 쓰기는 30초 뒤 사라지는 점검 키 하나뿐이다.
 * (2026-12-24 까지는 Redis 를 봤다. 응답의 store 가 예전 redis 자리다)
 */
import { NextResponse } from 'next/server';
import { kvGet, kvSet, rateTake } from '@/lib/pg-kv';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse> {
  const started = Date.now();
  const key = `health:${started}`;
  const wrote = await kvSet(key, '1', 30);
  const read = wrote ? (await kvGet(key)) === '1' : false;
  const rate = await rateTake('health', 1000, 60);
  const store: 'ok' | 'down' = read && rate !== null ? 'ok' : 'down';
  return NextResponse.json(
    { store, ms: Date.now() - started },
    { status: store === 'down' ? 503 : 200, headers: { 'Cache-Control': 'no-store' } },
  );
}
