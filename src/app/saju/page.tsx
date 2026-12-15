import Link from "next/link";
import { Nav } from "@/components/nav";
import { SajuCards } from "@/components/saju-cards";
import { WebApplicationJsonLd, FaqPageJsonLd } from "@/components/json-ld";
import { pageMeta } from "@/lib/seo";
import { SAJU_FAQ, SAJU_PAGES, type SajuPageKey } from "@/lib/saju-pages";

export const metadata = pageMeta({
  title: "무료 사주팔자 AI 풀이",
  description: "생년월일시 입력 → 전통 명리학 기반 AI 사주 분석. 종합·연애운·직업운·오늘운세 무료 제공.",
  keywords: ["무료 사주", "사주팔자", "AI 사주", "오늘 운세", "연애운 사주", "직업운", "사주 풀이"],
  path: "/saju",
  kicker: "사주",
});

const ORDER: SajuPageKey[] = ["full", "today", "love", "career", "compat"];

const INK = "rgb(var(--sj-ink-rgb) / 0.94)";
const INK70 = "rgb(var(--sj-ink-rgb) / 0.70)";
const HAIR = "rgb(var(--sj-ink-rgb) / 0.085)";

export default function SajuLandingPage() {
  return (
    <>
      <WebApplicationJsonLd
        name="술자리 사주"
        description="전통 명리학 기반 AI 사주팔자 풀이. 종합·연애운·직업운·오늘운세 무료 제공."
        url="https://drinkplace.kr/saju"
      />
      <FaqPageJsonLd items={SAJU_FAQ} />
      <Nav />
      <SajuCards />
      {/* 검색엔진·AI 답변이 읽는 설명. 카드 목록은 클라이언트 컴포넌트라 여기서 서버 HTML 로 한 번 더 적는다 */}
      <div style={{ background: "var(--sj-bg)" }}>
      <section
        aria-labelledby="saju-guide"
        style={{ maxWidth: 880, margin: "0 auto", padding: "8px 24px 96px", color: INK70, fontSize: 14, lineHeight: 1.7 }}
      >
        <h2 id="saju-guide" style={{ color: INK, fontSize: 18, fontWeight: 600, margin: "0 0 12px" }}>
          술자리 사주에서 볼 수 있는 풀이
        </h2>
        <ul style={{ listStyle: "none", padding: 0, margin: "0 0 40px", borderTop: `1px solid ${HAIR}` }}>
          {ORDER.map((k) => (
            <li key={k} style={{ padding: "12px 0", borderBottom: `1px solid ${HAIR}` }}>
              <Link href={`/saju/${k}`} style={{ color: INK, textDecoration: "none", fontWeight: 600 }}>
                {SAJU_PAGES[k].title}
              </Link>
              <p style={{ margin: "4px 0 0" }}>{SAJU_PAGES[k].description}</p>
            </li>
          ))}
        </ul>
        <h2 style={{ color: INK, fontSize: 18, fontWeight: 600, margin: "0 0 12px" }}>자주 묻는 질문</h2>
        <dl style={{ margin: 0 }}>
          {SAJU_FAQ.map((f) => (
            <div key={f.question} style={{ padding: "12px 0", borderBottom: `1px solid ${HAIR}` }}>
              <dt style={{ color: INK, fontWeight: 600 }}>{f.question}</dt>
              <dd style={{ margin: "4px 0 0" }}>{f.answer}</dd>
            </div>
          ))}
        </dl>
      </section>
      </div>
    </>
  );
}
