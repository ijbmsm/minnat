import { describe, expect, it } from "vitest";
import { clarityInitScript, clarityProjectId } from "../clarity";

describe("clarityProjectId", () => {
  it("값이 없으면 끈다", () => {
    expect(clarityProjectId(undefined)).toBeNull();
    expect(clarityProjectId("")).toBeNull();
    expect(clarityProjectId("   ")).toBeNull();
  });
  it("앞뒤 공백은 지운다 (Vercel 값 끝 공백 사고)", () => {
    expect(clarityProjectId(" abc123xyz9 \n")).toBe("abc123xyz9");
  });
  it("스크립트를 깨뜨릴 수 있는 값은 받지 않는다", () => {
    expect(clarityProjectId('abc");alert(1);("')).toBeNull();
    expect(clarityProjectId("abc 123")).toBeNull();
    expect(clarityProjectId("a".repeat(40))).toBeNull();
  });
});

describe("clarityInitScript", () => {
  it("공식 태그 주소에 ID 를 넣는다", () => {
    const s = clarityInitScript("abc123xyz9");
    expect(s).toContain('"https://www.clarity.ms/tag/"+i');
    expect(s).toContain('"abc123xyz9"');
  });
});
