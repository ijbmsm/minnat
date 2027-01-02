import { describe, expect, it, vi, beforeEach } from "vitest";

// 표마다 돌려줄 값. storylines 는 두 번 불릴 수 있다(추천용 → 되돌아갈 때 전체 목록)
const res: Record<string, { data: unknown; error: unknown }> = {};
const calls: string[] = [];
vi.mock("@/lib/supabase/public", () => ({
  createPublicClient: () => ({
    from: (t: string) => {
      calls.push(t);
      const done = () => Promise.resolve(res[t] ?? { data: [], error: null });
      const q: Record<string, unknown> = {};
      for (const k of ["select", "in", "eq"]) q[k] = () => q;
      q.order = () => q;
      q.limit = done;
      q.then = (ok: (v: unknown) => unknown, no: (e: unknown) => unknown) => done().then(ok, no);
      return q;
    },
  }),
}));

import { listTopOngoingStories } from "../stories";

beforeEach(() => { calls.length = 0; for (const k of Object.keys(res)) delete res[k]; });

describe("listTopOngoingStories", () => {
  it("기사 수 상위의 진행 중 사안 n개를 기사 수 순으로 — 전체 목록은 안 받는다", async () => {
    res.storyline_counts = { data: [
      { storyline_id: "a", articles: 90 }, { storyline_id: "b", articles: 70 },
      { storyline_id: "c", articles: 50 }, { storyline_id: "d", articles: 40 },
    ], error: null };
    // 끝난 사안(b)은 eq("status","ongoing") 로 이미 빠진 채 온다. 순서는 섞여 와도 된다
    res.storylines = { data: [
      { id: "d", slug: "d", title: "D", started_at: "2026-01-01" },
      { id: "a", slug: "a", title: "A", started_at: "2026-01-01" },
      { id: "c", slug: "c", title: "C", started_at: "2026-01-01" },
    ], error: null };
    expect(await listTopOngoingStories(3)).toEqual([
      { slug: "a", title: "A" }, { slug: "c", title: "C" }, { slug: "d", title: "D" },
    ]);
    expect(calls).toEqual(["storyline_counts", "storylines"]);
  });

  it("뷰가 없으면 전체 목록으로 돌아간다", async () => {
    res.storyline_counts = { data: null, error: { code: "42P01" } };
    res.storylines = { data: [], error: null };
    expect(await listTopOngoingStories(3)).toEqual([]);
    expect(calls[0]).toBe("storyline_counts");
    expect(calls).toContain("storylines");
  });
});
