/**
 * 전송량 계기판 — 공개 Supabase 조회가 돌려받는 바이트를 테이블(또는 RPC)별로 더한다.
 *
 * 2026-12-23 무료 한도(5GB) 초과로 사이트·크롤러가 4시간 내려갔다. 그런데 무엇이 전송량을
 * 쓰는지 잴 방법이 없었다: pg_stat_statements 는 PostgREST 응답을 json 한 줄로 묶어 rows=1 이고,
 * Supabase 로그에도 응답 크기가 없다. 그래서 응답을 받는 쪽(Next 서버 함수)에서 직접 센다.
 *
 * - 함수 인스턴스마다 메모리에 더해 두고, 10분이 지나면 다음 요청 때 한 줄 로그로 내보낸다.
 *   Vercel 런타임 로그에서 "[egress]" 로 찾는다. 인스턴스가 여럿이면 줄도 여럿 — 합쳐서 본다.
 * - 한 번에 큰 응답(256KB 이상)은 바로 한 줄 남긴다. 줄일 대상을 찾는 게 목적이다.
 * - 바이트는 content-length 가 있으면 그것(압축 후, 실제 전송량에 가깝다), 없으면 본문 길이
 *   (압축 전, 위쪽 추정치)다. 어느 쪽인지 줄에 적는다.
 * - 본문은 읽기만 하고(clone) 원래 응답은 그대로 넘긴다. 실패해도 조회에는 영향이 없다.
 */

export const EGRESS_FLUSH_MS = 10 * 60 * 1000;
export const EGRESS_BIG_BYTES = 256 * 1024;

type Bucket = { bytes: number; calls: number; estimated: number };

export type EgressMeter = {
  fetch: typeof fetch;
  /** 테스트·디버그용: 지금까지 쌓인 값 */
  snapshot: () => Record<string, Bucket>;
  flush: () => void;
};

/** /rest/v1/issues?select=… → issues, /rest/v1/rpc/match_x → rpc:match_x, 그 밖 → 경로 첫 두 칸 */
export function egressKey(url: string): string {
  let path: string;
  try {
    path = new URL(url).pathname;
  } catch {
    return "unknown";
  }
  const rpc = path.match(/^\/rest\/v1\/rpc\/([^/]+)/);
  if (rpc) return `rpc:${rpc[1]}`;
  const table = path.match(/^\/rest\/v1\/([^/]+)/);
  if (table) return table[1];
  return path.split("/").filter(Boolean).slice(0, 2).join("/") || "/";
}

export function createEgressMeter(
  baseFetch: typeof fetch = fetch,
  opts: { now?: () => number; log?: (line: string) => void; flushMs?: number; bigBytes?: number } = {},
): EgressMeter {
  const now = opts.now ?? Date.now;
  const log = opts.log ?? ((line: string) => console.log(line));
  const flushMs = opts.flushMs ?? EGRESS_FLUSH_MS;
  const bigBytes = opts.bigBytes ?? EGRESS_BIG_BYTES;

  let buckets: Record<string, Bucket> = {};
  let since = now();

  function flush() {
    const entries = Object.entries(buckets).sort((a, b) => b[1].bytes - a[1].bytes);
    if (entries.length > 0) {
      const total = entries.reduce((s, [, b]) => s + b.bytes, 0);
      const top = entries.slice(0, 12).map(([k, b]) => ({ k, kb: Math.round(b.bytes / 1024), n: b.calls, est: b.estimated }));
      log(`[egress] window_s=${Math.round((now() - since) / 1000)} total_kb=${Math.round(total / 1024)} ${JSON.stringify(top)}`);
    }
    buckets = {};
    since = now();
  }

  function add(key: string, bytes: number, estimated: boolean) {
    const b = (buckets[key] ??= { bytes: 0, calls: 0, estimated: 0 });
    b.bytes += bytes;
    b.calls += 1;
    if (estimated) b.estimated += 1;
    if (bytes >= bigBytes) log(`[egress] big key=${key} kb=${Math.round(bytes / 1024)} est=${estimated}`);
    if (now() - since >= flushMs) flush();
  }

  const metered: typeof fetch = async (input, init) => {
    const res = await baseFetch(input, init);
    try {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const key = egressKey(url);
      const len = Number(res.headers.get("content-length"));
      if (Number.isFinite(len) && len > 0) {
        add(key, len, false);
      } else if (res.body) {
        res
          .clone()
          .arrayBuffer()
          .then((buf) => add(key, buf.byteLength, true))
          .catch(() => {});
      } else {
        add(key, 0, false);
      }
    } catch {
      // 계기판 실패는 조회에 영향을 주지 않는다
    }
    return res;
  };

  return { fetch: metered, snapshot: () => structuredClone(buckets), flush };
}
