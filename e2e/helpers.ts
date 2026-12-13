import { test, type Page } from "@playwright/test";

export const WRITES = process.env.E2E_ALLOW_WRITES === "1";
export const STORAGE = process.env.E2E_STORAGE_STATE;

export const needsLogin = () => test.skip(!STORAGE, "E2E_STORAGE_STATE 가 없어 로그인 흐름은 건너뜀");
export const needsWrites = () => test.skip(!WRITES, "E2E_ALLOW_WRITES=1 이 아니라 DB 에 쓰는 흐름은 건너뜀");

/** 첫 화면에서 아무 사건 상세 하나의 경로를 고른다 (특정 id 에 기대지 않는다). */
export async function anyIssuePath(page: Page): Promise<string> {
  const fromEnv = process.env.E2E_ISSUE_PATH;
  if (fromEnv) return fromEnv;
  await page.goto("/");
  const href = await page.locator('a[href^="/issues/"]').first().getAttribute("href");
  if (!href) throw new Error("첫 화면에서 /issues/ 링크를 찾지 못했다. E2E_ISSUE_PATH 로 지정해 주세요");
  return href;
}
