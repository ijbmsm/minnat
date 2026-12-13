import { defineConfig } from "@playwright/test";

/**
 * e2e — Vercel 프리뷰(또는 로컬)에 대고 돈다.
 *
 *   E2E_BASE_URL=https://<preview>.vercel.app npx playwright test
 *
 * 프리뷰 보호가 켜져 있으면 VERCEL_AUTOMATION_BYPASS_SECRET 을 넣는다.
 * 로그인한 흐름은 E2E_STORAGE_STATE(로그인된 브라우저 상태 JSON)가 있을 때만 돈다.
 * DB 에 쓰는 흐름(투표·댓글 등록·삭제)은 E2E_ALLOW_WRITES=1 일 때만 돈다 —
 * 프리뷰와 운영이 같은 Supabase 를 쓰기 때문이다.
 */
const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;

export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    trace: "retain-on-failure",
    extraHTTPHeaders: bypass
      ? { "x-vercel-protection-bypass": bypass, "x-vercel-set-bypass-cookie": "true" }
      : undefined,
  },
});
