import { describe, it, expect } from "vitest";
import { cleanEmail, cleanKeyword, cleanKeywords } from "@/lib/brief/keywords";
import { briefWindow, firstSentence, groupBrief, pickTop, tierOf, titleSimilarity, type BriefItem, type BriefRow } from "@/lib/brief/build";
import { briefSubject, esc, flowLink, issueHref, renderBriefHtml, renderBriefText, trackedHref } from "@/lib/brief/render";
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
    expect(g[0].items[0].similar).toBe(1); // 같은 사건 b 를 합쳤다
  });
  it("제목이 거의 같은 다른 사건 기사도 하나로 합친다 (12/21 실제 제목)", () => {
    const rows = new Map<string, BriefRow[]>([
      ["조희대", [
        row({ id: "a", title: "주진우, 조희대 탄핵 반대 서명 60만 명 주장", event_id: "e1", coverage_count: 2 }),
        row({ id: "b", title: "조희대 탄핵 반대 서명 60만명 돌파", event_id: "e2" }),
        row({ id: "c", title: "민주당, 조희대 탄핵 소추 소통 미흡 언급", event_id: "e3" }),
      ]],
    ]);
    const g = groupBrief(["조희대"], rows);
    expect(g[0].items.map((i) => i.id)).toEqual(["a", "c"]);
    expect(g[0].items[0].similar).toBe(1);
  });
  it("다른 사람이 같은 말을 다룬 기사는 합치지 않는다", () => {
    expect(titleSimilarity('김민석 "대법원장 탄핵은 민주주의 성장통"', "장동혁, 김민석 '탄핵 성장통' 발언에 '조폭·일진 소리'")).toBeLessThan(0.55);
    expect(titleSimilarity('김민석 "대법원장 탄핵은 민주주의 성장통"', '김민석 "대법원장 탄핵은 성장통" 발언')).toBeGreaterThanOrEqual(0.55);
  });
  it("칸이 찬 키워드는 남는 기사를 다음 키워드에 넘긴다", () => {
    const titles = ["예산안 처리 합의", "국정감사 증인 채택", "선거구 획정 논의", "원내대표 회동 결렬", "외교 순방 일정 발표", "당 대표 출마 선언", "지역 공약 점검 회의"];
    const many = titles.map((t, i) => row({ id: `m${i}`, title: `${t} 소식`, actor_name: "홍길동" }));
    const g = groupBrief(["홍길동", "소식"], new Map([["홍길동", many], ["소식", many]]));
    expect(g[0].items).toHaveLength(5);
    expect(g[1].items.map((i) => i.id)).toEqual(["m5", "m6"]);
  });
  it("형사 단계가 있으면 단계를 라벨로", () => {
    const g = groupBrief(["홍길동"], new Map([["홍길동", [row({ actor_name: "홍길동", criminal_stage: "indicted" })]]]));
    expect(g[0].items[0].label).toBe("기소");
  });
});

const item = (over: Partial<BriefItem>): BriefItem => ({
  id: "x1", keyword: "이재명", title: "제목", line: "", label: null, sources: 1, sourceName: null, eventId: null, similar: 0, tier: 0, story: null,
  ...over,
});

describe("tier / top", () => {
  it("공식 단계 > 법안 발의·정책 > 그 밖", () => {
    expect(tierOf({ category: "media_coverage", criminal_stage: "indicted" })).toBe(2);
    expect(tierOf({ category: "bill_plenary", criminal_stage: null })).toBe(2);
    expect(tierOf({ category: "bill_proposed", criminal_stage: null })).toBe(1);
    expect(tierOf({ category: "controversial_statement", criminal_stage: "investigation" })).toBe(0);
  });
  it("단계 먼저, 그다음 매체 수로 3건을 고르고 아래 묶음에서 뺀다", () => {
    const groups = [
      { keyword: "가", items: [item({ id: "a", sources: 9 }), item({ id: "b", sources: 1, tier: 2 })] },
      { keyword: "나", items: [item({ id: "c", sources: 3, keyword: "나" }), item({ id: "d", sources: 2, keyword: "나" })] },
    ];
    const { top, groups: rest } = pickTop(groups);
    expect(top.map((t) => t.id)).toEqual(["b", "a", "c"]);
    expect(rest[0].items).toHaveLength(0);
    expect(rest[1].items.map((i) => i.id)).toEqual(["d"]);
  });
  it("기사가 3건 이하면 맨 위 칸을 안 만든다", () => {
    const groups = [{ keyword: "가", items: [item({ id: "a" }), item({ id: "b" }), item({ id: "c" })] }];
    expect(pickTop(groups).top).toEqual([]);
  });
});

describe("render", () => {
  const brief = { day: "2026-12-22", since: "", until: "", total: 1, top: [],
    groups: [{ keyword: "이재명", items: [item({ title: "<script>alert(1)</script>", line: "a & b", sources: 2 })] }] };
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
  it("사안이 있으면 사안 화면, 없으면 기사의 앞뒤 흐름 칸으로", () => {
    expect(flowLink(item({}))).toEqual({ path: "/issues/x1#flow", text: "앞뒤 흐름 보기" });
    expect(flowLink(item({ story: { slug: "kim-tanhaek", title: "대법원장 탄핵" } }))).toEqual({ path: "/stories/kim-tanhaek", text: "사안 흐름: 대법원장 탄핵" });
    const sent = renderBriefHtml(brief, { baseUrl: "https://d.kr", sendId: "s1" });
    expect(sent).toContain(esc(trackedHref("https://d.kr", "/issues/x1#flow", "s1")));
    expect(safePath(decodeURIComponent(trackedHref("https://d.kr", "/issues/x1#flow", "s1").split("to=")[1]))).toBe("/issues/x1#flow");
  });
  it("맨 위 3건과 합친 기사 수를 메일에 적는다", () => {
    const withTop = { ...brief, total: 4, top: [item({ id: "t1", keyword: "이재명", label: "기소", similar: 2 })] };
    const html = renderBriefHtml(withTop, { baseUrl: "https://d.kr" });
    expect(html).toContain("오늘 꼭 볼 1건");
    expect(html).toContain("비슷한 기사 2건 합침");
    expect(html).toContain("위에 1건");
    expect(renderBriefText(withTop, { baseUrl: "https://d.kr" })).toContain("■ 오늘 꼭 볼 1건");
    expect(html).not.toMatch(/border-left/);
  });
  it("제목", () => {
    expect(briefSubject(brief)).toBe("[술자리 브리핑] 12월 22일 (화) 이재명 등 1건");
    expect(briefSubject({ ...brief, groups: [{ keyword: "이재명", items: [] }], top: [item({})] })).toContain("이재명");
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
    expect(safePath("/issues/abc#flow")).toBe("/issues/abc#flow");
    expect(safePath("/issues/abc#evil")).toBe("/politics");
    expect(safePath("/stories/ijaemyeong-ssangbangwool")).toBe("/stories/ijaemyeong-ssangbangwool");
    expect(safePath("/stories/../admin")).toBe("/politics");
  });
});

describe("privacy notice", () => {
  it("수집 항목·목적·보관 기간이 다 있다", async () => {
    const { PRIVACY_NOTICE } = await import("@/lib/brief/keywords");
    expect(PRIVACY_NOTICE.map(([k]) => k)).toEqual(["수집 항목", "목적", "보관 기간"]);
  });
});
