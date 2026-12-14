import { describe, expect, it } from "vitest";
import { buildMatcher, cleanEasy, findTerms, segment, termsIn } from "../glossary";
import type { GlossaryEntry } from "@/types";

const g = (term: string, aliases: string[] = []): GlossaryEntry => ({ term, aliases, short: `${term} 뜻`, detail: null, kind: null });
const entries = [g("인사청문회", ["청문회"]), g("청문보고서"), g("재가"), g("본회의"), g("거부권", ["재의요구권"]), g("CPTPP")];
const m = buildMatcher(entries);

describe("findTerms", () => {
  it("긴 낱말을 먼저 맞춘다", () => {
    expect(findTerms("인사청문회가 열렸다", m).map((h) => h.term)).toEqual(["인사청문회"]);
    expect(findTerms("청문회에서", m).map((h) => h.term)).toEqual(["인사청문회"]);
  });
  it("두 글자 낱말은 다른 낱말 속에서 잡지 않는다", () => {
    expect(findTerms("재가동", m)).toEqual([]);
    expect(findTerms("부재가", m)).toEqual([]);
    expect(findTerms("대통령이 재가했다", m).map((h) => h.term)).toEqual(["재가"]);
    expect(findTerms("재가를 받았다", m).map((h) => h.term)).toEqual(["재가"]);
  });
  it("영문 약어는 단어 경계에서만", () => {
    expect(findTerms("CPTPP 가입", m).map((h) => h.term)).toEqual(["CPTPP"]);
    expect(findTerms("XCPTPP", m)).toEqual([]);
  });
});

describe("segment", () => {
  it("같은 구역에서는 처음 나온 곳만 밑줄", () => {
    const used = new Set<string>();
    const a = segment("본회의에서 거부권을 말했다", m, used);
    const b = segment("다시 본회의", m, used);
    expect(a.filter((s) => s.term).map((s) => s.text)).toEqual(["본회의", "거부권"]);
    expect(b.filter((s) => s.term)).toEqual([]);
    expect(a.map((s) => s.text).join("")).toBe("본회의에서 거부권을 말했다");
  });
});

describe("termsIn", () => {
  it("글에 나오는 낱말 풀이만 고른다", () => {
    expect(termsIn(["재의요구권을 썼다"], entries).map((e) => e.term)).toEqual(["거부권"]);
  });
});

describe("cleanEasy", () => {
  it("빈 값이나 이상한 값은 null", () => {
    expect(cleanEasy(null)).toBeNull();
    expect(cleanEasy({ one_line: "", why: "x" })).toBeNull();
  });
  it("next_kind none 이면 다음엔을 비운다", () => {
    const e = cleanEasy({ one_line: "가", why: "나", next: "다", next_kind: "none" });
    expect(e?.next).toBe("");
  });
});
