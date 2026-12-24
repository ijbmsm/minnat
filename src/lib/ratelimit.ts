/**
 * 횟수 제한 — Postgres (lib/pg-kv.ts, supabase/062).
 * 2026-12-24 까지는 Upstash Redis 였다. 부르는 쪽 모양(createLimiter·checkRateLimit)은 그대로 뒀다.
 * 창은 고정 창이다 (예전엔 미끄러지는 창): "10분에 5번" 은 10분 칸마다 5번이라, 칸이 넘어가는 순간에는 잠깐 두 배까지 통과할 수 있다.
 */
import { rateTake } from "@/lib/pg-kv";

export interface Limiter { prefix: string; requests: number; windowSec: number }

const UNIT: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };

/** window: "10 m", "1 d" 처럼 숫자 + 단위(s·m·h·d) */
export function createLimiter(prefix: string, requests: number, window: string): Limiter {
  const m = /^(\d+)\s*([smhd])$/.exec(window.trim());
  if (!m) throw new Error(`ratelimit window 형식 오류: ${window}`);
  return { prefix: `rl:${prefix}`, requests, windowSec: Number(m[1]) * UNIT[m[2]] };
}

export const postLimiter = createLimiter("post", 5, "10 m");
export const likeLimiter = createLimiter("like", 30, "1 m");
export const reportLimiter = createLimiter("report", 3, "10 m");

export async function checkRateLimit(
  limiter: Limiter | null,
  key: string
): Promise<{ allowed: boolean; remaining?: number }> {
  if (!limiter) return { allowed: true };
  // 세지 못하면(DB 오류) 통과시킨다 — 글쓰기·좋아요·궁합 링크가 통째로 막히지 않게. 실패는 pg-kv 가 로그로 남긴다
  const ok = await rateTake(`${limiter.prefix}:${key}`, limiter.requests, limiter.windowSec);
  return { allowed: ok !== false };
}
