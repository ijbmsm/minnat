import Link from "next/link";
import { Nav } from "@/components/nav";
import { SajuWorld } from "@/components/saju-world";
import { BreadcrumbJsonLd, FaqPageJsonLd, WebApplicationJsonLd } from "@/components/json-ld";
import { pageMeta, SITE_URL } from "@/lib/seo";
import { INK } from "@/lib/saju-ink";

/**
 * 세계 운세 — 같은 생일을 다른 나라 방식으로 + 다른 나라에서 태어났다면 (2026-12-21).
 * 입력·계산은 클라이언트 컴포넌트(SajuWorld)가 브라우저에서 한다. AI 비용 없음.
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

const SANS = 'var(--font-sans), "Apple SD Gothic Neo", sans-serif';
const SERIF = 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif';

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
      <main style={{ minHeight: "100dvh", background: INK.bg, color: INK.ink, fontFamily: SERIF, paddingTop: 64, paddingBottom: 56 }}>
        <div style={{ maxWidth: 1040, margin: "0 auto", padding: "0 16px" }}>
          <h1 style={{ fontFamily: SERIF, fontSize: 30, fontWeight: 600, margin: "8px 0 8px", lineHeight: 1.25 }}>나라마다 다른 나</h1>
          <p style={{ fontFamily: SANS, fontSize: 15, lineHeight: 1.7, color: INK.ink70, margin: "0 0 20px", wordBreak: "keep-all", maxWidth: 640 }}>
            내가 태어난 그 순간 다른 나라에서 태어났다면, 사주가 어떻게 바뀔까요? 15개 도시로 바로 계산하고, 서양·인도 별자리와 나라마다 띠도 같이 봐요.
          </p>

          <SajuWorld />

          <section aria-labelledby="world-faq" style={{ marginTop: 40, fontFamily: SANS, maxWidth: 760 }}>
            <h2 id="world-faq" style={{ fontSize: 16, fontWeight: 700, margin: "0 0 4px" }}>자주 묻는 질문</h2>
            <div style={{ borderTop: `1px solid ${INK.hair}` }}>
              {FAQ.map((q) => (
                <details key={q.question} className="group" style={{ borderBottom: `1px solid ${INK.hair}` }}>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden"
                    style={{ color: INK.ink, fontSize: 15, fontWeight: 500, padding: "14px 2px", minHeight: 48, boxSizing: "border-box" }}>
                    {q.question}
                    <span aria-hidden className="shrink-0 transition-transform group-open:rotate-45" style={{ color: INK.ink70, fontSize: 18, lineHeight: 1 }}>+</span>
                  </summary>
                  <p style={{ color: INK.ink70, fontSize: 14, lineHeight: 1.75, margin: 0, padding: "0 2px 16px" }}>{q.answer}</p>
                </details>
              ))}
            </div>
          </section>

          <nav aria-label="다른 사주 보기" style={{ marginTop: 32, fontFamily: SANS, fontSize: 14, lineHeight: 2, color: INK.ink70 }}>
            <Link href="/saju/manse" style={{ color: INK.gold }}>무료 만세력</Link> ·{" "}
            <Link href="/saju/full" style={{ color: INK.gold }}>AI 종합 풀이</Link> ·{" "}
            <Link href="/saju/today" style={{ color: INK.gold }}>오늘의 운세</Link> ·{" "}
            <Link href="/saju/group" style={{ color: INK.gold }}>단톡방 궁합</Link> ·{" "}
            <Link href="/saju/2027" style={{ color: INK.gold }}>2027 신년운세</Link>
          </nav>
        </div>
      </main>
    </>
  );
}
