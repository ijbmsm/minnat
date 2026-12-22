import { describe, it, expect } from "vitest";
import { normalizeLeans, normalizeReactions, safeLinks, stanceSplit, STANCE_MIN, COMMUNITY_EXCLUDED } from "../community-rules";

const row = (over: Record<string, unknown> = {}) => ({
  source: "ruliweb", post_count: 8, comment_count: 40, judged_count: 8,
  pro_gov: 4, pro_opp: 2, neutral: 2, show_stance: true, summary: " 임명을 두고 비판이 많다. ",
  links: [{ url: "https://bbs.ruliweb.com/community/board/300148/read/1", posted_at: "2026-12-14T01:00:00Z", comments: 3 }],
  updated_at: "2026-12-14T06:00:00Z", ...over,
});

describe("stanceSplit", () => {
  it("합이 언제나 100", () => {
    for (const [a, b, c] of [[1, 1, 1], [2, 1, 0], [7, 3, 3], [0, 0, 5]]) {
      const s = stanceSplit(a, b, c)!;
      expect(s.gov + s.opp + s.neutral).toBe(100);
    }
    expect(stanceSplit(0, 0, 0)).toBeNull();
  });
});

describe("normalizeReactions", () => {
  it("정해진 순서, 모르는 소스와 글 0개는 버린다", () => {
    const out = normalizeReactions([row({ source: "clien", pro_gov: 0, pro_opp: 0, neutral: 0 }), row(), row({ source: "fmkorea" }), row({ source: "ppomppu", post_count: 0 })]);
    expect(out.map((r) => r.source)).toEqual(["ruliweb", "clien"]);
    expect(out[0].summary).toBe("임명을 두고 비판이 많다.");
  });

  it("AI 를 쓰지 않는 소스는 성향·요약을 보이지 않는다", () => {
    const [c] = normalizeReactions([row({ source: "clien", links: [{ url: "https://www.clien.net/service/board/park/1" }] })]);
    expect(c.show_stance).toBe(false);
    expect(c.summary).toBeNull();
    expect(c.links).toHaveLength(1);
  });

  it("판정 글이 적으면 DB 가 보이라고 해도 숨긴다", () => {
    const [r] = normalizeReactions([row({ pro_gov: 2, pro_opp: 1, neutral: STANCE_MIN - 4 })]);
    expect(r.show_stance).toBe(false);
  });
});

describe("safeLinks", () => {
  it("그 사이트의 https 주소만", () => {
    expect(safeLinks("ruliweb", [
      { url: "https://bbs.ruliweb.com/x" }, { url: "http://bbs.ruliweb.com/y" },
      { url: "https://evil.example/z" }, { url: "javascript:alert(1)" }, "nope",
    ]).map((l) => l.url)).toEqual(["https://bbs.ruliweb.com/x"]);
  });
});

describe("normalizeLeans", () => {
  it("AI 소스만, 표본 문턱을 다시 건다", () => {
    const out = normalizeLeans([
      { source: "clien", n: 100, pro_gov: 50, pro_opp: 50, neutral: 0, show: true, days: 30 },
      { source: "bobaedream", n: 10, pro_gov: 5, pro_opp: 3, neutral: 2, show: true, days: 30 },
      { source: "ruliweb", n: 40, pro_gov: 20, pro_opp: 10, neutral: 10, show: true, days: 30 },
    ]);
    expect(out.map((l) => [l.source, l.show])).toEqual([["ruliweb", true], ["bobaedream", false]]);
  });
});

describe("쉬는 소스", () => {
  it("뽐뿌 행은 보이지 않고 빠진 곳에 적힌다", () => {
    expect(normalizeReactions([row({ source: "ppomppu" })])).toEqual([]);
    expect(COMMUNITY_EXCLUDED.some((e) => e.name === "뽐뿌")).toBe(true);
  });
});

describe("늘어난 소스 (2026-12-22)", () => {
  it("82쿡·인벤·인스티즈는 보이고 정해진 순서로 선다, 일베는 켜기 전엔 숨는다", () => {
    const out = normalizeReactions([
      row({ source: "instiz", links: [{ url: "https://www.instiz.net/pt/1" }] }),
      row({ source: "ilbe" }),
      row({ source: "inven" }),
      row({ source: "82cook" }),
      row(),
    ]);
    expect(out.map((r) => r.source)).toEqual(["ruliweb", "82cook", "inven", "instiz"]);
    // 인스티즈는 AI 처리를 막아 두어 성향·요약이 없다
    const instiz = out.find((r) => r.source === "instiz")!;
    expect(instiz.show_stance).toBe(false);
    expect(instiz.summary).toBeNull();
    expect(instiz.links.map((l) => l.url)).toEqual(["https://www.instiz.net/pt/1"]);
  });

  it("원문 링크는 그 사이트 주소만", () => {
    expect(safeLinks("82cook", [
      { url: "https://www.82cook.com/entiz/read.php?bn=15&num=1" },
      { url: "https://evil.example/www.82cook.com" },
    ]).map((l) => l.url)).toEqual(["https://www.82cook.com/entiz/read.php?bn=15&num=1"]);
    expect(safeLinks("inven", [{ url: "https://www.inven.co.kr/board/webzine/2097/1" }])).toHaveLength(1);
  });
});
