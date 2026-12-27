import Link from "next/link";
import { notFound } from "next/navigation";
import { Nav } from "@/components/nav";
import { BreadcrumbJsonLd } from "@/components/json-ld";
import { pageMeta, jsonLd, SITE_URL } from "@/lib/seo";
import {
  HANJI, HANJI_FRAME, HANJI_TYPE, SUMUK, HanjiChapter, HanjiDivider, HanjiLead, HanjiNote, HanjiPage, HanjiPrice, HanjiRows, hanjiButton,
} from "@/components/saju-hanji";
import { TtiLinks } from "../../tti-links";
import { NO_RELATION_TEXT, RELATION_TEXT, SAMJAE_PATH, TTI, samjaeOf, ttiBySlug, ttiPagePath, ttiYear, type MonthMark } from "@/lib/saju/zodiac-year";

/**
 * 2027 띠별 운세 (12쪽). 띠와 정미년의 전통 관계·달별 관계만 계산해 적는다 (LLM 없음).
 * 받은 사람이 할 일은 하나 — 생일 넣고 내 2027 카드 보기(/saju/2027).
 */
const YEAR = 2027;
export const dynamicParams = false;
export function generateStaticParams() {
  return TTI.map((t) => ({ animal: t.slug }));
}

/** 편 하나 — 위에 붓 자국 */
function Part({ children }: { children: React.ReactNode }) {
  return <section style={{ marginTop: HANJI.sectionPad, minWidth: 0 }}><HanjiDivider />{children}</section>;
}

function monthLabel(m: MonthMark): string {
  return m.year === YEAR ? `${m.month}월` : `${m.year}년 ${m.month}월`;
}

function summaryLine(rels: string[]): string {
  return rels.length ? rels.map((r) => RELATION_TEXT[r as keyof typeof RELATION_TEXT].title).join("·") : "특별한 관계 없음";
}

export async function generateMetadata({ params }: { params: Promise<{ animal: string }> }) {
  const { animal } = await params;
  const tti = ttiBySlug(animal);
  if (!tti) return {};
  const t = ttiYear(tti, YEAR);
  const recent = t.birthYears.slice(-4).map((y) => `${String(y).slice(2)}년생`).join("·");
  return pageMeta({
    title: `2027 ${tti.name} 운세 — 정미년과 ${summaryLine(t.relations)}, 좋은 달`,
    description: `2027년 정미년(붉은 양의 해) ${tti.name}(${recent}) 운세예요. 전통 명리로 본 ${tti.name}와 정미년의 관계, 잘 풀리는 달과 조심할 달을 정리했어요. 생일을 넣으면 내 사주로 본 2027 카드도 무료로 나와요.`,
    path: ttiPagePath(YEAR, tti.slug),
    kicker: "사주",
    keywords: [`2027 ${tti.name} 운세`, `2027년 ${tti.name}`, `정미년 ${tti.name}`, `${tti.name} 2027`, `${tti.name} 신년운세`, "2027 띠별 운세", ...t.birthYears.slice(-4).map((y) => `${y}년생 2027 운세`)],
  });
}

