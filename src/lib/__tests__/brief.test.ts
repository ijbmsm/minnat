import { describe, it, expect } from "vitest";
import { cleanEmail, cleanKeyword, cleanKeywords } from "@/lib/brief/keywords";
import { briefWindow, firstSentence, groupBrief, type BriefRow } from "@/lib/brief/build";
import { briefSubject, esc, issueHref, renderBriefHtml } from "@/lib/brief/render";
import { safePath } from "@/lib/brief/server";

const row = (over: Partial<BriefRow>): BriefRow => ({
  id: "i1", title: "제목", summary: "요약 첫 문장이다. 둘째 문장.", actor_name: null, category: "media_coverage",
  criminal_stage: null, coverage_count: 3, source_name: "한겨레", event_id: null, published_at: null, created_at: "2026-12-21T00:00:00Z",
  ...over,
});

describe("brief keywords", () => {
  it("필터 문법을 깨는 글자를 뺀다", () => {
    expect(cleanKeyword('이재명",title.eq.x')).toBe("이재명titleeqx");
    expect(cleanKeyword("a")).toBeNull();
    expect(cleanKeyword("  법사위  ")).toBe("법사위");
  });
  it("쉼표로 나누고 중복을 빼고 10개까지", () => {
    expect(cleanKeywords("이재명, 이재명,장동혁\n국민의힘")).toEqual(["이재명", "장동혁", "국민의힘"]);
    expect(cleanKeywords(Array.from({ length: 15 }, (_, i) => `키워드${i}`))).toHaveLength(10);
  });
  it("이메일", () => {
    expect(cleanEmail(" A@B.co ")).toBe("a@b.co");
    expect(cleanEmail("nope")).toBeNull();
  });
});

describe("brief window", () => {
  it("7시 이후면 오늘 7시까지, 이전이면 어제 7시까지 (KST)", () => {
    const after = briefWindow(new Date("2026-12-21T22:30:00Z")); // 12-22 07:30 KST
    expect(after.day).toBe("2026-12-22");
    expect(after.until.toISOString()).toBe("2026-12-21T22:00:00.000Z");
    expect(after.since.toISOString()).toBe("2026-12-20T22:00:00.000Z");
    const before = briefWindow(new Date("2026-12-21T20:00:00Z")); // 12-22 05:00 KST
    expect(before.day).toBe("2026-12-21");
  });
});

describe("groupBrief", () => {
  it("같은 기사·같은 사건은 한 번만, 걸리지 않는 행은 버린다", () => {
    const rows = new Map<string, BriefRow[]>([
      ["이재명", [row({ id: "a", title: "이재명 대통령 회견", event_id: "e1" }), row({ id: "b", title: "이재명 지지율", event_id: "e1" }), row({ id: "z", title: "무관한 기사" })]],
      ["지지율", [row({ id: "a", title: "이재명 대통령 회견 지지율", event_id: "e1" }), row({ id: "c", title: "정당 지지율 조사" })]],
    ]);
    const g = groupBrief(["이재명", "지지율"], rows);
    expect(g[0].items.map((i) => i.id)).toEqual(["a"]);
    expect(g[1].items.map((i) => i.id)).toEqual(["c"]);
    expect(g[0].items[0].line).toBe("요약 첫 문장이다.");
    expect(g[0].items[0].label).toBe("보도 모음");
  });
  it("형사 단계가 있으면 단계를 라벨로", () => {
    const g = groupBrief(["홍길동"], new Map([["홍길동", [row({ actor_name: "홍길동", criminal_stage: "indicted" })]]]));
    expect(g[0].items[0].label).toBe("기소");
  });
});

describe("render", () => {
  const brief = { day: "2026-12-22", since: "", until: "", total: 1,
    groups: [{ keyword: "이재명", items: [{ id: "x1", title: "<script>alert(1)</script>", line: "a & b", label: null, sources: 2, sourceName: null }] }] };
  it("바깥 글은 escape 한다", () => {
    const html = renderBriefHtml(brief, { baseUrl: "https://drinkplace.kr" });
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("a &amp; b");
  });
  it("보낸 메일에만 픽셀·클릭 기록", () => {
    expect(renderBriefHtml(brief, { baseUrl: "https://d.kr" })).not.toContain("/api/brief/o/");
    const sent = renderBriefHtml(brief, { baseUrl: "https://d.kr", sendId: "s1", token: "t".repeat(32) });
    expect(sent).toContain("/api/brief/o/s1");
    expect(sent).toContain(esc(issueHref("https://d.kr", "x1", "s1")));
    expect(sent).toContain("ask=stop");
  });
  it("제목", () => {
    expect(briefSubject(brief)).toBe("[술자리 브리핑] 12월 22일 (화) 이재명 등 1건");
    expect(briefSubject({ ...brief, total: 0, groups: [{ keyword: "x", items: [] }] })).toContain("새 소식 없음");
  });
  it("첫 문장", () => {
    expect(firstSentence("가나다. 라마바.")).toBe("가나다.");
    expect(firstSentence("가".repeat(200)).length).toBe(110);
  });
});

describe("safePath", () => {
  it("사이트 안 이슈 경로만", () => {
    expect(safePath("/issues/abc-123")).toBe("/issues/abc-123");
    expect(safePath("https://evil.com")).toBe("/politics");
    expect(safePath("//evil.com")).toBe("/politics");
    expect(safePath(null)).toBe("/politics");
  });
});

describe("privacy notice", () => {
  it("수집 항목·목적·보관 기간이 다 있다", async () => {
    const { PRIVACY_NOTICE } = await import("@/lib/brief/keywords");
    expect(PRIVACY_NOTICE.map(([k]) => k)).toEqual(["수집 항목", "목적", "보관 기간"]);
  });
});
