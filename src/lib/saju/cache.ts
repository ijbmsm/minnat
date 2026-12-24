/**
 * 사주 풀이 캐시 — Postgres (lib/pg-kv.ts, supabase/062). 서버 전용.
 *
 * 캐시는 "있으면 좋은 것" 이지 서비스의 전제가 아니다. 읽기·쓰기가 실패해도 풀이는 계속 나와야 한다.
 * 그래서 모든 호출을 삼켜서 null 로 돌린다. 실패는 로그로만 남긴다.
 * 2026-12-24 까지는 Upstash Redis 였다 — 무료 DB 가 지워져 두 번 조용히 꺼졌다.
 */
import { kvDel, kvGet, kvSet, rateTake } from '@/lib/pg-kv';

export function cacheEnabled(): boolean {
  return !!process.env.SUPABASE_SERVICE_KEY;
}

export async function cacheGet(key: string): Promise<string | null> {
  return kvGet(key);
}

export async function cacheSet(key: string, value: string, ttlSeconds?: number): Promise<void> {
  await kvSet(key, value, ttlSeconds);
}

export async function cacheDel(key: string): Promise<void> {
  await kvDel(key);
}

/** 횟수 제한 — 셀 수 없으면 통과시킨다 (대신 로그인·크레딧·월 호출 상한이 남용을 막는다). */
export async function rateLimitOk(key: string, limit: number, windowSec: number): Promise<boolean> {
  return (await rateTake(key, limit, windowSec)) !== false;
}
