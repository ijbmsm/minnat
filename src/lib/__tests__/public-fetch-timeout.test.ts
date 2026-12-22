import { describe, expect, it } from "vitest";
import { fetchWithTimeout } from "../supabase/public";

/** 응답하지 않는 서버 흉내 — signal 이 끊기면 그때 거절한다 */
const hanging: typeof fetch = (_input, init) =>
  new Promise((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(init.signal!.reason));
  });

describe("fetchWithTimeout", () => {
  it("응답이 없으면 정한 시간 뒤에 끊는다", async () => {
    const t0 = Date.now();
    await expect(fetchWithTimeout(50, hanging)("https://x.invalid")).rejects.toBeTruthy();
    expect(Date.now() - t0).toBeLessThan(2000);
  });

  it("호출 쪽이 준 signal 로도 끊을 수 있다", async () => {
    const ac = new AbortController();
    const p = fetchWithTimeout(60_000, hanging)("https://x.invalid", { signal: ac.signal });
    ac.abort(new Error("caller"));
    await expect(p).rejects.toThrow("caller");
  });

  it("정상 응답은 그대로 돌려준다", async () => {
    const ok: typeof fetch = async () => new Response("ok");
    const r = await fetchWithTimeout(1000, ok)("https://x.invalid", { method: "GET" });
    expect(await r.text()).toBe("ok");
  });
});
