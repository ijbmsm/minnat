import { describe, it, expect } from "vitest";
import { partyLabel, recentPartyLabel } from "@/lib/party-label";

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


describe("recentPartyLabel", () => {
  const now = new Date("2026-12-23T00:00:00Z");
  it("최근 기사엔 지금 정당 이름", () => {
    expect(recentPartyLabel("2026-10-25T00:00:00Z", "조국혁신당", now)).toBe("조국혁신당");
  });
  it("180일 넘은 기사엔 붙이지 않는다 (2019년 조국 기사에 2024년 창당 정당 X)", () => {
    expect(recentPartyLabel("2019-10-24T00:00:00Z", "조국혁신당", now)).toBeNull();
  });
  it("이름이나 날짜가 없으면 null", () => {
    expect(recentPartyLabel("2026-12-01T00:00:00Z", null, now)).toBeNull();
    expect(recentPartyLabel(null, "개혁신당", now)).toBeNull();
    expect(recentPartyLabel("not-a-date", "개혁신당", now)).toBeNull();
  });
});
