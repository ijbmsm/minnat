import { describe, expect, it, vi } from "vitest";
import { queryWithRetry } from "../db-retry";

const noSleep = async () => {};

describe("queryWithRetry", () => {
  it("returns data on first success", async () => {
    const run = vi.fn(async () => ({ data: [1, 2], error: null }));
    await expect(queryWithRetry("t", run, { sleep: noSleep })).resolves.toEqual([1, 2]);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("retries a transient timeout and then succeeds", async () => {
    const run = vi
      .fn()
      .mockResolvedValueOnce({ data: null, error: { message: "canceling statement due to statement timeout" } })
      .mockResolvedValueOnce({ data: ["ok"], error: null });
    await expect(queryWithRetry("t", run, { sleep: noSleep })).resolves.toEqual(["ok"]);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("throws after all tries fail, so ISR keeps the last good page", async () => {
    const run = vi.fn(async () => ({ data: null, error: { message: "timeout" } }));
    await expect(queryWithRetry("getEvents", run, { tries: 3, sleep: noSleep })).rejects.toThrow(/getEvents failed: timeout/);
    expect(run).toHaveBeenCalledTimes(3);
  });
});
