import { describe, it, expect } from "vitest";
import { arcStage } from "../story-arc";

// minnat-crawler tests/test_storyline_structure.py STAGE_TABLE 과 같은 표 — 원고 검사가 이 역할로 글을 검사한다.
// 한쪽만 고치면 화면 표지와 원고 역할이 어긋난다.
const STAGE_TABLE: [number, number, "ongoing" | "closed", string][] = [
  [0, 1, "ongoing", "지금"], [0, 1, "closed", "결말"],
  [0, 2, "ongoing", "발단"], [1, 2, "ongoing", "지금"], [1, 2, "closed", "결말"],
  [0, 3, "ongoing", "발단"], [1, 3, "ongoing", "전개"], [2, 3, "closed", "결말"],
  [0, 4, "ongoing", "발단"], [1, 4, "ongoing", "전개"], [2, 4, "ongoing", "전환"], [3, 4, "ongoing", "지금"],
  [0, 5, "closed", "발단"], [1, 5, "closed", "전개"], [2, 5, "closed", "전개"],
  [3, 5, "closed", "전환"], [4, 5, "closed", "결말"],
];

describe("arcStage — 크롤러와 같은 표", () => {
  it.each(STAGE_TABLE)("%i/%i %s → %s", (i, total, status, want) => {
    expect(arcStage(i, total, status)).toBe(want);
  });
});

describe("arcStage", () => {
  it("한 장짜리는 상태만 본다", () => {
    expect(arcStage(0, 1, "ongoing")).toBe("지금");
    expect(arcStage(0, 1, "closed")).toBe("결말");
  });
  it("세 장: 발단 → 전개 → 지금", () => {
    expect([0, 1, 2].map(i => arcStage(i, 3, "ongoing"))).toEqual(["발단", "전개", "지금"]);
  });
  it("다섯 장 종결: 마지막 앞이 전환", () => {
    expect([0, 1, 2, 3, 4].map(i => arcStage(i, 5, "closed"))).toEqual(["발단", "전개", "전개", "전환", "결말"]);
  });
});
