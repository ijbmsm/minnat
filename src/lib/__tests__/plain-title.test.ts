import { describe, it, expect } from "vitest";
import { plainTitle } from "../plain-title";

describe("plainTitle", () => {
  it("한자 약칭을 한국어로", () => {
    expect(plainTitle("李, 민주당 5선 이상 중진과 만찬 회동")).toBe("이재명, 민주당 5선 이상 중진과 만찬 회동");
    expect(plainTitle('주진우 발언 논란…與 "의원직 사퇴하라"')).toBe('주진우 발언 논란…여당 "의원직 사퇴하라"');
    expect(plainTitle("尹 대선 허위사실 공표 2심도 유죄")).toBe("윤석열 대선 허위사실 공표 2심도 유죄");
  });
  it("뒤에 바로 한글이 붙으면 띄운다", () => {
    expect(plainTitle("前장관 소환")).toBe("전 장관 소환");
    expect(plainTitle("與지도부")).toBe("여당 지도부");
  });
  it("뜻이 여럿인 글자는 그대로", () => {
    expect(plainTitle("韓 총리 사의")).toBe("韓 총리 사의");
  });
  it("빈 값", () => {
    expect(plainTitle(null)).toBe("");
    expect(plainTitle("")).toBe("");
  });
});
