import { describe, expect, it } from "vitest";
import { inAppOf } from "../site-events";

const UA = {
  instagram: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 357.0.0.25.101 (iPhone15,3; iOS 18_1; ko_KR; ko; scale=3.00; 1290x2796; 654321) NW/3",
  facebookAndroid: "Mozilla/5.0 (Linux; Android 14; SM-S918N Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/490.0.0.40.108;]",
  facebookIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/490.0.0.40.108;FBBV/1;FBDV/iPhone15,3;FBMD/iPhone;FBSN/iOS;FBSV/18.1;FBSS/3;FBCR/;FBID/phone;FBLC/ko_KR;FBOP/5]",
  kakaotalk: "Mozilla/5.0 (Linux; Android 14; SM-S918N Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36;KAKAOTALK 2410960",
  naver: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 NAVER(inapp; search; 2000; 12.9.4; 15PRO)",
  line: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.20.0",
  threads: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Barcelona 360.0.0.0 (iPhone15,3; iOS 18_1; ko_KR)",
  safari: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  chrome: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

describe("inAppOf", () => {
  it("앱 안 브라우저 이름만 짧게", () => {
    expect(inAppOf(UA.instagram)).toBe("instagram");
    expect(inAppOf(UA.facebookAndroid)).toBe("facebook");
    expect(inAppOf(UA.facebookIos)).toBe("facebook");
    expect(inAppOf(UA.kakaotalk)).toBe("kakaotalk");
    expect(inAppOf(UA.naver)).toBe("naver");
    expect(inAppOf(UA.line)).toBe("line");
    expect(inAppOf(UA.threads)).toBe("threads");
  });
  it("보통 브라우저와 빈 값은 null", () => {
    expect(inAppOf(UA.safari)).toBeNull();
    expect(inAppOf(UA.chrome)).toBeNull();
    expect(inAppOf(null)).toBeNull();
  });
});
