import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createEgressMeter } from "./egress-meter";

/**
 * 공개 읽기 전용 클라이언트 — anon 키, 쿠키 없음.
 *
 * 공개 페이지(정치·이슈·사안·정치인)의 데이터 조회는 이걸 쓴다.
 * supabase/server.ts 의 createClient() 는 cookies() 를 읽는데, 페이지 렌더 중에
 * cookies() 를 한 번이라도 부르면 Next 가 그 페이지를 동적 렌더로 바꿔
 * `export const revalidate = 300` 이 무시된다 (2026-11-03 실측: 매 요청 MISS, TTFB 2.4s).
 * 로그인 사용자별 데이터가 필요한 곳(API·마이페이지·사주)은 계속 server.ts 를 쓴다.
 */
let client: SupabaseClient | null = null;

/**
 * 요청 하나가 기다리는 최대 시간.
 *
 * 2026-12-20 05:05~08:00Z: 크롤러가 처음 보는 사건·정치인 페이지를 한꺼번에 열어(ISR 첫 렌더)
 * DB 요청이 5분에 5만 건까지 치솟았고, PostgREST 연결 풀이 바닥나(PGRST003) 응답이 오지 않았다.
 * 이 클라이언트에는 시간 제한이 없어서 페이지 함수가 응답을 300초까지 기다리다 죽었다 — 3시간 동안
 * "Task timed out after 300 seconds" 2,920번. 방문자 쪽 statement_timeout 이 3초라 정상 응답은
 * 그 안에 오므로, 10초를 넘기면 끊고 각 조회의 빈 결과·재시도 경로로 넘긴다.
 */
export const PUBLIC_FETCH_TIMEOUT_MS = 10_000;

/** 호출 쪽이 준 signal 은 그대로 살리고, 시간 제한만 덧붙인다 */
export function fetchWithTimeout(timeoutMs: number, baseFetch: typeof fetch = fetch): typeof fetch {
  return (input, init) => {
    const timeout = AbortSignal.timeout(timeoutMs);
    const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
    return baseFetch(input, { ...init, signal });
  };
}

export function createPublicClient(): SupabaseClient {
  client ??= createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: { persistSession: false, autoRefreshToken: false },
      // 전송량 계기판(egress-meter.ts): 응답 바이트를 테이블별로 더해 10분마다 한 줄 로그
      global: { fetch: fetchWithTimeout(PUBLIC_FETCH_TIMEOUT_MS, createEgressMeter().fetch) },
    },
  );
  return client;
}
