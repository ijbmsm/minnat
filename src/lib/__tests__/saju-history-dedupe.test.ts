import { describe, expect, it } from "vitest";
import { dedupeHistory } from "../saju-history-dedupe";

const base = { type: "love", birth_name: "가", birth_year: 1990, birth_month: 1, birth_day: 2, birth_hour: 3, concern: "언제 결혼할까", partner_name: null };

describe("dedupeHistory", () => {
  it("같은 사람·풀이·질문은 가장 앞(최근) 한 줄만", () => {
    const rows = [{ ...base, id: "a" }, { ...base, id: "b" }, { ...base, id: "c", concern: " 언제 결혼할까 " }];
    expect(dedupeHistory(rows).map((r) => r.id)).toEqual(["a"]);
  });
  it("질문·풀이 종류·사람이 다르면 남긴다", () => {
    const rows = [
      { ...base, id: "a" },
      { ...base, id: "b", concern: "이직" },
      { ...base, id: "c", type: "career" },
      { ...base, id: "d", birth_name: "나" },
    ];
    expect(dedupeHistory(rows).map((r) => r.id)).toEqual(["a", "b", "c", "d"]);
  });
});
