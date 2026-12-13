import { test, expect } from "@playwright/test";
import { anyIssuePath } from "./helpers";

// 로그인 안 한 사람이 참여하려 하면, 로그인 화면이 "돌아올 자리"를 들고 있어야 한다.
test.describe("로그인 후 원래 자리로 돌아오기", () => {
  test("마이페이지 → 로그인 화면이 next=/mypage 를 들고 간다", async ({ page }) => {
    await page.goto("/mypage?tab=comments");
    await expect(page).toHaveURL(/\/auth\/login\?next=/);
    expect(decodeURIComponent(new URL(page.url()).searchParams.get("next") ?? "")).toBe("/mypage?tab=comments");
    await expect(page.getByText("내 사주 기록과 댓글을 보려면 로그인이 필요합니다")).toBeVisible();
  });

  test("사건 상세에서 댓글 등록을 누르면 그 기사 #comments 로 돌아올 주소를 든다", async ({ page }) => {
    const path = await anyIssuePath(page);
    await page.goto(path);
    const box = page.getByPlaceholder(/이 사건, 어떻게 보세요\?/);
    await box.scrollIntoViewIfNeeded();
    await box.fill("e2e 로그인 복귀 확인");
    await page.getByRole("button", { name: "로그인하고 등록" }).click();
    await expect(page).toHaveURL(/\/auth\/login\?next=/);
    const next = new URL(page.url()).searchParams.get("next") ?? "";
    expect(next.startsWith(path)).toBe(true);
    expect(next.endsWith("#comments")).toBe(true);
  });

  test("외부 주소는 next 로 받지 않는다", async ({ page }) => {
    await page.goto("/auth/login?next=" + encodeURIComponent("//evil.example"));
    // 문구가 기본값이면 next 를 버린 것이다 (외부 주소로 보낼 문구가 붙지 않는다)
    await expect(page.locator("body")).not.toContainText("evil.example");
  });
});
