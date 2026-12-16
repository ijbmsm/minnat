import { Nav } from "@/components/nav";
import { SajuCards } from "@/components/saju-cards";
import { WebApplicationJsonLd, FaqPageJsonLd } from "@/components/json-ld";
import { pageMeta } from "@/lib/seo";
import { SAJU_FAQ } from "@/lib/saju-pages";

export const metadata = pageMeta({
  title: "무료 사주팔자 AI 풀이",
  description: "생년월일시 입력 → 전통 명리학 기반 AI 사주 분석. 종합·연애운·직업운·오늘운세 무료 제공.",
  keywords: ["무료 사주", "사주팔자", "AI 사주", "오늘 운세", "연애운 사주", "직업운", "사주 풀이"],
  path: "/saju",
  kicker: "사주",
});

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
      <SajuCards>
        {/* 자주 묻는 질문 — 검색엔진·AI 답변이 읽는 글. 화면에선 접어 두고 궁금한 것만 펼친다.
            풀이 종류 설명은 위 카드가 이미 링크로 갖고 있어 다시 적지 않는다 */}
        <section aria-labelledby="saju-faq" style={{ fontFamily: "var(--font-sans), sans-serif" }}>
          <h2 id="saju-faq" style={{ color: INK70, fontSize: 15, fontWeight: 600, margin: "0 0 4px", padding: "0 4px" }}>
            자주 묻는 질문
          </h2>
          <div style={{ borderTop: `1px solid ${HAIR}` }}>
            {SAJU_FAQ.map((f) => (
              <details key={f.question} className="group" style={{ borderBottom: `1px solid ${HAIR}` }}>
                <summary
                  className="flex cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden"
                  style={{ color: INK, fontSize: 15, fontWeight: 500, padding: "14px 4px", minHeight: 48, boxSizing: "border-box" }}
                >
                  {f.question}
                  <span aria-hidden className="shrink-0 transition-transform group-open:rotate-45" style={{ color: INK70, fontSize: 18, lineHeight: 1 }}>
                    +
                  </span>
                </summary>
                <p style={{ color: INK70, fontSize: 14, lineHeight: 1.75, margin: 0, padding: "0 4px 16px", maxWidth: 680 }}>{f.answer}</p>
              </details>
            ))}
          </div>
        </section>
      </SajuCards>
    </>
  );
}
