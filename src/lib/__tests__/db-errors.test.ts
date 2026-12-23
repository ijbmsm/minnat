import { describe, it, expect } from "vitest";
import { isMissingRow, throwIfDbDown } from "../db-errors";

describe("db-errors", () => {
  it("treats no-row and bad-uuid as a real 'not found'", () => {
    expect(isMissingRow({ code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" })).toBe(true);
    expect(isMissingRow({ code: "22P02", message: "invalid input syntax for type uuid" })).toBe(true);
    expect(throwIfDbDown({ code: "PGRST116" }, "t")).toBe(false);
  });

  it("throws for a blocked or slow database so the page becomes 5xx, not 404", () => {
    expect(() => throwIfDbDown({ message: "exceed_egress_quota" }, "getIssueById")).toThrow(/getIssueById/);
    expect(() => throwIfDbDown({ code: "57014", message: "canceling statement due to statement timeout" }, "t")).toThrow();
    expect(() => throwIfDbDown({ message: "AbortError: The operation was aborted" }, "t")).toThrow();
  });

  it("passes when there is no error", () => {
    expect(throwIfDbDown(null, "t")).toBe(true);
    expect(throwIfDbDown(undefined, "t")).toBe(true);
  });
});
