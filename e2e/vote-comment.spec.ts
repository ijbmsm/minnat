import { test, expect } from "@playwright/test";
import { anyIssuePath, needsLogin, needsWrites, STORAGE } from "./helpers";

test.describe("투표 → 댓글", () => {
  test("로그인 없이 투표하면 결과(참여 수·비율)가 열린다", async ({ page }) => {
    needsWrites();
    await page.goto(await anyIssuePath(page));
    const section = page.locator('section[aria-labelledby="reaction-title"]');
    await section.scrollIntoViewIfNeeded();
    const choice = section.getByRole("button").first();
    await choice.click();
    await expect(section.getByText(/명 참여/)).toBeVisible();
    await expect(section.getByRole("button", { pressed: true })).toHaveCount(1);
    await expect(section.getByText(/\d+%/).first()).toBeVisible();
  });

  test.describe("로그인한 사람", () => {
    test.use({ storageState: STORAGE });

    test("투표 후 댓글을 쓰면 맨 위에 바로 보인다", async ({ page }) => {
      needsLogin(); needsWrites();
      await page.goto(await anyIssuePath(page));
      const body = `e2e 댓글 ${Date.now()}`;
      const box = page.getByPlaceholder(/이 사건, 어떻게 보세요\?/);
      await box.scrollIntoViewIfNeeded();
      await box.fill(body);
      await page.getByRole("button", { name: "등록", exact: true }).click();
      await expect(page.getByText(body)).toBeVisible();
    });
  });
});
