import type { Metadata } from "next";
import { Nav } from "@/components/nav";
import { Saju2027MyPage } from "@/components/saju-2027-my-page";
import { createClient } from "@/lib/supabase/server";

// 주소가 곧 열쇠라 검색에 잡히지 않고, 다른 사이트로 나갈 때 주소를 넘기지 않는다
export const metadata: Metadata = { title: "내 2027 새해 운세", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  let loggedIn = false;
  try { loggedIn = !!(await (await createClient()).auth.getUser()).data.user; } catch { /* 로그인 안 한 것으로 */ }
  return <><Nav /><Saju2027MyPage k={typeof q.k === "string" ? q.k : ""} wantsSave={q.save === "1"} loggedIn={loggedIn} /></>;
}
