import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Nav } from "@/components/nav";
import Skeleton from "./skeleton";
import { SajuPage } from "@/components/saju-page";
import type { ReadingType } from "@/components/saju-page";
import { createClient } from "@/lib/supabase/server";
import { pageMeta } from "@/lib/seo";
import { SAJU_PAGES, type SajuPageKey } from "@/lib/saju-pages";
import { SajuGuide } from "@/components/saju-guide";
import { hreflang } from "@/lib/saju/intl/locale";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  if (!["full", "today", "love", "career"].includes(type)) return {};
  const meta = SAJU_PAGES[type as SajuPageKey];
  return pageMeta({
    title: meta.title,
    description: meta.description,
    keywords: meta.keywords,
    path: `/saju/${type}`,
    kicker: "사주",
    // 오늘의 운은 영어·일본어판이 있다
    ...(type === "today" ? { languages: hreflang("today", "/saju/today") } : {}),
  });
}

/**
 * 비로그인도 폼과 원국 미리보기까지 본다 (플랜 P1-1). AI 풀이부터 로그인.
 * 로그인 여부는 서버에서 한 번 읽어 내려보내 클라이언트 깜빡임을 없앤다.
 */
export default async function SajuTypePage({ params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  if (!["full", "today", "love", "career"].includes(type)) notFound();

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  return (
    <>
      <Nav />
      {/* SajuPage 가 useSearchParams 로 결과 상태(?r=1)를 읽으므로 Suspense 경계가 필요하다 */}
      <Suspense fallback={<Skeleton />}>
        <SajuPage fixedType={type as ReadingType} loggedIn={!!user} />
      </Suspense>
      <SajuGuide type={type as SajuPageKey} wide />
    </>
  );
}
