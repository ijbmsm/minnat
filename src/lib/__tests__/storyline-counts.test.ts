import { describe, expect, it, vi, beforeEach } from "vitest";

let result: { data: unknown; error: unknown } = { data: [], error: null };
const calls: string[] = [];
vi.mock("@/lib/supabase/public", () => ({
  createPublicClient: () => ({
    from: (t: string) => {
      calls.push(t);
      const q = { select: () => q, in: () => q, limit: () => Promise.resolve(result) };
      return q;
    },
  }),
}));

import { countsFromView } from "../stories";

beforeEach(() => { calls.length = 0; });

describe("countsFromView", () => {
  it("뷰 숫자를 사안 id 별로 채우고, 뷰에 없는 사안은 0", async () => {
    result = { data: [{ storyline_id: "a", chapters: 3, articles: 40 }], error: null };
    const m = await countsFromView(["a", "b"]);
    expect(calls).toEqual(["storyline_counts"]);
    expect(m?.get("a")).toEqual({ chapters: 3, articles: 40 });
    expect(m?.get("b")).toEqual({ chapters: 0, articles: 0 });
  });
  it("뷰가 없으면(마이그레이션 전) null — 예전 방식으로 센다", async () => {
    result = { data: null, error: { code: "42P01", message: "relation does not exist" } };
    expect(await countsFromView(["a"])).toBeNull();
  });
});
