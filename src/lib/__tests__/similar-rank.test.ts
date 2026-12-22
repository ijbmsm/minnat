import { describe, expect, it } from "vitest";
import { rankSimilar } from "../similar-rank";
import type { SimilarCase } from "@/types";

const c = (id: string, actor: string | null, stage: string | null, similarity: number): SimilarCase =>
  ({
    id,
    representative_issue_id: id,
    actor_name: actor,
    category: "criminal",
    camp: "red",
    summary: null,
    weighted_score: 0,
    criminal_stage: stage,
    first_reported_at: "2026-12-01",
    similarity,
  }) as unknown as SimilarCase;

describe("rankSimilar", () => {
  it("같은 사람 → 같은 단계 → 유사도 순", () => {
    const out = rankSimilar(
      [c("a", "이재명", "indicted", 0.9), c("b", "윤석열", "convicted_2", 0.7), c("c", "이원택", "convicted_2", 0.66), c("d", "윤석열", null, 0.8)],
      { actor: "윤석열", stage: "convicted_2" },
    );
    expect(out.map((x) => x.id)).toEqual(["b", "d", "c"]);
  });
  it("현재 정보가 없으면 유사도 순으로 세 개", () => {
    const out = rankSimilar([c("a", null, null, 0.7), c("b", null, null, 0.9), c("c", null, null, 0.8), c("d", null, null, 0.75)], {});
    expect(out.map((x) => x.id)).toEqual(["b", "c", "d"]);
  });
});
