import { describe, expect, it } from "vitest";
import { createEgressMeter, egressKey } from "../supabase/egress-meter";

const base = "https://x.supabase.co";

describe("egressKey", () => {
  it("테이블·RPC·그 밖을 구분한다", () => {
    expect(egressKey(`${base}/rest/v1/issues?select=*&limit=100`)).toBe("issues");
    expect(egressKey(`${base}/rest/v1/rpc/match_similar_events`)).toBe("rpc:match_similar_events");
    expect(egressKey(`${base}/auth/v1/user`)).toBe("auth/v1");
    expect(egressKey("not a url")).toBe("unknown");
  });
});

describe("createEgressMeter", () => {
  const respond = (body: string, headers: Record<string, string> = {}) =>
    (async () => new Response(body, { headers })) as unknown as typeof fetch;

  it("content-length 가 있으면 그 값을 쓰고 원래 응답을 그대로 돌려준다", async () => {
    const m = createEgressMeter(respond("hello", { "content-length": "5000" }), { log: () => {} });
    const r = await m.fetch(`${base}/rest/v1/issues?select=*`);
    expect(await r.text()).toBe("hello");
    expect(m.snapshot().issues).toEqual({ bytes: 5000, calls: 1, estimated: 0 });
  });

  it("content-length 가 없으면 본문 길이로 추정하고, 응답 본문은 호출 쪽이 여전히 읽을 수 있다", async () => {
    const m = createEgressMeter(respond("한글"), { log: () => {} });
    const r = await m.fetch(`${base}/rest/v1/politicians`);
    expect(await r.text()).toBe("한글");
    await new Promise((ok) => setTimeout(ok, 0));
    expect(m.snapshot().politicians).toEqual({ bytes: 6, calls: 1, estimated: 1 });
  });

  it("창이 지나면 한 줄로 내보내고 비운다, 큰 응답은 바로 남긴다", async () => {
    let t = 0;
    const lines: string[] = [];
    const m = createEgressMeter(respond("x", { "content-length": "300000" }), {
      now: () => t,
      log: (l) => lines.push(l),
      flushMs: 1000,
    });
    await m.fetch(`${base}/rest/v1/issues`);
    expect(lines).toEqual([expect.stringContaining("[egress] big key=issues kb=293")]);
    t = 1500;
    await m.fetch(`${base}/rest/v1/rpc/f`);
    expect(lines.at(-1)).toMatch(/^\[egress\] window_s=2 total_kb=586 /);
    expect(lines.at(-1)).toContain('"k":"issues"');
    expect(m.snapshot()).toEqual({});
  });

  it("계기판이 망가져도 조회는 그대로 된다", async () => {
    const weird = (async () => ({ headers: { get: () => { throw new Error("boom"); } } })) as unknown as typeof fetch;
    const m = createEgressMeter(weird, { log: () => {} });
    await expect(m.fetch(`${base}/rest/v1/issues`)).resolves.toBeTruthy();
  });
});
