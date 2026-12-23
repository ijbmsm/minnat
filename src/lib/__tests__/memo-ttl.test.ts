import { describe, expect, it, vi } from "vitest";
import { memoTTL } from "@/lib/memo-ttl";

describe("memoTTL", () => {
  it("ttl 안에서는 한 번만 읽는다", async () => {
    let t = 0;
    const load = vi.fn(async () => ["a"]);
    const get = memoTTL(load, 1000, () => t);
    expect(await get()).toEqual(["a"]);
    t = 999;
    expect(await get()).toEqual(["a"]);
    expect(load).toHaveBeenCalledTimes(1);
    t = 1000;
    await get();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("동시에 들어온 요청은 같은 조회를 기다린다", async () => {
    const load = vi.fn(async () => { await new Promise((r) => setTimeout(r, 5)); return 1; });
    const get = memoTTL(load, 1000);
    const [a, b, c] = await Promise.all([get(), get(), get()]);
    expect([a, b, c]).toEqual([1, 1, 1]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("실패(null·예외)는 저장하지 않고 다음에 다시 읽는다", async () => {
    let n = 0;
    const load = vi.fn(async () => { n += 1; if (n === 1) return null; if (n === 2) throw new Error("x"); return "ok"; });
    const get = memoTTL(load, 1000, () => 0);
    expect(await get()).toBeNull();
    expect(await get()).toBeNull();
    expect(await get()).toBe("ok");
    expect(load).toHaveBeenCalledTimes(3);
  });

  it("ttl 이 지나 다시 읽다 실패하면 이전 값을 쓴다", async () => {
    let t = 0;
    let fail = false;
    const get = memoTTL(async () => (fail ? null : "old"), 10, () => t);
    expect(await get()).toBe("old");
    t = 20; fail = true;
    expect(await get()).toBe("old");
  });
});
