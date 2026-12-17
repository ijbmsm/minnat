import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/public", () => ({ createPublicClient: () => ({}) }));

import { normalizeQuery, rankPoliticians, rankRecords } from "@/lib/search";

describe("normalizeQuery", () => {
  it("PostgREST 구분자와 와일드카드를 지운다", () => {
    expect(normalizeQuery("  이재명,(title)%* ")).toBe("이재명 title");
  });
  it("문자열이 아니면 빈 값", () => {
    expect(normalizeQuery(undefined)).toBe("");
    expect(normalizeQuery(["a"])).toBe("");
  });
  it("40자에서 자른다", () => {
    expect(normalizeQuery("가".repeat(60))).toHaveLength(40);
  });
});

describe("rankRecords", () => {
  const row = (id: string, category: string, event_id: string | null, title = id) => ({
    id, title, category, camp: null, actor_name: null, published_at: null, event_id,
  });
  it("같은 사건은 한 줄, 공식 처분이 먼저, 그 안은 원래 순서", () => {
    const out = rankRecords([
      row("a", "media_coverage", "e1"),
      row("b", "criminal_conviction", "e2"),
      row("c", "criminal_conviction", "e2"),
      row("d", "ethics_violation", null),
      row("e", "controversial_statement", null),
    ]);
    expect(out.map((r) => r.id)).toEqual(["b", "d", "a", "e"]);
    expect(out[0].scored).toBe(true);
  });
  it("제목 없는 행은 뺀다", () => {
    expect(rankRecords([{ ...row("x", "media_coverage", null), title: null }])).toEqual([]);
  });
});

describe("rankPoliticians", () => {
  const p = (name: string, active = true) => ({ id: name, name, position: null, party: null, camp: null, active });
  it("정확히 같은 이름 → 앞부분 일치 → 나머지, 현직 먼저", () => {
    const out = rankPoliticians([p("김민석전", true), p("정김민석", true), p("김민석", false), p("김민석", true)], "김민석");
    expect(out.map((x) => `${x.name}:${x.active}`)).toEqual(["김민석:true", "김민석:false", "김민석전:true", "정김민석:true"]);
  });
});