export default async function TtiYearPage({ params }: { params: Promise<{ animal: string }> }) {
  const { animal } = await params;
  const tti = ttiBySlug(animal);
  if (!tti) notFound();
  const t = ttiYear(tti, YEAR);
  const url = `${SITE_URL}${ttiPagePath(YEAR, tti.slug)}`;
  const relText = t.relations.length ? t.relations.map((r) => RELATION_TEXT[r]) : null;

  const article = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: `2027 ${tti.name} 운세`,
    description: relText ? relText.map((x) => x.body).join(" ") : NO_RELATION_TEXT,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    inLanguage: "ko-KR",
    isAccessibleForFree: true,
    articleSection: "사주",
    author: { "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: "술자리", url: SITE_URL },
    publisher: { "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: "술자리", url: SITE_URL, logo: { "@type": "ImageObject", url: `${SITE_URL}/icon-512.png` } },
  };

  const samjae = samjaeOf(tti.branch, YEAR);
  const samjaeNext = samjaeOf(tti.branch, YEAR + 1);
  const body = { ...HANJI_TYPE.body, margin: "14px 0 0" } as const;
  const good = t.goodMonths.length ? t.goodMonths.map(monthLabel).join(", ") : "없음";
  const rough = t.roughMonths.length ? t.roughMonths.map(monthLabel).join(", ") : "없음";

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(article) }} />
      <BreadcrumbJsonLd
        items={[
          { name: "술자리", url: SITE_URL },
          { name: "사주", url: `${SITE_URL}/saju` },
          { name: "2027 운세", url: `${SITE_URL}/saju/2027` },
          { name: `2027 ${tti.name} 운세`, url },
        ]}
      />
      <Nav />
      <HanjiPage title={`2027 ${tti.name} 운세`} kicker="丁未年 · 띠별 운세" sub={`2027 정미년(붉은 양의 해)에 ${tti.name}가 어떤 해를 보내는지 띠 하나로 본 풀이예요.`}>
        {/* 띠와 그해의 관계 */}
        <section>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <HanjiChapter mark="丁未" title={`${tti.name}와 정미년`} />
            <HanjiPrice price={null} />
          </div>
          <HanjiLead>정미년과의 관계, {summaryLine(t.relations)}</HanjiLead>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${SUMUK}/ink-${tti.slug}.webp`} alt={tti.animal} width={900} height={900} style={{ display: "block", width: "min(64%, 260px)", height: "auto", margin: "18px auto 0" }} />
          {relText ? (
            <div style={{ marginTop: 18 }}>
              <HanjiRows nameWidth={64} items={relText.map((x) => ({ key: x.title, name: x.title, desc: x.body }))} />
            </div>
          ) : <p style={body}>{NO_RELATION_TEXT}</p>}
        </section>

        <Part>
          <HanjiChapter mark="三災" title="삼재" />
          <HanjiLead>{samjae ? `2027년은 ${samjae}` : samjaeNext ? `2028년부터 ${samjaeNext}` : "2027년은 삼재 아님"}</HanjiLead>
          <p style={body}>
            {samjae
              ? <>2027년은 {tti.name}의 {samjae}이에요. 삼재(조심할 세 해) 중 마지막이라 어려움이 끝나 가는 해예요.</>
              : samjaeNext
                ? <>2027년은 삼재(조심할 세 해)가 아니고, 2028년에 {samjaeNext}이 시작돼요.</>
                : <>2027년 {tti.name}는 삼재(조심할 세 해)가 아니에요.</>}
          </p>
          <HanjiNote style={{ marginTop: 12 }}>
            <Link href={SAMJAE_PATH(YEAR)} style={{ color: HANJI.ink, fontWeight: 600, textUnderlineOffset: 3 }}>2027 삼재 띠 전체 보기</Link>
          </HanjiNote>
        </Part>

        <Part>
          <HanjiChapter mark="月運" title="달마다 보면" />
          <HanjiLead>{t.goodMonths.length ? `잘 풀리는 달, ${good}` : "따로 잘 풀리는 달 없음"}</HanjiLead>
          <div style={{ marginTop: 14 }}>
            <HanjiRows nameWidth={112} items={[
              { name: "잘 풀리는 달", desc: <span style={{ color: HANJI.ink, fontWeight: 700 }}>{good}</span> },
              { name: "조심할 달", desc: rough },
            ]} />
          </div>
          <HanjiNote style={{ marginTop: 12 }}>
            달은 절기(계절이 바뀌는 날) 기준이라 양력 그달 초 며칠은 앞 달 기운이에요. 잘 풀리는 달은 내 띠와 그달의 띠 글자가 짝을 이루어 흐름이 비교적 수월한 달(육합·삼합)이고, 조심할 달은 정면으로 부딪히는 달(충)이에요.
          </HanjiNote>
        </Part>

        <Part>
          <HanjiChapter mark="生年" title={`${tti.name}로 태어난 해`} />
          <p style={body}>{t.birthYears.slice().reverse().map((y) => `${y}년`).join(" · ")}</p>
          <HanjiNote style={{ marginTop: 12 }}>띠는 입춘(양력 2월 4일 무렵)에 바뀌어요. 1월이나 2월 초에 태어났다면 한 해 앞 띠일 수 있어요.</HanjiNote>
        </Part>

        {/* 이 화면에서 하나뿐인 테두리 칸 — 생일 넣고 내 카드 보기 */}
        <div style={{ ...HANJI_FRAME, marginTop: HANJI.sectionPad }}>
          <p style={{ ...HANJI_TYPE.head, margin: 0, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>내 사주로 본 2027 운세 카드<HanjiPrice price={null} /></p>
          <p style={{ ...HANJI_TYPE.desc, margin: "8px 0 0" }}>
            띠는 여덟 글자 중 한 글자라 같은 {tti.name}도 사람마다 달라요. 생일을 넣으면 내 사주로 본 키워드와 좋은 달이 나와요. 로그인 없이 볼 수 있어요.
          </p>
          <Link href="/saju/2027?utm_source=tti" style={{ ...hanjiButton(true), display: "inline-flex", alignItems: "center", justifyContent: "center", marginTop: 18, textDecoration: "none" }}>
            생일 넣고 내 카드 보기
          </Link>
        </div>

        <nav aria-label="다른 띠 2027 운세" style={{ marginTop: HANJI.sectionPad }}>
          <HanjiDivider />
          <HanjiChapter mark="十二支" title="다른 띠 2027 운세" />
          <TtiLinks year={YEAR} current={tti.slug} />
        </nav>
      </HanjiPage>
    </>
  );
}
