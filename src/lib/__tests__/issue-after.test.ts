import { describe, it, expect } from "vitest";
import { pickAfter, afterLabel, ageLabel, daysBetween, strongFlowLater, strongFlow, personLinked } from "../issue-after";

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

describe("strongFlowLater", () => {
  it("같은 인물이거나 판정으로 이은 것만 남긴다", () => {
    const rels: { item: { id: string; actor_name: string | null }; judged?: unknown }[] = [
      { item: { id: "same", actor_name: "김장겸" } },
      { item: { id: "other", actor_name: "주진우" } },
      { item: { id: "judged", actor_name: "한준호" }, judged: { quote: null, relatedQuote: null } },
      { item: { id: "noactor", actor_name: null } },
    ];
    expect(strongFlowLater(rels, "김장겸").map((x) => x.id)).toEqual(["same", "judged"]);
    expect(strongFlowLater(rels, null).map((x) => x.id)).toEqual(["judged"]);
    expect(strongFlowLater(null, "김장겸")).toEqual([]);
  });
});

describe("strongFlow · personLinked", () => {
  const cur = { title: "이원택 전북지사, 허위사실 공표 혐의로 기소", actor_name: "이원택" };
  const rel = (title: string, actor: string | null, judged?: unknown) => ({ item: { title, actor_name: actor }, judged });

  it("말 하나만 겹친 다른 사람 기사는 뺀다", () => {
    expect(personLinked(cur, rel("대선 허위사실 공표 2심도 유죄", "윤석열"))).toBe(false);
  });
  it("같은 인물·이름이 나오는 기사·판정 연결은 남긴다", () => {
    expect(personLinked(cur, rel("이원택 전북지사, 선거법 위반 15시간 조사", "이원택"))).toBe(true);
    expect(personLinked(cur, rel("국민의힘 \"이원택 사퇴하라\"", "장동혁"))).toBe(true);
    expect(personLinked({ title: "김장겸, 한준호에 사퇴 촉구", actor_name: "김장겸" }, rel("한준호 \"법적 대응\"", "한준호"))).toBe(true);
    expect(personLinked(cur, rel("다른 일", "윤석열", { quote: "q", relatedQuote: null }))).toBe(true);
  });
  it("흐름 전체에 적용, 남는 게 없으면 null", () => {
    const flow = {
      earlier: [rel("대선 허위사실 공표 2심도 유죄", "윤석열")],
      later: [rel("이원택 1심 첫 공판", "이원택")],
      otherSide: [],
      sameReportCount: 0,
    };
    const out = strongFlow(cur, flow);
    expect(out?.earlier).toEqual([]);
    expect(out?.later.map((r) => r.item.title)).toEqual(["이원택 1심 첫 공판"]);
    expect(out?.sameReportCount).toBe(0);
    expect(strongFlow(cur, { ...flow, later: [] })).toBeNull();
    expect(strongFlow(cur, null)).toBeNull();
  });
});
