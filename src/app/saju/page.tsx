import Link from "next/link";
import { Nav } from "@/components/nav";
import { SajuCards } from "@/components/saju-cards";
import { WebApplicationJsonLd, FaqPageJsonLd } from "@/components/json-ld";
import { pageMeta } from "@/lib/seo";
import { SAJU_FAQ } from "@/lib/saju-pages";
import { hreflang } from "@/lib/saju/intl/locale";

// 검색 결과 설명으로 그대로 쓰일 문장. 짧고 기호가 섞이면 구글이 버리고 카드 글자(命. 종합…)를 대신 붙인다 (2026-12-18 확인)
const DESCRIPTION =
  "생년월일시만 넣으면 사주팔자 여덟 글자와 오행·대운을 계산하고, 성격·연애운·직업운·올해 운세를 AI가 풀어 줘요. 무료 만세력, 오늘의 운세, 궁합, 2027 신년운세까지 로그인 없이 바로 볼 수 있어요.";

/** 풀이 카드 밖의 무료 도구 — 검색엔진이 따라갈 내부 링크이자 사이트링크 후보 */
const FREE_TOOLS: { href: string; name: string; desc: string }[] = [
  { href: "/saju/manse", name: "무료 만세력", desc: "여덟 글자·십신·대운을 표로" },
  { href: "/saju/2027", name: "2027 신년운세", desc: "생일만 넣으면 카드 3장" },
  { href: "/saju/group", name: "단톡방 궁합", desc: "3~8명 궁합을 한 번에" },
  { href: "/saju/dogam", name: "오늘의 운 도감", desc: "하루 한 장 일진 카드" },
  { href: "/saju/world", name: "나라마다 다른 나", desc: "별자리·베딕·마야력, 다른 나라에서 태어났다면" },
];

export const metadata = pageMeta({
  title: "무료 사주팔자 풀이 · 만세력 · 오늘의 운세",
  description: DESCRIPTION,
  keywords: ["무료 사주", "사주팔자", "사주 풀이", "만세력", "오늘의 운세", "AI 사주", "연애운 사주", "직업운", "궁합", "2027 신년운세"],
  path: "/saju",
  kicker: "사주",
  languages: hreflang("", "/saju"),
});

const INK = "rgb(var(--sj-ink-rgb) / 0.94)";
const INK70 = "rgb(var(--sj-ink-rgb) / 0.70)";
const HAIR = "rgb(var(--sj-ink-rgb) / 0.085)";

export default function SajuLandingPage() {
  return (
    <>
      <WebApplicationJsonLd
        name="술자리 사주"
        description={DESCRIPTION}
        url="https://drinkplace.kr/saju"
      />
      <FaqPageJsonLd items={SAJU_FAQ} />
      <Nav />
      <SajuCards>
        <section aria-labelledby="saju-free-tools" style={{ fontFamily: "var(--font-sans), sans-serif", marginBottom: 40 }}>
          <h2 id="saju-free-tools" style={{ color: INK70, fontSize: 15, fontWeight: 600, margin: "0 0 10px", padding: "0 4px" }}>
            로그인 없이 바로
          </h2>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 8 }}>
            {FREE_TOOLS.map((t) => (
              <li key={t.href}>
                <Link href={t.href} style={{ display: "block", border: `1px solid ${HAIR}`, borderRadius: 12, padding: "12px 14px", textDecoration: "none", minHeight: 48 }}>
                  <span style={{ display: "block", color: INK, fontSize: 15, fontWeight: 600 }}>{t.name}</span>
                  <span style={{ display: "block", color: INK70, fontSize: 13, marginTop: 2 }}>{t.desc}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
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
