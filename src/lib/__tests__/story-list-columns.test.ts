import { describe, expect, it } from "vitest";
import { STORY_LIST_COLUMNS } from "../stories";

const cols = STORY_LIST_COLUMNS.split(",").map((c) => c.trim());

describe("STORY_LIST_COLUMNS", () => {
  it("상세 화면만 쓰는 긴 칸을 받지 않는다", () => {
    for (const heavy of ["lead", "outcome", "figures", "people", "flow", "easy", "*"]) expect(cols).not.toContain(heavy);
  });
  it("목록 카드(toSummary)가 쓰는 칸은 남긴다", () => {
    for (const need of ["id", "slug", "title", "blurb", "camp", "status", "status_label", "started_at", "ended_at", "updated_at"]) {
      expect(cols).toContain(need);
    }
  });
});
