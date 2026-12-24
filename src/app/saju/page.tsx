import { Nav } from "@/components/nav";
import { SajuCards } from "@/components/saju-cards";
import { HANJI, HANJI_TYPE, HanjiChapter } from "@/components/saju-hanji";
import { WebApplicationJsonLd, FaqPageJsonLd } from "@/components/json-ld";
import { pageMeta } from "@/lib/seo";
import { SAJU_FAQ } from "@/lib/saju-pages";
import { hreflang } from "@/lib/saju/intl/locale";

// 검색 결과 설명으로 그대로 쓰일 문장. 짧고 기호가 섞이면 구글이 버리고 카드 글자(命. 종합…)를 대신 붙인다 (2026-12-18 확인)
const DESCRIPTION =
  "생년월일시만 넣으면 사주팔자 여덟 글자와 오행, 10년마다 바뀌는 흐름(대운)을 계산하고, 성격·연애운·직업운·올해 운세를 AI가 풀어 줘요. 무료 만세력, 오늘의 운세, 궁합, 2027 신년운세까지 로그인 없이 바로 볼 수 있어요.";


export const metadata = pageMeta({
  title: "근거까지 밝히는 사주팔자 풀이 · 무료 만세력 · 오늘의 운세",
  description: DESCRIPTION,
  keywords: ["무료 사주", "사주팔자", "사주 풀이", "만세력", "오늘의 운세", "AI 사주", "연애운 사주", "직업운", "궁합", "2027 신년운세"],
  path: "/saju",
  kicker: "사주",
  languages: hreflang("", "/saju"),
});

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
        {/* 자주 묻는 질문 — 검색엔진·AI 답변이 읽는 글. 화면에선 접어 두고 궁금한 것만 펼친다.
            풀이 종류 설명은 위 카드가 이미 링크로 갖고 있어 다시 적지 않는다 */}
        <section aria-labelledby="saju-faq">
          <HanjiChapter mark="問答" title="자주 묻는 질문" id="saju-faq" />
          <div style={{ marginTop: 14, borderTop: `1px solid ${HANJI.rule}` }}>
            {SAJU_FAQ.map((f) => (
              <details key={f.question} className="group" style={{ borderBottom: `1px solid ${HANJI.rule}` }}>
                <summary
                  className="flex cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden"
                  style={{ ...HANJI_TYPE.strong, padding: "14px 4px", minHeight: 52, boxSizing: "border-box" }}
                >
                  {f.question}
                  <span aria-hidden className="shrink-0 transition-transform group-open:rotate-45" style={{ ...HANJI_TYPE.head, color: HANJI.ink3, lineHeight: 1 }}>
                    +
                  </span>
                </summary>
                <p style={{ ...HANJI_TYPE.desc, lineHeight: 1.75, margin: 0, padding: "0 4px 16px", maxWidth: 680 }}>{f.answer}</p>
              </details>
            ))}
          </div>
        </section>
      </SajuCards>
    </>
  );
}
