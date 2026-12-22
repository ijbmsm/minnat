import { describe, it, expect } from "vitest";
import { partyLabel } from "@/lib/party-label";

describe("partyLabel", () => {
  it("실제 정당명이 있으면 그걸 쓴다", () => {
    expect(partyLabel({ party_name: "조국혁신당", party: { name: "더불어민주당" } })).toBe("조국혁신당");
  });
  it("비어 있으면 진영 쪽 정당 이름으로 돌아간다", () => {
    expect(partyLabel({ party_name: null, party: { name: "국민의힘" } })).toBe("국민의힘");
    expect(partyLabel({ party_name: "  ", party: [{ name: "더불어민주당" }] })).toBe("더불어민주당");
  });
  it("아무것도 없으면 null", () => {
    expect(partyLabel(null)).toBeNull();
    expect(partyLabel({ party: null })).toBeNull();
  });
});
