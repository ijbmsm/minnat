/**
 * 캐시와 횟수 제한 — Postgres (supabase/062). 서버 전용.
 *
 * 예전엔 Upstash Redis 였다. 무료 DB 가 안 쓰면 지워져서 2026-09·2026-12 두 번 조용히 꺼졌고,
 * Supabase 를 Pro 로 올린 뒤 Redis 를 걷었다 (2026-12-24 사용자 결정).
 * 캐시·횟수 제한은 "있으면 좋은 것" 이다 — 여기서는 절대 throw 하지 않고, 실패하면 null 을 돌려준다.
 * 실패했을 때 통과시킬지 막을지는 부르는 쪽이 정한다 (lib/ratelimit.ts·saju/cache.ts 는 통과).
 */
import { createServiceClient } from '@/lib/supabase/service';

function warn(op: string, err: unknown): void {
  const msg = err instanceof Error ? err.message : typeof err === 'object' && err && 'message' in err ? String((err as { message: unknown }).message) : String(err);
  console.warn(`[pg-kv] ${op} 실패: ${msg.slice(0, 160)}`);
}

export async function kvGet(key: string): Promise<string | null> {
  try {
    const { data, error } = await createServiceClient().from('app_kv').select('value, expires_at').eq('key', key)
      .maybeSingle<{ value: string; expires_at: string | null }>();
    if (error) { warn(`get ${key}`, error); return null; }
    if (!data || (data.expires_at && new Date(data.expires_at).getTime() < Date.now())) return null;
    return data.value;
  } catch (err) { warn(`get ${key}`, err); return null; }
}

export async function kvSet(key: string, value: string, ttlSeconds?: number): Promise<boolean> {
  try {
    const { error } = await createServiceClient().rpc('app_kv_set', { p_key: key, p_value: value, p_ttl_sec: ttlSeconds ?? null });
    if (error) { warn(`set ${key}`, error); return false; }
    return true;
  } catch (err) { warn(`set ${key}`, err); return false; }
}

export async function kvDel(key: string): Promise<void> {
  try {
    const { error } = await createServiceClient().from('app_kv').delete().eq('key', key);
    if (error) warn(`del ${key}`, error);
  } catch (err) { warn(`del ${key}`, err); }
}

/** 창(windowSec) 안에서 limit 번까지 true, 넘으면 false. 셀 수 없으면 null */
export async function rateTake(key: string, limit: number, windowSec: number): Promise<boolean | null> {
  try {
    const { data, error } = await createServiceClient().rpc('app_rate_take', { p_key: key, p_limit: limit, p_window_sec: windowSec });
    if (error) { warn(`rate ${key}`, error); return null; }
    return data === true;
  } catch (err) { warn(`rate ${key}`, err); return null; }
}
