import { describe, expect, it } from "vitest";
import { echoCoverage, echoesTitle, whyAddsNothing } from "../echo";

describe("echoCoverage", () => {
  it("같은 말을 다시 하면 높고, 새 내용이 많으면 낮다", () => {
    const title = "이재명 대통령, G20 정상회의 첫날 행사 참석";
    expect(echoesTitle("이재명 대통령이 G20 정상회의 첫날 공식 행사에 참석했어요.", title)).toBe(true);
    expect(
      echoesTitle(
        "김장겸 위원장이 한준호 의원에게 거짓 해명을 했다며 의원직 사퇴를 요구했어요.",
        "김장겸, 한준호에 '거짓해명 사퇴' 촉구",
      ),
    ).toBe(false);
  });

  it("빈 글은 되풀이가 아니다", () => {
    expect(echoCoverage("", "제목")).toBe(0);
    expect(echoesTitle("아무 말", "")).toBe(false);
  });

  it("'왜 중요한가'에 새 사실이 있으면 남긴다", () => {
    const title = "김장겸, 한준호에 '거짓해명 사퇴' 촉구";
    const one = "김장겸 위원장이 한준호 의원에게 거짓 해명을 했다며 의원직 사퇴를 요구했어요.";
    expect(whyAddsNothing("두 사람은 한 의원의 해명이 사실인지를 두고 맞서고 있어요.", title, one)).toBe(false);
    expect(whyAddsNothing("김장겸 위원장이 한준호 의원에게 사퇴를 요구했어요.", title, one)).toBe(true);
  });
});
