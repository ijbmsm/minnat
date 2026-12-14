import { describe, expect, it } from "vitest";
import { electionDates, inElectionBlackout, normalizeSide, splitPercent } from "@/lib/debate-rules";

describe("inElectionBlackout", () => {
  const dates = ["2028-04-12"];
  it("선거일 전 6일 0시(KST)부터 막는다", () => {
    expect(inElectionBlackout(new Date("2028-04-05T23:59:00+09:00"), dates)).toBe(false);
    expect(inElectionBlackout(new Date("2028-04-06T00:00:00+09:00"), dates)).toBe(true);
  });
  it("투표 마감(18시)까지 막고 그 뒤엔 푼다", () => {
    expect(inElectionBlackout(new Date("2028-04-12T17:59:00+09:00"), dates)).toBe(true);
    expect(inElectionBlackout(new Date("2028-04-12T18:01:00+09:00"), dates)).toBe(false);
  });
  it("평소엔 열려 있다", () => {
    expect(inElectionBlackout(new Date("2026-12-14T12:00:00+09:00"), dates)).toBe(false);
  });
});

describe("electionDates", () => {
  it("환경변수로 덮어쓴다", () => {
    expect(electionDates("2027-06-02, 2028-04-12")).toEqual(["2027-06-02", "2028-04-12"]);
  });
  it("이상한 값이면 기본값", () => {
    expect(electionDates("soon")).toEqual(["2028-04-12"]);
  });
});

describe("splitPercent", () => {
  it("합이 100", () => {
    const [a, b] = splitPercent(1, 2);
    expect(a + b).toBe(100);
    expect(splitPercent(0, 0)).toEqual([0, 0]);
  });
});

describe("normalizeSide", () => {
  it("빈 논거를 버리고 라벨이 없으면 null", () => {
    expect(normalizeSide({ label: "그렇다", position: "p", arguments: [{ text: "", issue_ids: [] }, { text: "근거", issue_ids: ["x", 3] }] }))
      .toEqual({ label: "그렇다", position: "p", arguments: [{ text: "근거", issue_ids: ["x"] }] });
    expect(normalizeSide({ label: "", arguments: [{ text: "a" }] })).toBeNull();
    expect(normalizeSide(null)).toBeNull();
  });
});
