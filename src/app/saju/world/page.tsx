import Link from "next/link";
import { Nav } from "@/components/nav";
import { SajuWorld } from "@/components/saju-world";
import { HANJI, HANJI_TYPE, HanjiChapter, HanjiDivider, HanjiPage, HanjiPrice } from "@/components/saju-hanji";
import { BreadcrumbJsonLd, FaqPageJsonLd, WebApplicationJsonLd } from "@/components/json-ld";
import { pageMeta, SITE_URL } from "@/lib/seo";
import { priceOf, readingPrice } from "@/lib/saju/paywall/catalog";

/**
 * 세계 운세 — 같은 생일을 다른 나라 방식으로 + 다른 나라에서 태어났다면 (2026-12-21).
 * 입력·계산은 클라이언트 컴포넌트(SajuWorld)가 브라우저에서 한다. AI 비용 없음.
 * 한지 디자인 (2026-12-24): 바깥 틀은 HanjiPage, 아래 안내 글은 saju-guide 와 같은 모양(붓 자국 + 붉은 표식, 펼쳐 둔 문답).
 */

const TITLE = "나라마다 다른 나 · 별자리·베딕·마야력으로 본 내 생일";
const DESCRIPTION =
  "같은 생년월일을 서양 별자리, 인도 베딕 점성술, 마야 달력, 수비학, 나라별 띠로 한 번에 비교해요. 다른 나라에서 태어났다면 사주 여덟 글자가 어떻게 바뀌는지도 15개 도시로 보여 줘요. 로그인 없이 무료예요.";

export const metadata = pageMeta({
  title: TITLE,
  description: DESCRIPTION,
  path: "/saju/world",
  kicker: "세계 운세",
  keywords: ["다른 나라에서 태어났다면", "베딕 점성술", "낙샤트라", "마야 달력", "마야 탄생일", "수비학 생명수", "베트남 띠", "상승궁 계산", "별자리 계산"],
});

const FAQ = [
  {
    question: "다른 나라에서 태어나면 왜 사주가 바뀌나요?",
    answer: "사주의 일주와 시주는 태어난 곳의 해 위치로 다시 잰 시각(진태양시)으로 정해요. 같은 시계 시각이라도 경도와 표준시, 서머타임이 나라마다 달라서 해 기준 시각이 몇 시간씩 차이 나고, 그러면 시주나 일주가 바뀌어요. 절기 바로 근처에 태어났다면 월주까지 바뀌기도 해요.",
  },
  {
    question: "서양 별자리와 인도 별자리가 왜 다르게 나오나요?",
    answer: "서양 점성술은 춘분점을 기준으로 하늘을 열두 칸으로 나누고, 인도 베딕 점성술은 실제 별자리 위치를 기준으로 나눠요. 지구 자전축이 천천히 돌면서 두 기준이 지금은 24도쯤 벌어져 있어서, 많은 사람이 인도식으로는 한 칸 앞 별자리가 나와요.",
  },
  {
    question: "중국, 일본, 베트남 띠는 한국과 어떻게 다른가요?",
    answer: "한국 사주는 입춘에 해가 바뀌고, 중국과 베트남은 설날에, 일본은 양력 1월 1일에 바뀌어요. 그래서 1~2월생은 나라마다 띠가 다를 수 있어요. 동물도 조금 달라서 베트남은 토끼 대신 고양이, 소 대신 물소, 일본은 돼지 대신 멧돼지예요.",
  },
  {
    question: "마야 달력 탄생일은 어떻게 계산하나요?",
    answer: "마야의 260일 달력(촐킨)은 1부터 13까지의 숫자와 스무 가지 날 이름이 함께 돌아요. 학계에서 가장 많이 쓰는 GMT 상관값(584283)으로 양력 생일을 율리우스일로 바꿔 계산해요. 2012년 12월 21일이 4 아하우(태양)인 것과 맞춰 봤어요.",
  },
];

/** 값 표시는 상품 목록(catalog)에서 읽는다 — 파는 풀이가 바뀌면 여기도 같이 바뀐다 */
const MORE: { href: string; name: string; price: number | null }[] = [
  { href: "/saju/manse", name: "만세력", price: null },
  { href: "/saju/full", name: "AI 종합 풀이", price: readingPrice("full") },
  { href: "/saju/today", name: "오늘의 운세", price: readingPrice("today") },
  { href: "/saju/group", name: "단톡방 궁합", price: null },
  { href: "/saju/2027", name: "2027 새해 운세", price: priceOf("report2027") },
];

export default function WorldPage() {
  return (
    <>
      <WebApplicationJsonLd name="술자리 세계 운세" description={DESCRIPTION} url={`${SITE_URL}/saju/world`} />
      <FaqPageJsonLd items={FAQ} />
      <BreadcrumbJsonLd items={[
        { name: "사주", url: `${SITE_URL}/saju` },
        { name: "나라마다 다른 나", url: `${SITE_URL}/saju/world` },
      ]} />
      <Nav />
      <HanjiPage
        kicker="世界運勢 · 같은 생일, 다른 나라"
        title="나라마다 다른 나"
        sub="내가 태어난 그 순간 다른 나라에서 태어났다면 사주가 어떻게 바뀔까요? 15개 도시로 바로 계산하고, 서양·인도 별자리와 나라마다 띠도 같이 봐요."
      >
        <SajuWorld />

        <section aria-labelledby="world-faq" style={{ marginTop: HANJI.sectionPad }}>
          <HanjiDivider />
          <HanjiChapter mark="問答" title="자주 묻는 질문" id="world-faq" />
          <dl style={{ margin: "14px 0 0", borderTop: `1px solid ${HANJI.rule}` }}>
            {FAQ.map((q) => (
              <div key={q.question} style={{ padding: "14px 0", borderBottom: `1px solid ${HANJI.rule}` }}>
                <dt style={HANJI_TYPE.strong}>{q.question}</dt>
                <dd style={{ ...HANJI_TYPE.desc, margin: "4px 0 0" }}>{q.answer}</dd>
              </div>
            ))}
          </dl>
        </section>

        <nav aria-labelledby="world-more" style={{ marginTop: HANJI.sectionPad }}>
          <HanjiDivider />
          <HanjiChapter mark="他運" title="다른 사주 보기" id="world-more" />
          <ul style={{ listStyle: "none", padding: 0, margin: "14px 0 0", borderTop: `1px solid ${HANJI.rule}` }}>
            {MORE.map((l) => (
              <li key={l.href} style={{ borderBottom: `1px solid ${HANJI.rule}` }}>
                <Link href={l.href} style={{ ...HANJI_TYPE.strong, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, minHeight: 48, textDecoration: "none" }}>
                  <span style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>{l.name}<HanjiPrice price={l.price} /></span>
                  <span aria-hidden style={HANJI_TYPE.tail}>›</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </HanjiPage>
    </>
  );
}
