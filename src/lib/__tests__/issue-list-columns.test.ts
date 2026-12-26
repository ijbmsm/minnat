import { describe, expect, it } from "vitest";
import { ISSUE_LIST_COLUMNS } from "../data";

const cols = ISSUE_LIST_COLUMNS.split(",").map((c) => c.trim());

describe("ISSUE_LIST_COLUMNS", () => {
  it("상세 화면 전용 무거운 칸을 받지 않는다", () => {
    for (const heavy of ["ai_analysis", "validation_errors", "verification_note", "prompt_hash", "raw_article_id", "*"]) {
      expect(cols).not.toContain(heavy);
    }
  });
  it("목록·점수 계산에 쓰는 칸은 남긴다", () => {
    for (const need of ["id", "title", "summary", "camp", "category", "published_at", "actor_name", "event_id",
      "coverage_count", "headline_days", "cross_verified_sources", "criminal_stage", "position_weight", "source_tier", "easy"]) {
      expect(cols).toContain(need);
    }
  });
  it("같은 칸을 두 번 적지 않는다", () => {
    expect(new Set(cols).size).toBe(cols.length);
  });
});
