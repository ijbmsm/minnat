import { Suspense } from "react";
import { Nav } from "@/components/nav";
import { pageMeta } from "@/lib/seo";
import { createPublicClient } from "@/lib/supabase/public";
import { suggestKeywords } from "@/lib/brief/build";
import { BriefSignup } from "./signup";

/**
 * 정치 브리핑 무료 체험 신청 (수익 실험 1, 2026-12-21).
 * 1:1 로 링크를 받은 사람이 오는 곳이라 검색 노출은 막아 둔다 (체험이 끝나고 결제가 붙으면 연다).
 */
export const revalidate = 3600;

export const metadata = pageMeta({
  title: "정치 브리핑 무료 체험",
  description: "고른 정치인·정당·법안 키워드가 어제 어떻게 됐는지 매일 아침 7시 30분 메일로 받아 보세요. 검증을 통과한 기사만, 평가 없이.",
  path: "/brief",
  noindex: true,
});

const SANS = 'var(--font-sans), "Apple SD Gothic Neo", sans-serif';

export default async function BriefPage() {
  const suggestions = await suggestKeywords(createPublicClient()).catch(() => []);
  return (
    <>
      <Nav />
      <main style={{ minHeight: "100dvh", background: "var(--canvas)", color: "var(--fg)", fontFamily: SANS, paddingTop: 72, paddingBottom: 72 }}>
        <div style={{ maxWidth: 680, margin: "0 auto", padding: "0 16px" }}>
          <p style={{ fontSize: 13, color: "var(--accent)", fontWeight: 600, margin: 0 }}>2주 무료 체험</p>
          <h1 style={{ fontSize: 28, fontWeight: 700, margin: "6px 0 10px", lineHeight: 1.35, wordBreak: "keep-all" }}>
            챙겨 보는 정치인·법안, 매일 아침 7시 30분에 한 통으로
          </h1>
          <p style={{ fontSize: 16, lineHeight: 1.75, color: "var(--fg-2)", margin: 0, wordBreak: "keep-all" }}>
            키워드를 고르면 어제 아침 7시부터 오늘 7시까지 그 이름이 나온 기사를 모아 보내요.
            자동 검증을 통과한 기사만 담고, 몇 개 매체가 다뤘는지와 기소·1심·징계 같은 공식 단계를 같이 적어요. 평가나 해석은 넣지 않아요.
          </p>

          <ul style={{ margin: "18px 0 0", padding: 0, listStyle: "none", display: "grid", gap: 8 }}>
            {[
              ["대관·홍보", "담당 의원·상임위·정당 소식을 출근 전에 확인"],
              ["보좌진·연구", "상대 당·관심 법안 동향을 빠짐없이"],
              ["기자", "출입처 인물의 어제 보도를 한 번에"],
            ].map(([who, what]) => (
              <li key={who} style={{ fontSize: 15, lineHeight: 1.6, color: "var(--fg-2)" }}>
                <span style={{ color: "var(--fg)", fontWeight: 700 }}>{who}</span> · {what}
              </li>
            ))}
          </ul>

          <Suspense fallback={null}>
            <BriefSignup suggestions={suggestions} />
          </Suspense>

          <h2 style={{ fontSize: 18, fontWeight: 700, margin: "44px 0 10px" }}>오늘 아침 메일 예시</h2>
          <p style={{ fontSize: 14, color: "var(--fg-3)", margin: "0 0 10px" }}>이재명·장동혁·국민의힘을 골랐다면 오늘 이렇게 왔어요.</p>
          <iframe
            src="/api/brief/preview"
            title="정치 브리핑 메일 예시"
            style={{ width: "100%", height: 720, border: "1px solid var(--line)", borderRadius: 12, background: "#f6f6f8" }}
            loading="lazy"
          />
          <p style={{ fontSize: 13, color: "var(--fg-4)", margin: "16px 0 0", lineHeight: 1.7 }}>
            이메일 주소와 키워드만 받아요. 메일마다 아래에 키워드 바꾸기·그만 받기 링크가 있어요.
          </p>
        </div>
      </main>
    </>
  );
}
