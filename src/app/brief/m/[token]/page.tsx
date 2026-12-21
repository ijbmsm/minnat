import { notFound } from "next/navigation";
import { Nav } from "@/components/nav";
import { createServiceClient } from "@/lib/supabase/service";
import { cleanToken } from "@/lib/brief/server";
import { BriefManage } from "./manage";

/** 브리핑 관리 화면 — 메일 속 링크로만 온다. 검색엔진에 안 보이고, 캐시하지 않는다 */
export const dynamic = "force-dynamic";
export const metadata = { title: "정치 브리핑 설정", robots: { index: false, follow: false } };

const SANS = 'var(--font-sans), "Apple SD Gothic Neo", sans-serif';

export default async function BriefManagePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ ask?: string; welcome?: string }>;
}) {
  const { token: raw } = await params;
  const sp = await searchParams;
  const token = cleanToken(raw);
  if (!token) notFound();
  const { data } = await createServiceClient()
    .from("brief_subscribers")
    .select("email, keywords, status, wants_pay")
    .eq("token", token)
    .maybeSingle();
  if (!data) notFound();

  return (
    <>
      <Nav />
      <main style={{ minHeight: "100dvh", background: "var(--canvas)", color: "var(--fg)", fontFamily: SANS, paddingTop: 72, paddingBottom: 72 }}>
        <div style={{ maxWidth: 560, margin: "0 auto", padding: "0 16px" }}>
          <h1 style={{ fontSize: 24, fontWeight: 700, margin: "8px 0 6px" }}>정치 브리핑 설정</h1>
          <p style={{ fontSize: 14, color: "var(--fg-3)", margin: 0 }}>{data.email as string}</p>
          <BriefManage
            token={token}
            initialKeywords={(data.keywords as string[]) ?? []}
            initialStatus={data.status as string}
            initialWantsPay={Boolean(data.wants_pay)}
            ask={sp.ask === "pay" || sp.ask === "stop" ? sp.ask : null}
            welcome={sp.welcome === "1"}
          />
        </div>
      </main>
    </>
  );
}
