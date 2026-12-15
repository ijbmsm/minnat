import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

function getRedis() {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
    return null;
  }
  // 레디스가 죽었을 때 재시도로 요청이 몇 초씩 묶이지 않게 한 번만 시도한다.
  return Redis.fromEnv({ retry: { retries: 0, backoff: () => 0 } });
}

export function createLimiter(prefix: string, requests: number, window: string) {
  const redis = getRedis();
  if (!redis) return null;

  return new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(requests, window as Parameters<typeof Ratelimit.slidingWindow>[1]),
    prefix: `rl:${prefix}`,
    // 1.5초 안에 답이 없으면 통과시킨다 (ratelimit 자체 옵션).
    timeout: 1500,
  });
}

export const postLimiter = createLimiter("post", 5, "10 m");
export const likeLimiter = createLimiter("like", 30, "1 m");
export const reportLimiter = createLimiter("report", 3, "10 m");

export async function checkRateLimit(
  limiter: Ratelimit | null,
  key: string
): Promise<{ allowed: boolean; remaining?: number }> {
  if (!limiter) return { allowed: true };

  // 레디스 장애(주소 없음·타임아웃 등)로 글쓰기·좋아요·궁합 링크가 통째로
  // 500이 나지 않게, 제한 확인이 실패하면 통과시키고 로그만 남긴다.
  try {
    const { success, remaining } = await limiter.limit(key);
    return { allowed: success, remaining };
  } catch (err) {
    console.warn("[ratelimit] check failed, allowing request:", (err as Error)?.message ?? err);
    return { allowed: true };
  }
}
