import Link from "next/link";
import { Nav } from "@/components/nav";
import { BreadcrumbJsonLd } from "@/components/json-ld";
import { pageMeta, jsonLd, SITE_URL } from "@/lib/seo";
import { INK } from "@/lib/saju-ink";
import { SAMJAE_PATH, TTI, samjaeOf, ttiPagePath, ttiYear } from "@/lib/saju/zodiac-year";

/**
 * 2027 삼재 띠 — "2027 삼재" 검색에 답하는 쪽. 띠별 삼재 여부를 계산만 한다 (LLM 없음).
 */
const YEAR = 2027;
const SERIF = 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif';
const SANS = 'var(--font-sans), "Apple SD Gothic Neo", sans-serif';

const now = TTI.filter((t) => samjaeOf(t.branch, YEAR));
const next = TTI.filter((t) => samjaeOf(t.branch, YEAR + 1) === "들삼재");
const yearsOf = (branch: (typeof TTI)[number]) => ttiYear(branch, YEAR).birthYears.slice(-5).map((y) => `${String(y).slice(2)}년생`).join("·");

export const metadata = pageMeta({
  title: `2027 삼재 띠 — ${now.map((t) => t.name).join("·")} 날삼재`,
  description: `2027년 정미년 삼재는 ${now.map((t) => `${t.name}(${yearsOf(t)})`).join(", ")}이고 날삼재(나가는 삼재)예요. 2028년 들삼재는 ${next.map((t) => t.name).join("·")}예요. 띠별로 정리했어요.`,
  path: SAMJAE_PATH(YEAR),
  kicker: "사주",
  keywords: ["2027 삼재", "2027년 삼재 띠", "정미년 삼재", "날삼재", "2028 삼재", ...now.map((t) => `${t.name} 삼재`)],
});

export default function Samjae2027Page() {
  const url = `${SITE_URL}${SAMJAE_PATH(YEAR)}`;
  const faq = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "2027년 삼재 띠는?",
        acceptedAnswer: { "@type": "Answer", text: `2027년 정미년 삼재는 ${now.map((t) => t.name).join("·")}이고, 세 해 중 마지막인 날삼재예요.` },
      },
      {
        "@type": "Question",
        name: "2028년 삼재 띠는?",
        acceptedAnswer: { "@type": "Answer", text: `2028년 무신년에는 ${next.map((t) => t.name).join("·")}가 들삼재에 들어가요.` },
      },
    ],
  };
  const card = { marginTop: 22, border: `1px solid ${INK.cardLine}`, borderRadius: 14, background: INK.card, padding: "20px 18px" } as const;
  const body = { margin: "10px 0 0", fontSize: 16, lineHeight: 1.75, color: INK.ink, wordBreak: "keep-all" } as const;
  const note = { margin: "12px 0 0", fontFamily: SANS, fontSize: 13, lineHeight: 1.65, color: INK.ink45, wordBreak: "keep-all" } as const;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faq) }} />
      <BreadcrumbJsonLd
        items={[
          { name: "술자리", url: SITE_URL },
          { name: "사주", url: `${SITE_URL}/saju` },
          { name: "2027 운세", url: `${SITE_URL}/saju/2027` },
          { name: "2027 삼재", url },
        ]}
      />
      <Nav />
      <main style={{ minHeight: "100dvh", background: INK.bg, color: INK.ink, fontFamily: SERIF, padding: "76px 16px 56px" }}>
        <div style={{ maxWidth: 520, margin: "0 auto" }}>
          <p style={{ margin: 0, textAlign: "center", fontFamily: SANS, fontSize: 13, fontWeight: 600, color: INK.ink45 }}>2027 정미년(붉은 양의 해)</p>
          <h1 style={{ margin: "8px 0 0", textAlign: "center", fontSize: 26, fontWeight: 700 }}>2027 삼재 띠</h1>
          <p style={{ margin: "12px 0 0", textAlign: "center", fontSize: 20, fontWeight: 700, color: INK.gold }}>
            {now.map((t) => t.name).join(" · ")}
          </p>
          <p style={{ margin: "6px 0 0", textAlign: "center", fontFamily: SANS, fontSize: 14, color: INK.ink70 }}>세 해 중 마지막, 날삼재</p>

          <section style={card}>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>삼재가 뭐예요</h2>
            <p style={body}>
              전통적으로 띠마다 아홉 해 주기로 세 해씩 조심하라고 본 시기예요. 첫해를 들삼재, 둘째 해를 눌삼재, 셋째 해를 날삼재라고 불러요.
              2027년은 돼지·토끼·양띠의 셋째 해라 삼재가 끝나 가는 해예요.
            </p>
          </section>

          <section style={card}>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>띠별로 보면</h2>
            <ul style={{ listStyle: "none", margin: "12px 0 0", padding: 0, display: "grid", gap: 8 }}>
              {TTI.map((t) => {
                const s = samjaeOf(t.branch, YEAR);
                const s2 = samjaeOf(t.branch, YEAR + 1);
                return (
                  <li key={t.slug} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, minHeight: 44, borderBottom: `1px solid ${INK.cardLine}`, fontFamily: SANS, fontSize: 15 }}>
                    <Link href={ttiPagePath(YEAR, t.slug)} style={{ color: INK.ink, textDecoration: "none", fontWeight: 600 }}>{t.name}</Link>
                    <span style={{ color: s ? INK.gold : INK.ink45, fontWeight: s ? 700 : 400 }}>
                      {s ? `2027 ${s}` : s2 ? `2028 ${s2}` : "삼재 아님"}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p style={note}>띠는 입춘(양력 2월 4일 무렵) 기준이에요. 1월이나 2월 초에 태어났다면 한 해 앞 띠일 수 있어요.</p>
          </section>

          <div style={{ marginTop: 26, textAlign: "center" }}>
            <Link
              href="/saju/2027?utm_source=samjae"
              style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: 48, padding: "0 22px", borderRadius: 12, background: INK.gold, color: INK.onGold, fontFamily: SANS, fontSize: 16, fontWeight: 700, textDecoration: "none" }}
            >
              생일 넣고 내 2027 카드 보기
            </Link>
            <p style={note}>삼재는 띠 하나로 보는 풀이예요. 생일을 넣으면 내 사주로 본 2027 키워드와 좋은 달이 나와요. 로그인 없이 무료예요.</p>
          </div>
        </div>
      </main>
    </>
  );
}
