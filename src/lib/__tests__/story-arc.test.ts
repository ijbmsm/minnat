import { describe, it, expect } from "vitest";
import { arcStage } from "../story-arc";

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
