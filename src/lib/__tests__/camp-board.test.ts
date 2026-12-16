import { describe, it, expect } from "vitest";
import { buildCampBoard } from "../camp-board";
import type { IssueEvent } from "@/types";

const NOW = Date.UTC(2026, 11, 16, 3, 0, 0);
const daysAgo = (d: number) => new Date(NOW - d * 86400000).toISOString();

function ev(p: Partial<IssueEvent> & { camp: IssueEvent["camp"]; days: number }): IssueEvent {
  const at = daysAgo(p.days);
  return {
    id: `e${Math.random()}`,
    representative_issue_id: "i1",
    actor_name: "홍길동",
    category: "criminal_conviction",
    issue_count: 1,
    coverage_count: 10,
    headline_days: 5,
    media_diversity_score: 1,
    trust_level: "high",
    verified: true,
    weighted_score: 0,
    cross_verified_sources: [{ name: "연합뉴스" }, { name: "한겨레" }, { name: "조선일보" }],
    first_reported_at: at,
    last_reported_at: at,
    criminal_stage: "guilty_1st",
    position_weight: 1,
    source_tier: 1,
    summary: null,
    is_active: true,
    created_at: at,
    ...p,
  } as IssueEvent;
}

describe("buildCampBoard", () => {
  it("counts old dispositions in the longer views but not in 30 days", () => {
    const events = [ev({ camp: "blue", days: 3 }), ev({ camp: "red", days: 400 }), ev({ camp: "red", days: 2000 })];
    const b = buildCampBoard(events, NOW);
    expect(b.views.hot.score.blueCount).toBe(1);
    expect(b.views.hot.score.redCount).toBe(0);
    expect(b.views.midterm.score.redCount).toBe(1);
    expect(b.views.alltime.score.redCount).toBe(2);
    expect(b.total).toBe(3);
  });

  it("drops zero-score cases (acquittal) and other camps", () => {
    const events = [
      ev({ camp: "blue", days: 10, criminal_stage: "not_guilty" }),
      ev({ camp: "free" as unknown as IssueEvent["camp"], days: 10 }),
      ev({ camp: "red", days: 10 }),
    ];
    const b = buildCampBoard(events, NOW);
    expect(b.views.recent.score.blueCount).toBe(0);
    expect(b.views.recent.score.redPct).toBe(100);
    expect(b.total).toBe(1);
    expect(b.latest.blue).toBeUndefined();
    expect(b.latest.red?.label).toBe("사법 기록");
  });

  it("splits by category and leaves out empty rows", () => {
    const events = [
      ev({ camp: "blue", days: 5, category: "ethics_violation", criminal_stage: null }),
      ev({ camp: "red", days: 5 }),
    ];
    const rows = buildCampBoard(events, NOW).views.recent.rows;
    expect(rows.map((r) => r.key).sort()).toEqual(["criminal_conviction", "ethics_violation"]);
    const ethics = rows.find((r) => r.key === "ethics_violation")!;
    expect(ethics.blue.count).toBe(1);
    expect(ethics.red.count).toBe(0);
  });

  it("puts cases into the last 12 months, newest month last", () => {
    const events = [ev({ camp: "blue", days: 1 }), ev({ camp: "red", days: 45 }), ev({ camp: "red", days: 500 })];
    const m = buildCampBoard(events, NOW).months;
    expect(m).toHaveLength(12);
    expect(m[11].month).toBe("2026-12");
    expect(m[11].blueCount).toBe(1);
    expect(m[10].redCount).toBe(1);
    expect(m.reduce((s, x) => s + x.redCount, 0)).toBe(1);
  });
});
