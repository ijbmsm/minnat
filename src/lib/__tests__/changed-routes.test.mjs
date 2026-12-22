import { describe, it, expect } from "vitest";
import { routesFromChangedFiles, pickUrls } from "../../../scripts/changed-routes.mjs";

const B = "https://drinkplace.kr";
const MAP = [
  B, `${B}/saju`, `${B}/saju/manse`, `${B}/stories/one-sided`, `${B}/developers`,
  ...["갑자", "을축"].map((i) => `${B}/saju/ilju/${i}`),
  ...Array.from({ length: 150 }, (_, n) => `${B}/issues/${n}`),
];

describe("changed-routes", () => {
  it("페이지 파일과 같은 폴더의 부품을 그 경로로 바꾼다, 경로 묶음은 뺀다", () => {
    const r = routesFromChangedFiles([
      "src/app/saju/manse/page.tsx",
      "src/app/stories/(list)/one-sided/page.tsx",
      "src/app/page.tsx",
      "src/lib/seo.ts",
      "src/components/saju-manse.tsx",
    ]);
    expect(r.exact.sort()).toEqual(["", "/saju/manse", "/stories/one-sided"]);
    expect(r.prefixes).toEqual([]);
  });

  it("비공개·API 경로는 고르지 않는다", () => {
    const r = routesFromChangedFiles([
      "src/app/api/v1/manse/route.ts",
      "src/app/mypage/page.tsx",
      "src/app/auth/login/page.tsx",
      "src/app/board/write/page.tsx",
      "src/app/robots.ts",
      "src/app/llms.txt/route.ts",
      "src/app/layout.tsx",
    ]);
    expect(r).toEqual({ exact: [], prefixes: [] });
  });

  it("동적 경로는 사이트맵에서 펼치되, 너무 많으면 건너뛴다", () => {
    const r = routesFromChangedFiles(["src/app/saju/ilju/[ilju]/page.tsx", "src/app/issues/[id]/page.tsx"]);
    const urls = pickUrls(r, MAP);
    expect(urls).toContain(`${B}/saju/ilju/갑자`);
    expect(urls).toContain(`${B}/saju/ilju/을축`);
    expect(urls.some((u) => u.includes("/issues/"))).toBe(false);
  });

  it("사이트맵에 없는 주소는 보내지 않는다", () => {
    const urls = pickUrls(routesFromChangedFiles(["src/app/search/page.tsx", "src/app/developers/page.tsx"]), MAP);
    expect(urls).toEqual([`${B}/developers`]);
  });
});
