import { describe, expect, it } from "vitest";
import { trackingOptedOut } from "../analytics";

function mem() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}

describe("trackingOptedOut — 운영자·점검 브라우저를 측정에서 빼기", () => {
  it("평소에는 기록한다", () => {
    expect(trackingOptedOut("", mem())).toBe(false);
    expect(trackingOptedOut("?from=kakao", mem())).toBe(false);
  });
  it("?notrack=1 을 한 번 열면 그 쪽부터 이후 쪽까지 빠진다", () => {
    const s = mem();
    expect(trackingOptedOut("?notrack=1", s)).toBe(true);
    expect(trackingOptedOut("", s)).toBe(true);
  });
  it("?notrack=0 으로 풀린다", () => {
    const s = mem();
    trackingOptedOut("?notrack=1", s);
    expect(trackingOptedOut("?notrack=0", s)).toBe(false);
    expect(trackingOptedOut("", s)).toBe(false);
  });
  it("저장소를 못 써도 주소에 표시가 있으면 뺀다", () => {
    expect(trackingOptedOut("?notrack=1", null)).toBe(true);
    expect(trackingOptedOut("", null)).toBe(false);
  });
});
