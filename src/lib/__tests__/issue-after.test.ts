import { describe, it, expect } from "vitest";
import { pickAfter, afterLabel, ageLabel, daysBetween } from "../issue-after";

const issue = { id: "cur", published_at: "2026-10-26T03:00:00Z" };

describe("pickAfter", () => {
  it("이 기사보다 늦은 것만, 최신순으로, 같은 기사는 한 번만", () => {
    const out = pickAfter({
      issue,
      storyLater: [
        { id: "a", title: "A", published_at: "2026-10-27T01:00:00Z" },
        { id: "b", title: "B", published_at: "2026-12-01T01:00:00Z" },
      ],
      flowLater: [
        { id: "b", title: "B 다른 표기", published_at: "2026-12-01T01:00:00Z" },
        { id: "old", title: "앞선 기사", published_at: "2026-10-20T01:00:00Z" },
        { id: "cur", title: "지금 기사", published_at: "2026-10-26T03:00:00Z" },
        { id: "c", title: "C", published_at: "2026-11-10T01:00:00Z" },
      ],
    });
    expect(out.map((x) => x.id)).toEqual(["b", "c"]);
    expect(out[0].title).toBe("B");
    expect(out[0].days).toBe(36);
    expect(out[0].from).toBe("story");
    expect(out[1].from).toBe("flow");
  });

  it("없으면 빈 배열", () => {
    expect(pickAfter({ issue })).toEqual([]);
    expect(pickAfter({ issue, storyLater: null, flowLater: [] })).toEqual([]);
  });

  it("날짜가 깨진 항목은 버린다", () => {
    expect(pickAfter({ issue, flowLater: [{ id: "x", title: "X", published_at: "nope" }] })).toEqual([]);
  });
});

describe("labels", () => {
  it("afterLabel", () => {
    expect(afterLabel(0)).toBe("같은 날");
    expect(afterLabel(5)).toBe("5일 뒤");
    expect(afterLabel(55)).toBe("2달 뒤");
    expect(afterLabel(400)).toBe("1년 뒤");
  });

  it("ageLabel 은 1주 안이면 없음", () => {
    expect(ageLabel("2026-12-18T00:00:00Z", "2026-12-20T00:00:00Z")).toBeNull();
    expect(ageLabel("2026-12-01T00:00:00Z", "2026-12-20T00:00:00Z")).toBe("19일 전 기사");
    expect(ageLabel("2026-10-26T00:00:00Z", "2026-12-20T00:00:00Z")).toBe("2달 전 기사");
  });

  it("daysBetween 은 한국 날짜로 센다", () => {
    // UTC 로는 같은 날이지만 한국 시간으로는 다음 날
    expect(daysBetween("2026-10-26T10:00:00Z", "2026-10-26T16:00:00Z")).toBe(1);
  });
});
