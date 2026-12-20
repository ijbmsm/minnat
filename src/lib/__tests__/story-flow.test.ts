import { describe, it, expect } from "vitest";
import { buildStoryFlow, dayLabel, flowFromArticles, kstDate, notThisYear, outletLine, reactsConfident, readingOrder } from "../story-flow";
import type { StoryArticle } from "@/types";

const art = (id: string, date: string, over: Partial<StoryArticle> = {}): StoryArticle => ({
  id: `r-${id}`,
  issue_id: id,
  title: `기사 ${id}`,
  published_at: date,
  source_name: "경향신문",
  source_kind: "",
  grade: "claim",
  ...over,
});

describe("kstDate", () => {
  it("UTC 저녁은 한국 다음날이다", () => {
    expect(kstDate("2026-09-23T22:10:00+00:00")).toBe("2026-09-24");
  });
  it("날짜만 온 값은 그대로", () => {
    expect(kstDate("2026-09-24")).toBe("2026-09-24");
  });
});

describe("dayLabel", () => {
  it("요일을 붙인다", () => {
    expect(dayLabel("2026-09-24")).toBe("9월 24일 (목)");
    expect(dayLabel("2026-09-24", true)).toBe("2026년 9월 24일 (목)");
  });
});

describe("outletLine", () => {
  it("여러 곳이면 첫 곳 외 N곳", () => {
    expect(outletLine([art("1", "2026-09-24"), art("2", "2026-09-24", { source_name: "SBS" }), art("3", "2026-09-24")]))
      .toBe("경향신문 외 1곳");
  });
});

describe("flowFromArticles — 흐름이 없을 때", () => {
  it("같은 날 같은 사람 기사는 한 줄", () => {
    const beats = flowFromArticles([
      art("1", "2026-09-24", { actor: "장동혁", title: "장동혁, 조사 지연 비판했다" }),
      art("2", "2026-09-24", { actor: "장동혁", title: "장동혁 조사 지연 비판", source_name: "SBS" }),
      art("3", "2026-09-25", { actor: "장동혁" }),
    ]);
    expect(beats).toHaveLength(2);
    expect(beats[0].articles).toHaveLength(2);
    expect(beats[0].text).toBe("장동혁 조사 지연 비판");
  });
});

describe("buildStoryFlow", () => {
  const articles = [
    art("u1", "2026-09-24", { actor: "장동혁", party: "국민의힘" }),
    art("u2", "2026-09-25"),
    art("u3", "2026-09-26", { actor: "박성준" }),
    art("u4", "2026-09-24", { title: "수시먹통·코인과세" }),
  ];
  const raw = {
    summary: { what: "폭발 사고", what_date: "2026-09-21", sides: [{ who: "국민의힘", party: "국민의힘", says: "조사 지연" }], now: "결의문 없음", as_of: "2026-09-26" },
    beats: [
      { date: "2026-09-24", kind: "발언", who: "장동혁", party: "국민의힘", text: "조사가 늦다고 비판했다", reacts_to: -1, issue_ids: ["u1"] },
      { date: "2026-09-25", kind: "절차", who: "국방부", party: "정부", text: "북한군 지뢰로 특정했다", reacts_to: -1, issue_ids: ["u2"] },
      { date: "2026-09-26", kind: "반응", who: "박성준", party: "더불어민주당", text: "국민의힘이 정쟁화한다고 비판했다", reacts_to: 0, issue_ids: ["u3"] },
    ],
    off_topic: ["u4"],
  };

  it("크롤러 흐름을 날짜별로 묶는다", () => {
    const flow = buildStoryFlow(raw, articles);
    expect(flow.source).toBe("ai");
    expect(flow.days.map((d) => d.date)).toEqual(["2026-09-24", "2026-09-25", "2026-09-26"]);
    expect(flow.days[2].beats[0].reacts_to).toEqual({ who: "장동혁", text: "조사가 늦다고 비판했다", date: "2026-09-24" });
  });

  it("딴 얘기 기사는 따로 두고 숫자에서 뺀다", () => {
    const flow = buildStoryFlow(raw, articles);
    expect(flow.off_topic.map((a) => a.issue_id)).toEqual(["u4"]);
    expect(flow.stats.articles).toBe(3);
  });

  it("앞을 가리키지 않는 반응 번호는 버린다", () => {
    const bad = { ...raw, beats: raw.beats.map((b, i) => (i === 0 ? { ...b, reacts_to: 2 } : b)) };
    expect(buildStoryFlow(bad, articles).days[0].beats[0].reacts_to).toBeNull();
  });

  it("흐름이 없으면 기사로 만든다", () => {
    const flow = buildStoryFlow(null, articles, ["처음 문단", "그 뒤", "지금 문단"]);
    expect(flow.source).toBe("articles");
    expect(flow.summary?.what).toBe("처음 문단");
    expect(flow.summary?.now).toBe("지금 문단");
    expect(flow.days.length).toBe(3);
  });

  it("같은 기사가 두 번 와도 한 번만", () => {
    const flow = buildStoryFlow(null, [...articles, { ...articles[0], id: "r-dup" }]);
    expect(flow.stats.articles).toBe(4);
  });

  it("읽는 순서는 흐름 순서, 그 뒤 나머지", () => {
    const flow = buildStoryFlow(raw, articles);
    expect(readingOrder(flow).map((o) => o.article.issue_id)).toEqual(["u1", "u2", "u3", "u4"]);
  });
});

