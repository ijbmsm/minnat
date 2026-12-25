import Link from "next/link";
import { Nav } from "@/components/nav";
import { SajuManse } from "@/components/saju-manse";
import { BreadcrumbJsonLd, FaqPageJsonLd, WebApplicationJsonLd } from "@/components/json-ld";
import { pageMeta, SITE_URL } from "@/lib/seo";
import { MANSE_FAQ } from "@/lib/saju-pages";
import { calcSajuServer } from "@/lib/saju/server";
import { STEM_DATA, BRANCH_DATA } from "@/lib/saju/constants";
import { priceOf, priceTag, readingPrice } from "@/lib/saju/paywall/catalog";
import { HANJI, HANJI_EL, HANJI_TYPE, HanjiChapter, HanjiDivider, HanjiLead, HanjiPage, HanjiPrice, HanjiTable, hanjiCell } from "@/components/saju-hanji";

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

/** 글 속 링크 — 먹색 글자에 밑줄. 누르는 자리 높이 44 */
const textLink: React.CSSProperties = { ...HANJI_TYPE.desc, display: "inline-flex", alignItems: "center", minHeight: 44, color: HANJI.ink, textDecoration: "underline", textUnderlineOffset: 4, textDecorationColor: HANJI.ink3 };

/** 다른 화면으로 — 값(무료 / 1,000원)은 상품표(paywall/catalog)에서 읽는다. price 가 없으면 값 표시를 하지 않는다 */
const MORE: { href: string; name: string; desc: string; price?: number | null }[] = [
  { href: "/saju/full", name: "AI 종합 풀이", desc: "여덟 글자를 성격·연애·직업·올해 흐름으로 풀어 줘요.", price: readingPrice("full") },
  { href: "/saju/today", name: "오늘의 운세", desc: "오늘 일진이 내 사주와 만나 하루가 어떻게 흐를지 알려 줘요.", price: readingPrice("today") },
  { href: "/saju/compat", name: "궁합", desc: "두 사람의 여덟 글자를 맞대어 봐요.", ...priceTag("compat", { short: true }) },
  { href: "/saju/2027", name: "2027 신년운세", desc: "새해 열두 달의 흐름을 미리 봐요.", price: null },
  { href: "/saju/2027/report", name: "2027 새해 운세", desc: "달마다 일·돈·연애 점수와 그 달에 할 일이 나와요.", price: priceOf("report2027") },
  { href: "/saju/world", name: "다른 나라에서 태어났다면", desc: "같은 순간 다른 도시에서 태어났을 때의 여덟 글자예요.", price: null },
  { href: "/developers", name: "만세력 API·MCP", desc: "이 계산을 내 서비스에서 불러 쓸 수 있어요." },
];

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
      <HanjiPage kicker="萬歲曆 · 로그인 없이 무료" title="만세력" wide
        sub="태어난 해·달·날·시를 두 글자씩, 모두 여덟 글자(사주팔자)로 바꿔 주는 계산표예요. 글자마다 나와의 관계, 속에 숨은 기운, 10년마다 바뀌는 흐름까지 한 화면에 나와요.">
        <SajuManse />

        {/* 오늘의 간지 — 날마다 바뀌는 글. 검색엔진이 읽고, 오늘 일진 카드로 이어진다 */}
        <section aria-labelledby="manse-today" style={{ marginTop: 56 }}>
          <HanjiDivider />
          <HanjiChapter mark="今日" title="오늘의 간지" id="manse-today" />
          <HanjiLead sub={`${t.year}년 ${t.month}월 ${t.day}일, 한국 시간 기준이에요. 해·달·날마다 글자 짝이 하나씩 붙어요.`}>
            오늘은 {ilju}일
          </HanjiLead>
          <HanjiTable style={{ marginTop: 24, display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", maxWidth: 560 }}>
            {today.map(({ label, p }, i) => (
              <div key={label} style={{ ...hanjiCell({ first: i === 0, self: label === "오늘" }), padding: "12px 4px 14px" }}>
                <div style={HANJI_TYPE.tail}>{label}</div>
                <div style={{ fontFamily: HANJI.serif, fontSize: 34, fontWeight: 700, lineHeight: 1.2, margin: "6px 0 4px" }}>
                  <span style={{ color: HANJI_EL[STEM_DATA[p.stem].element].ink }}>{STEM_DATA[p.stem].hanja}</span>
                  <span style={{ color: HANJI_EL[BRANCH_DATA[p.branch].element].ink }}>{BRANCH_DATA[p.branch].hanja}</span>
                </div>
                <div style={{ ...HANJI_TYPE.tail, color: HANJI.ink2 }}>
                  {p.stem}{p.branch} <span style={{ color: HANJI.ink3 }}>{HANJI_EL[STEM_DATA[p.stem].element].plain}·{HANJI_EL[BRANCH_DATA[p.branch].element].plain}</span>
                </div>
              </div>
            ))}
          </HanjiTable>
          <p style={{ ...HANJI_TYPE.desc, margin: "16px 0 0" }}>
            오늘 날의 글자 짝(일진)은 {ilju}일이에요.
          </p>
          <ul style={{ listStyle: "none", margin: "6px 0 0", padding: 0 }}>
            <li><Link href={`/saju/ilju/${encodeURIComponent(ilju)}`} style={textLink}>{ilju}일주는 어떤 성격일까</Link></li>
            <li><Link href="/saju/today" style={textLink}>오늘 일진이 내 사주와 만나면</Link></li>
          </ul>
        </section>

        <section aria-labelledby="manse-faq" style={{ marginTop: 44 }}>
          <HanjiDivider />
          <HanjiChapter mark="問答" title="만세력 자주 묻는 질문" id="manse-faq" />
          <div style={{ marginTop: 14, borderTop: `1px solid ${HANJI.rule}` }}>
            {MANSE_FAQ.map((q) => (
              <details key={q.question} className="group" style={{ borderBottom: `1px solid ${HANJI.rule}` }}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden"
                  style={{ ...HANJI_TYPE.strong, padding: "14px 4px", minHeight: 52, boxSizing: "border-box" }}>
                  {q.question}
                  <span aria-hidden className="shrink-0 transition-transform group-open:rotate-45" style={{ ...HANJI_TYPE.head, color: HANJI.ink3, lineHeight: 1 }}>+</span>
                </summary>
                <p style={{ ...HANJI_TYPE.desc, lineHeight: 1.75, margin: 0, padding: "0 4px 16px", maxWidth: 680 }}>{q.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <nav aria-labelledby="manse-more" style={{ marginTop: 44 }}>
          <HanjiDivider />
          <HanjiChapter mark="他" title="다른 사주 보기" id="manse-more" />
          <ul style={{ listStyle: "none", margin: "14px 0 0", padding: 0 }} className="grid gap-x-10 min-[761px]:grid-cols-2">
            {MORE.map((x) => (
              <li key={x.href}>
                <Link href={x.href} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 12, alignItems: "center", minHeight: 64, padding: "10px 4px", boxSizing: "border-box", borderBottom: `1px solid ${HANJI.rule}`, textDecoration: "none", color: HANJI.ink }}>
                  <span>
                    <span style={{ ...HANJI_TYPE.strong, display: "block", fontWeight: 700 }}>{x.name}</span>
                    <span style={{ ...HANJI_TYPE.sub, display: "block" }}>{x.desc}</span>
                  </span>
                  {x.price !== undefined && <HanjiPrice price={x.price} label={(x as { label?: string }).label} />}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </HanjiPage>
    </>
  );
}
