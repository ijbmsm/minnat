import { describe, it, expect } from "vitest";
import { pickPersonStory, type PersonStoryRow } from "../person-now";

const issue = { title: "김장겸, 한준호에 '거짓해명 사퇴' 촉구", actor_name: "김장겸", published_at: "2026-09-24T12:15:00Z" };
const row = (o: Partial<PersonStoryRow>): PersonStoryRow => ({
  slug: "s", title: "t", status: "ongoing", updated_at: "2026-12-19T00:00:00Z", people: [], one_line: null, ...o,
});

describe("pickPersonStory", () => {
  it("제목에 나온 사람이 주인공인 진행 중 사안", () => {
    const out = pickPersonStory([
      row({ slug: "han", title: "한준호 행정안전부 장관 임명", people: [{ name: "한준호" }, { name: "이재명" }], one_line: "한 장관은 15일 취임했어요." }),
      row({ slug: "other", title: "조희대 탄핵소추", people: [{ name: "조희대" }] }),
    ], issue);
    expect(out).toEqual({ slug: "han", title: "한준호 행정안전부 장관 임명", name: "한준호", line: "한 장관은 15일 취임했어요.", updated_at: "2026-12-19T00:00:00Z" });
  });
  it("주인공이 아니면(세 번째 이후) 잇지 않는다", () => {
    expect(pickPersonStory([row({ people: [{ name: "가나" }, { name: "다라" }, { name: "한준호" }] })], issue)).toBeNull();
  });
  it("끝난 사안·기사보다 2주 안에 멈춘 사안·이미 든 사안은 뺀다", () => {
    const p = [{ name: "한준호" }];
    expect(pickPersonStory([row({ people: p, status: "closed" })], issue)).toBeNull();
    expect(pickPersonStory([row({ people: p, updated_at: "2026-09-30T00:00:00Z" })], issue)).toBeNull();
    expect(pickPersonStory([row({ slug: "x", people: p })], issue, "x")).toBeNull();
  });
  it("이름이 사안 제목에 나오는 쪽을 먼저", () => {
    const out = pickPersonStory([
      row({ slug: "newer", title: "국회 예산안", people: [{ name: "김장겸" }], updated_at: "2026-12-20T00:00:00Z" }),
      row({ slug: "titled", title: "김장겸 방송장악 논란", people: [{ name: "김장겸" }], updated_at: "2026-12-10T00:00:00Z" }),
    ], issue);
    expect(out?.slug).toBe("titled");
  });
});
