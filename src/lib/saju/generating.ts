/**
 * 풀이 "쓰는 중" 표시 (supabase/044-saju-generating.sql).
 * 새로고침·재진입 뒤 다시 누른 요청이 같은 풀이를 두 번 쓰지 않게 한다.
 * DB 오류(마이그레이션 전 등)는 막지 않는 쪽으로 — 쓰기를 멈추는 것보다 두 번 쓰는 게 낫다.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

/** 이보다 오래된 표시는 죽은 함수가 남긴 것으로 본다 (SQL 의 3분과 맞춘다) */
export const GENERATING_STALE_MS = 3 * 60_000;

export function generationLock(supabase: SupabaseClient, cacheKey: string) {
  return {
    claim: async (): Promise<boolean> => {
      try {
        const { data, error } = await supabase.rpc('saju_claim_generation', { p_cache_key: cacheKey });
        if (error) { console.warn('[saju lock] claim error', error.message); return true; }
        return data !== false;
      } catch { return true; }
    },
    release: async (): Promise<void> => {
      try { await supabase.rpc('saju_release_generation', { p_cache_key: cacheKey }); } catch { /* 3분 뒤 저절로 풀린다 */ }
    },
  };
}

/** 지금 이 풀이를 쓰고 있는지 — 화면이 다시 들어왔을 때 로딩을 이어서 보여 줄지 정한다 */
export async function isGenerating(supabase: SupabaseClient, userId: string, cacheKey: string): Promise<boolean> {
  try {
    const { data } = await supabase
      .from('saju_generating')
      .select('started_at')
      .eq('user_id', userId)
      .eq('cache_key', cacheKey)
      .maybeSingle<{ started_at: string }>();
    return !!data && Date.now() - new Date(data.started_at).getTime() < GENERATING_STALE_MS;
  } catch { return false; }
}