describe("notThisYear", () => {
  const now = new Date("2026-12-14T05:00:00Z");
  it("올해 날짜는 연도를 붙이지 않는다", () => {
    expect(notThisYear("2026-09-24", now)).toBe(false);
  });
  it("지난해 사안은 연도를 붙인다", () => {
    expect(notThisYear("2021-01-14", now)).toBe(true);
  });
  it("빈 값은 아니다", () => {
    expect(notThisYear("", now)).toBe(false);
    expect(notThisYear(null, now)).toBe(false);
  });
  it("KST 로 해가 바뀐 직후를 올해로 본다", () => {
    expect(notThisYear("2027-01-01", new Date("2026-12-31T16:00:00Z"))).toBe(false);
  });
});

describe("reactsConfident", () => {
  const jang = { who: "장동혁 국민의힘 대표", text: "페이스북에 \"국민에 대한 선전포고\"라고 적었다", party: "국민의힘" };
  it("상대 이름이나 정당이 글에 나오면 반응으로 묶는다", () => {
    expect(reactsConfident({ who: "박성준 수석대변인", text: "장동혁 대표의 선전포고 발언을 비판했다" }, jang)).toBe(true);
    expect(reactsConfident({ who: "박성준 수석대변인", text: "국민의힘이 정쟁화한다고 비판했다" }, jang)).toBe(true);
  });
  it("근거 없이 가리킨 반응은 버린다", () => {
    expect(reactsConfident({ who: "김영진 의원", text: "대통령 지지율 하락의 원인으로 한준호 임명을 꼽았다" }, jang)).toBe(false);
  });
  it("자기 말에 대한 반응은 묶지 않는다", () => {
    expect(reactsConfident({ who: "장동혁 국민의힘 대표", text: "장동혁 대표가 거듭 비판했다" }, jang)).toBe(false);
  });
  it("이름 없는 줄은 말이 많이 겹칠 때만", () => {
    const org = { who: "", text: "보고서 채택 4시간 만에 임명안을 재가했다" };
    expect(reactsConfident({ who: "정점식", text: "임명안 재가가 너무 빨랐다고 비판했다" }, org)).toBe(true);
    expect(reactsConfident({ who: "정점식", text: "의원총회를 열었다" }, org)).toBe(false);
  });
});
