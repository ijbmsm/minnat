import type { SimilarCase } from "@/types";

/**
 * 비슷한 기록 순서 — 임베딩 유사도만으로 고르면 허위사실 공표 기소에 대장동 배임이 나오는 등
 * 체감 관련성이 낮았다. 같은 사람 → 같은 단계 → 유사도 순으로 고른다 (2026-12-20 UX 목록 개선 8).
 */
export function rankSimilar(
  cases: SimilarCase[],
  current: { actor?: string | null; stage?: string | null },
  limit = 3,
): SimilarCase[] {
  const actor = (current.actor ?? "").trim();
  const stage = current.stage ?? null;
  const score = (c: SimilarCase) =>
    (actor && (c.actor_name ?? "").trim() === actor ? 2 : 0) + (stage && c.criminal_stage === stage ? 1 : 0);
  return cases
    .map((c, i) => ({ c, i, s: score(c) }))
    .sort((a, b) => b.s - a.s || b.c.similarity - a.c.similarity || a.i - b.i)
    .slice(0, limit)
    .map((x) => x.c);
}
