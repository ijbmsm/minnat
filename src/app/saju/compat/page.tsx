import { Nav } from "@/components/nav";
import { SajuCompatPage } from "@/components/saju-compat-page";
import { createClient } from "@/lib/supabase/server";
import { pageMeta } from "@/lib/seo";
import { SAJU_PAGES } from "@/lib/saju-pages";
import { SajuGuide } from "@/components/saju-guide";

export const dynamic = "force-dynamic";

export const metadata = pageMeta({
  title: SAJU_PAGES.compat.title,
  description: SAJU_PAGES.compat.description,
  keywords: SAJU_PAGES.compat.keywords,
  path: "/saju/compat",
  kicker: "사주",
});

export default async function CompatPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { mode } = await searchParams;

  // 비로그인도 두 사람 입력 + 엔진 분석까지 (P1-2). AI 풀이부터 로그인.
  return (
    <>
      <Nav />
      <SajuCompatPage loggedIn={!!user} initialMode={mode === 'invite' ? 'invite' : 'both'} />
      <SajuGuide type="compat" wide />
    </>
  );
}
