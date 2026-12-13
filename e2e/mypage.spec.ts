import { test, expect } from "@playwright/test";
import { anyIssuePath, needsLogin, needsWrites, STORAGE } from "./helpers";

test.describe("마이페이지", () => {
  test.use({ storageState: STORAGE });

  test("탭 세 개가 보이고 내 댓글 탭으로 옮겨진다", async ({ page }) => {
    needsLogin();
    await page.goto("/mypage");
    for (const t of ["내 사주", "내 댓글", "팔로우한 사건"]) await expect(page.getByRole("link", { name: t, exact: true })).toBeVisible();
    await page.getByRole("link", { name: "내 댓글", exact: true }).click();
    await expect(page).toHaveURL(/tab=comments/);
  });

  test("방금 쓴 댓글을 마이페이지에서 지우면 목록과 기사에서 사라진다", async ({ page }) => {
    needsLogin(); needsWrites();
    const issue = await anyIssuePath(page);
    await page.goto(issue);
    const body = `e2e 삭제 확인 ${Date.now()}`;
    const box = page.getByPlaceholder(/이 사건, 어떻게 보세요\?/);
    await box.scrollIntoViewIfNeeded();
    await box.fill(body);
    await page.getByRole("button", { name: "등록", exact: true }).click();
    await expect(page.getByText(body)).toBeVisible();

    await page.goto("/mypage?tab=comments");
    const row = page.locator("li").filter({ hasText: body });
    await expect(row).toBeVisible();
    page.once("dialog", (d) => d.accept()); // "이 댓글을 삭제할까요?"
    await row.getByRole("button", { name: "삭제" }).click();
    await expect(row).toHaveCount(0);

    await page.goto(issue);
    await expect(page.getByText(body)).toHaveCount(0);
  });
});
