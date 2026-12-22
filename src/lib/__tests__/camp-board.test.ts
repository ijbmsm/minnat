import { describe, it, expect } from "vitest";
import { boardHeadline, buildCampBoard, splitPct, type BoardCase } from "../camp-board";

const NOW = Date.UTC(2026, 11, 17, 3, 0, 0);
const dayStr = (daysAgo: number) => new Date(NOW - daysAgo * 86400000 + 9 * 3600_000).toISOString().slice(0, 10);

let seq = 0;
function c(p: Partial<BoardCase> & { camp: BoardCase["camp"]; days?: number }): BoardCase {
  seq++;
  return {
    case_id: `c${seq}`,
    state: "indicted",
    tier: 1,
    pardoned: false,
    decided_on: p.days === undefined ? null : dayStr(p.days),
    date_quality: "report",
    person_name: `사람${seq}`,
    charge_label: "뇌물",
    issue_id: `i${seq}`,
    ...p,
  } as BoardCase;
}

describe("buildCampBoard (사건 단위)", () => {
  it("기간 탭은 마지막 결정 날짜로 거른다", () => {
    const b = buildCampBoard([c({ camp: "blue", days: 3 }), c({ camp: "red", days: 400 }), c({ camp: "red", days: 2000 })], NOW);
    expect([b.views.hot.blue, b.views.hot.red]).toEqual([1, 0]);
    expect([b.views.recent.blue, b.views.recent.red]).toEqual([1, 0]);
    expect([b.views.midterm.blue, b.views.midterm.red]).toEqual([1, 1]);
    expect([b.views.alltime.blue, b.views.alltime.red]).toEqual([1, 2]);
    expect(b.total).toBe(3);
  });

  it("placeholder 날짜는 역대에만 넣는다", () => {
    const b = buildCampBoard([c({ camp: "red", days: 5, date_quality: "placeholder" })], NOW);
    expect(b.views.hot.red).toBe(0);
    expect(b.views.alltime.red).toBe(1);
    expect(b.undated).toBe(1);
    expect(b.latest.red).toBeUndefined();
  });

  it("단계별 줄은 높은 단계부터, 빈 줄은 뺀다", () => {
    const b = buildCampBoard(
      [
        c({ camp: "blue", days: 10, state: "confirmed", tier: 4 }),
        c({ camp: "red", days: 10, state: "pardoned", tier: 4, pardoned: true }),
        c({ camp: "red", days: 10, state: "guilty_1st", tier: 2 }),
      ],
      NOW,
    );
    expect(b.views.alltime.rows.map((r) => [r.key, r.blue, r.red])).toEqual([
      ["final", 1, 1],
      ["guilty_1st", 0, 1],
    ]);
  });

  it("단계 없는 사건은 세지 않는다", () => {
    const b = buildCampBoard([c({ camp: "blue", days: 1, tier: null, state: "not_guilty" })], NOW);
    expect(b.total).toBe(0);
  });

  it("비율은 합이 100", () => {
    expect(splitPct(46, 73)).toEqual({ bluePct: 39, redPct: 61 });
    expect(splitPct(1, 2)).toEqual({ bluePct: 33, redPct: 67 });
    expect(splitPct(0, 0)).toEqual({ bluePct: 50, redPct: 50 });
  });

  it("달별 막대와 진영별 최근 결정", () => {
    const b = buildCampBoard(
      [c({ camp: "blue", days: 2, person_name: "갑", state: "guilty_1st", tier: 2 }), c({ camp: "blue", days: 40 }), c({ camp: "red", days: 400 })],
      NOW,
    );
    expect(b.months).toHaveLength(12);
    expect(b.months[11].blue).toBe(1);
    expect(b.months.reduce((a, m) => a + m.blue + m.red, 0)).toBe(2);
    expect(b.latest.blue?.actor).toBe("갑");
    expect(b.latest.blue?.label).toBe("뇌물 1심 유죄");
    expect(b.latest.red).toBeDefined();
  });
});

describe("boardHeadline", () => {
  const L = { blue: "더불어민주당", red: "국민의힘" };
  it("사건이 없으면 없다고 말한다", () => {
    expect(boardHeadline("최근 30일", 0, 0, L)).toBe("최근 30일 동안 결정이 난 처분 사건이 없어요.");
  });
  it("한쪽이 0건이면 %p 대신 건수로 말한다", () => {
    expect(boardHeadline("최근 30일", 2, 0, L)).toBe("최근 30일 처분 사건은 더불어민주당 쪽만 2건이에요.");
    expect(boardHeadline("최근 30일", 0, 3, L)).toBe("최근 30일 처분 사건은 국민의힘 쪽만 3건이에요.");
  });
  it("사건이 적으면 건수로 말한다", () => {
    expect(boardHeadline("1년", 8, 7, L)).toBe("1년 처분 사건은 더불어민주당 8건, 국민의힘 7건이에요.");
    expect(boardHeadline("1년", 4, 4, L)).toBe("1년 처분 사건은 두 진영이 4건씩 같아요.");
  });
  it("사건이 많으면 %p 차이로 말한다", () => {
    expect(boardHeadline("역대", 46, 73, L)).toBe("역대 처분 사건은 국민의힘 쪽이 22%p 더 많아요.");
    expect(boardHeadline("5년", 30, 30, L)).toBe("5년 처분 사건은 두 진영이 거의 같아요.");
  });
});
