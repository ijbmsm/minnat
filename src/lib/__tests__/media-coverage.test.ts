import { describe, expect, it } from "vitest";
import { COVERAGE_MIN, leanOf, mediaCoverage } from "../media-coverage";

const art = (id: string, source_name: string) => ({ id, source_name });

describe("mediaCoverage", () => {
  it("분류된 기사가 적으면 보여 주지 않는다", () => {
    expect(mediaCoverage([art("1", "한겨레"), art("2", "조선일보"), art("3", "법원")])).toBeNull();
  });

  it("성향별로 세고, 분류 밖 매체는 따로 센다", () => {
    const c = mediaCoverage([
      art("1", "한겨레"), art("2", "경향신문"), art("3", "KBS"),
      art("4", "조선일보"), art("5", "검찰"), art("6", "서울신문"),
    ])!;
    expect(c.counts).toEqual({ progressive: 2, center: 1, conservative: 1 });
    expect(c.mapped).toBe(4);
    expect(c.unmapped).toBe(2);
    expect(c.missing).toBeNull();
    expect(c.outlets.progressive).toEqual(["경향신문", "한겨레"]);
  });

  it("같은 기사 id 는 한 번만 센다", () => {
    const c = mediaCoverage([art("1", "한겨레"), art("1", "한겨레"), art("2", "KBS"), art("3", "MBC")])!;
    expect(c.counts.progressive).toBe(1);
    expect(c.mapped).toBe(3);
  });

  it("한쪽이 0건이고 반대쪽이 기준 이상이면 다루지 않은 쪽을 알려 준다", () => {
    const cons = Array.from({ length: COVERAGE_MIN }, (_, i) => art(`c${i}`, "조선일보"));
    expect(mediaCoverage([...cons, art("k", "KBS")])!.missing).toBe("progressive");
    const prog = Array.from({ length: COVERAGE_MIN }, (_, i) => art(`p${i}`, "한겨레"));
    expect(mediaCoverage(prog)!.missing).toBe("conservative");
  });

  it("반대쪽이 기준보다 적으면 '한쪽만'이라고 하지 않는다", () => {
    const c = mediaCoverage([art("1", "조선일보"), art("2", "동아일보"), art("3", "KBS"), art("4", "MBC")])!;
    expect(c.missing).toBeNull();
  });

  it("매체 이름 앞뒤 공백을 무시한다", () => {
    expect(leanOf(" 한겨레 ")).toBe("progressive");
    expect(leanOf("모르는매체")).toBeNull();
    expect(leanOf(null)).toBeNull();
  });
});
