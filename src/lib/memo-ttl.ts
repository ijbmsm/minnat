/**
 * 서버 메모리에 잠깐 저장해 두는 캐시 (요청 사이에 살아 있다).
 *
 * react `cache()` 는 한 번의 렌더 안에서만 같은 값을 돌려준다. 그래서 기사 화면을 그릴 때마다
 * 용어 사전 전체·사안 전체를 Supabase 에서 다시 받아, 무료 요금제 전송량(월 5GB)을 넘겼다
 * (2026-12-23 막힘. 하루 9천 번 넘게 같은 목록을 받았다).
 *
 * 같은 서버 인스턴스 안에서는 ttl 동안 한 번만 읽는다. 동시에 들어온 요청은 같은 조회를 기다린다.
 * Vercel 데이터 캐시를 쓰지 않는 건, 큰 목록은 읽을 때마다 8KB 단위로 요금이 붙어서다.
 *
 * `load` 가 null 을 돌려주면(조회 실패) 저장하지 않는다 — 빈 목록이 ttl 동안 굳지 않게.
 */
export function memoTTL<T>(load: () => Promise<T | null>, ttlMs: number, now: () => number = Date.now) {
  let value: T | null = null;
  let savedAt = 0;
  let inflight: Promise<T | null> | null = null;

  return async function get(): Promise<T | null> {
    if (value !== null && now() - savedAt < ttlMs) return value;
    if (inflight) return inflight;
    inflight = (async () => {
      try {
        const v = await load();
        if (v !== null) {
          value = v;
          savedAt = now();
          return v;
        }
        // 조회 실패: 이전 값이 있으면 그걸 쓴다 (오래됐어도 빈 화면보다 낫다)
        return value;
      } catch {
        return value;
      } finally {
        inflight = null;
      }
    })();
    return inflight;
  };
}
