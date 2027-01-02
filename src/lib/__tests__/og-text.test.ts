import { describe, expect, it } from "vitest";
import { cleanOgText } from "../og-text";

describe("cleanOgText", () => {
  it("물결표 변형을 키보드 물결표로", () => {
    expect(cleanOgText("1월∼3월 〜 끝～", 80)).toBe("1월~3월 ~ 끝~");
  });
  it("깨진 글자·제어 문자를 지운다", () => {
    expect(cleanOgText("술\uFFFD자\n리", 80)).toBe("술자리");
  });
  it("이모지를 반쪽으로 자르지 않는다", () => {
    const out = cleanOgText("가😀나", 2);
    expect(out).toBe("가😀");
    expect(out).not.toContain("\uFFFD");
    expect(/[\ud800-\udbff]$/.test(out)).toBe(false);
  });
  it("한글·대시·가운뎃점은 그대로", () => {
    expect(cleanOgText("술자리 — 정치 · 사주", 80)).toBe("술자리 — 정치 · 사주");
  });
});
