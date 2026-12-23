import Link from "next/link";
import { Nav } from "@/components/nav";
import { SajuManse } from "@/components/saju-manse";
import { BreadcrumbJsonLd, FaqPageJsonLd, WebApplicationJsonLd } from "@/components/json-ld";
import { pageMeta, SITE_URL } from "@/lib/seo";
import { MANSE_FAQ } from "@/lib/saju-pages";
import { calcSajuServer } from "@/lib/saju/server";
import { STEM_DATA, BRANCH_DATA } from "@/lib/saju/constants";
import { INK } from "@/lib/saju-ink";

/**
 * 무료 만세력 — "만세력", "만세력 무료", "사주 만세력" 검색의 착지 페이지.
 * 입력·계산은 클라이언트 컴포넌트(SajuManse)가 브라우저에서 한다. AI 비용 없음.
 * 서버는 검색엔진이 읽을 글(설명·오늘의 간지·FAQ)만 그린다. 오늘의 간지 때문에 한 시간마다 새로 만든다.
 */
export const revalidate = 3600;

const TITLE = "무료 만세력 조회 · 사주팔자 여덟 글자·오행·대운";
const DESCRIPTION =
  "생년월일시를 넣으면 사주팔자 여덟 글자와 십신·지장간·오행 개수, 신강·신약, 용신, 10년 대운과 세운까지 바로 나와요. 절기 시각과 경도로 보정한 출생 시각으로 계산하고, 음력·윤달도 넣을 수 있어요. 로그인 없이 무료예요.";

export const metadata = pageMeta({
  title: TITLE,
  description: DESCRIPTION,
  path: "/saju/manse",
  kicker: "만세력",
  keywords: ["만세력", "만세력 무료", "무료 만세력", "만세력 조회", "사주 만세력", "만세력 사주팔자", "사주팔자 계산", "대운 보는 법", "오늘 일진"],
});

const SANS = 'var(--font-sans), "Apple SD Gothic Neo", sans-serif';
const SERIF = 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif';

function todayKST(): { year: number; month: number; day: number } {
  const d = new Date(Date.now() + 9 * 3600_000);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

export default function MansePage() {
  const t = todayKST();
  const fp = calcSajuServer(t.year, t.month, t.day, 12, "male", 127.0, 0, "midnight");
  const today = [
    { label: "올해", p: fp.year },
    { label: "이번 달", p: fp.month },
    { label: "오늘", p: fp.day },
  ];
  const ilju = `${fp.day.stem}${fp.day.branch}`;

  return (
    <>
      <WebApplicationJsonLd name="술자리 무료 만세력" description={DESCRIPTION} url={`${SITE_URL}/saju/manse`} />
      <FaqPageJsonLd items={MANSE_FAQ} />
      <BreadcrumbJsonLd items={[
        { name: "사주", url: `${SITE_URL}/saju` },
        { name: "만세력", url: `${SITE_URL}/saju/manse` },
      ]} />
      <Nav />
      <main style={{ minHeight: "100dvh", background: INK.bg, color: INK.ink, fontFamily: SERIF, paddingTop: 64, paddingBottom: 56 }}>
        <div style={{ maxWidth: 560, margin: "0 auto", padding: "0 16px" }}>
          <h1 style={{ fontFamily: SERIF, fontSize: 30, fontWeight: 600, margin: "8px 0 8px", lineHeight: 1.25 }}>무료 만세력</h1>
          <p style={{ fontFamily: SANS, fontSize: 15, lineHeight: 1.7, color: INK.ink70, margin: "0 0 20px", wordBreak: "keep-all" }}>
            태어난 해·달·날·시를 두 글자씩, 모두 여덟 글자(사주팔자)로 바꿔 주는 계산표예요. 글자마다 나와의 관계, 속에 숨은 기운, 10년마다 바뀌는 흐름까지 한 화면에 나와요. 로그인 없이 무료예요.
          </p>

          <SajuManse />

          {/* 오늘의 간지 — 날마다 바뀌는 글. 검색엔진이 읽고, 오늘 일진 카드로 이어진다 */}
          <section aria-labelledby="manse-today" style={{ marginTop: 36 }}>
            <h2 id="manse-today" style={{ fontFamily: SANS, fontSize: 16, fontWeight: 700, margin: "0 0 10px" }}>
              오늘의 간지 <span style={{ fontWeight: 400, color: INK.ink45, fontSize: 13 }}>{t.year}년 {t.month}월 {t.day}일 (한국 시간)</span>
            </h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
              {today.map(({ label, p }) => (
                <div key={label} style={{ border: `1px solid ${INK.cardLine}`, borderRadius: 12, background: INK.card, padding: "12px 8px", textAlign: "center" }}>
                  <div style={{ fontFamily: SANS, fontSize: 12.5, color: INK.ink45 }}>{label}</div>
                  <div style={{ fontFamily: SERIF, fontSize: 24, fontWeight: 600, margin: "4px 0 2px" }}>
                    {STEM_DATA[p.stem].hanja}{BRANCH_DATA[p.branch].hanja}
                  </div>
                  <div style={{ fontFamily: SANS, fontSize: 13, color: INK.ink70 }}>{p.stem}{p.branch} · {STEM_DATA[p.stem].element}{BRANCH_DATA[p.branch].element}</div>
                </div>
              ))}
            </div>
            <p style={{ fontFamily: SANS, fontSize: 14, color: INK.ink70, lineHeight: 1.7, margin: "10px 0 0", wordBreak: "keep-all" }}>
              오늘 날의 글자 짝(일진)은 {ilju}일이에요. <Link href={`/saju/ilju/${encodeURIComponent(ilju)}`} style={{ color: INK.gold }}>{ilju}일주는 어떤 성격일까</Link> ·{" "}
              <Link href="/saju/today" style={{ color: INK.gold }}>오늘 일진이 내 사주와 만나면</Link>
            </p>
          </section>

          <section aria-labelledby="manse-faq" style={{ marginTop: 36, fontFamily: SANS }}>
            <h2 id="manse-faq" style={{ fontSize: 16, fontWeight: 700, margin: "0 0 4px" }}>만세력 자주 묻는 질문</h2>
            <div style={{ borderTop: `1px solid ${INK.hair}` }}>
              {MANSE_FAQ.map((q) => (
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
            <Link href="/saju/full" style={{ color: INK.gold }}>AI 종합 풀이</Link> ·{" "}
            <Link href="/saju/today" style={{ color: INK.gold }}>오늘의 운세</Link> ·{" "}
            <Link href="/saju/compat" style={{ color: INK.gold }}>궁합</Link> ·{" "}
            <Link href="/saju/2027" style={{ color: INK.gold }}>2027 신년운세</Link> ·{" "}
            <Link href="/saju/world" style={{ color: INK.gold }}>다른 나라에서 태어났다면</Link> ·{" "}
            <Link href="/developers" style={{ color: INK.gold }}>만세력 API·MCP</Link>
          </nav>
        </div>
      </main>
    </>
  );
}
