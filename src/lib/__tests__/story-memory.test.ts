import { describe, it, expect } from "vitest";
import {
  parseMemory, markSeen, setFollow, isFollowing, newSince, memoOf, continueOrder, prune,
  EMPTY_MEMORY, RECENT_MAX, FOLLOW_MAX, type StoryMemory,
} from "@/lib/story-memory";

describe("story-memory", () => {
  it("깨진 저장값은 빈 기억으로", () => {
    expect(parseMemory(null)).toEqual(EMPTY_MEMORY);
    expect(parseMemory("{nope")).toEqual(EMPTY_MEMORY);
    expect(parseMemory(JSON.stringify({ stories: [{ slug: "../x" }, { slug: "ok-1", seenCount: -3 }] })).stories)
      .toEqual([{ slug: "ok-1", title: "", seenCount: null, seenAt: 0 }]);
  });

  it("처음 보면 새 기사 0, 다음에 늘어난 만큼만", () => {
    let m = markSeen(EMPTY_MEMORY, "a", "A", 10, 1);
    expect(newSince(memoOf(m, "a"), 10)).toBe(0);
    expect(newSince(memoOf(m, "a"), 13)).toBe(3);
    expect(newSince(memoOf(m, "a"), 8)).toBe(0);           // 기사가 숨겨져 줄어도 음수 아님
    expect(newSince(memoOf(m, "zz"), 13)).toBe(0);          // 처음 보는 사안
    m = markSeen(m, "a", "A", 13, 2);
    expect(newSince(memoOf(m, "a"), 13)).toBe(0);
  });

  it("API 가 실패해 숫자를 모르면 예전 기준을 지우지 않는다", () => {
    let m = markSeen(EMPTY_MEMORY, "a", "A", 10, 1);
    m = markSeen(m, "a", "A", null, 2);
    expect(memoOf(m, "a")?.seenCount).toBe(10);
    expect(memoOf(m, "a")?.seenAt).toBe(2);
  });

  it("이어 보기는 다시 봐도 풀리지 않고, 끄면 풀린다", () => {
    let m = setFollow(EMPTY_MEMORY, "a", "A", true, 5);
    m = markSeen(m, "a", "A", 4, 6);
    expect(isFollowing(m, "a")).toBe(true);
    m = setFollow(m, "a", "A", false, 7);
    expect(isFollowing(m, "a")).toBe(false);
    expect(memoOf(m, "a")?.seenCount).toBe(4);
  });

  it("최근 본 것은 RECENT_MAX 개, 고정은 FOLLOW_MAX 개까지만", () => {
    let m: StoryMemory = EMPTY_MEMORY;
    for (let i = 0; i < RECENT_MAX + 5; i++) m = markSeen(m, `r${i}`, "", 1, i);
    m = setFollow(m, "f", "F", true, 100);
    const recent = m.stories.filter((s) => s.followedAt == null);
    expect(recent).toHaveLength(RECENT_MAX);
    expect(recent[0].slug).toBe(`r${RECENT_MAX + 4}`);       // 가장 최근 것이 남는다
    expect(isFollowing(m, "f")).toBe(true);
    let f: StoryMemory = EMPTY_MEMORY;
    for (let i = 0; i < FOLLOW_MAX + 3; i++) f = setFollow(f, `f${i}`, "", true, i);
    expect(prune(f).stories).toHaveLength(FOLLOW_MAX);
  });

  it("첫 화면 순서: 새 기사 있는 것 → 고정 → 최근, 내려간 사안은 뺀다", () => {
    let m = markSeen(EMPTY_MEMORY, "old", "", 5, 1);
    m = markSeen(m, "fresh", "", 5, 2);
    m = setFollow(m, "pinned", "", true, 3);
    m = markSeen(m, "pinned", "", 9, 3);
    m = markSeen(m, "gone", "", 1, 9);
    const counts = new Map([["old", 5], ["fresh", 7], ["pinned", 9]]);
    const rows = continueOrder(m, counts, 3);
    expect(rows.map((r) => r.memo.slug)).toEqual(["fresh", "pinned", "old"]);
    expect(rows[0].fresh).toBe(2);
  });
});
