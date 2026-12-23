import Link from "next/link";
import { notFound } from "next/navigation";
import { Nav } from "@/components/nav";
import { BreadcrumbJsonLd } from "@/components/json-ld";
import { pageMeta, jsonLd, SITE_URL } from "@/lib/seo";
import { INK } from "@/lib/saju-ink";
import { animalPath } from "@/lib/saju/animals";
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

const SERIF = 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif';
const SANS = 'var(--font-sans), "Apple SD Gothic Neo", sans-serif';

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
    description: `2027년 정미년(붉은 양의 해) ${tti.name}(${recent}) 운세예요. 전통 명리로 본 ${tti.name}와 정미년의 관계, 기운이 맞는 달과 부딪히는 달을 정리했어요. 생일을 넣으면 내 사주로 본 2027 카드도 무료로 나와요.`,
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

  const card = { marginTop: 22, border: `1px solid ${INK.cardLine}`, borderRadius: 14, background: INK.card, padding: "20px 18px" } as const;
  const h2 = { margin: 0, fontSize: 16, fontWeight: 600 } as const;
  const body = { margin: "10px 0 0", fontSize: 16, lineHeight: 1.75, color: INK.ink, wordBreak: "keep-all" } as const;
  const note = { margin: "12px 0 0", fontFamily: SANS, fontSize: 13, lineHeight: 1.65, color: INK.ink45, wordBreak: "keep-all" } as const;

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
      <main style={{ minHeight: "100dvh", background: INK.bg, color: INK.ink, fontFamily: SERIF, padding: "76px 16px 56px" }}>
        <div style={{ maxWidth: 520, margin: "0 auto" }}>
          <p style={{ margin: 0, textAlign: "center", fontFamily: SANS, fontSize: 13, fontWeight: 600, color: INK.ink45 }}>2027 정미년(붉은 양의 해) · 띠별 운세</p>
          <div style={{ display: "flex", justifyContent: "center", margin: "18px 0 8px" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={animalPath(tti.branch)} alt={tti.animal} width={88} height={88} />
          </div>
          <h1 style={{ margin: 0, textAlign: "center", fontSize: 26, fontWeight: 700 }}>2027 {tti.name} 운세</h1>
          <p style={{ margin: "10px 0 0", textAlign: "center", fontFamily: SANS, fontSize: 15, color: INK.ink70 }}>
            정미년과의 관계 · <span style={{ color: INK.gold, fontWeight: 700 }}>{summaryLine(t.relations)}</span>
          </p>

          <section style={card}>
            <h2 style={h2}>{tti.name}와 정미년</h2>
            {relText ? relText.map((x) => (
              <p key={x.title} style={body}><b style={{ color: INK.gold }}>{x.title}</b> · {x.body}</p>
            )) : <p style={body}>{NO_RELATION_TEXT}</p>}
          </section>

          <section style={card}>
            <h2 style={h2}>삼재</h2>
            <p style={body}>
              {samjaeOf(tti.branch, YEAR)
                ? <>2027년은 {tti.name}의 <b style={{ color: INK.gold }}>{samjaeOf(tti.branch, YEAR)}</b>이에요. 삼재(조심할 세 해) 중 마지막이라 어려움이 끝나 가는 해예요.</>
                : samjaeOf(tti.branch, YEAR + 1)
                  ? <>2027년은 삼재(조심할 세 해)가 아니고, 2028년에 <b>{samjaeOf(tti.branch, YEAR + 1)}</b>이 시작돼요.</>
                  : <>2027년 {tti.name}는 삼재(조심할 세 해)가 아니에요.</>}
            </p>
            <p style={note}><Link href={SAMJAE_PATH(YEAR)} style={{ color: INK.ink70 }}>2027 삼재 띠 전체 보기</Link></p>
          </section>

          <section style={card}>
            <h2 style={h2}>달마다 보면</h2>
            <p style={body}>
              기운이 맞는 달 · <b style={{ color: INK.gold }}>{t.goodMonths.length ? t.goodMonths.map(monthLabel).join(", ") : "없음"}</b>
            </p>
            <p style={body}>
              부딪히는 달 · <b>{t.roughMonths.length ? t.roughMonths.map(monthLabel).join(", ") : "없음"}</b>
            </p>
            <p style={note}>
              달은 절기(계절이 바뀌는 날) 기준이라 양력 그달 초 며칠은 앞 달 기운이에요. 맞는 달은 내 띠와 그달의 띠 글자가 짝을 이루는 달(육합·삼합)이고, 부딪히는 달은 정면으로 맞서는 달(충)이에요.
            </p>
          </section>

          <section style={card}>
            <h2 style={h2}>{tti.name}로 태어난 해</h2>
            <p style={body}>{t.birthYears.slice().reverse().map((y) => `${y}년`).join(" · ")}</p>
            <p style={note}>띠는 입춘(양력 2월 4일 무렵)에 바뀌어요. 1월이나 2월 초에 태어났다면 한 해 앞 띠일 수 있어요.</p>
          </section>

          <div style={{ marginTop: 26, textAlign: "center" }}>
            <Link
              href="/saju/2027?utm_source=tti"
              style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: 48, padding: "0 22px", borderRadius: 12, background: INK.gold, color: INK.onGold, fontFamily: SANS, fontSize: 16, fontWeight: 700, textDecoration: "none" }}
            >
              생일 넣고 내 2027 카드 보기
            </Link>
            <p style={note}>띠는 여덟 글자 중 한 글자라 같은 {tti.name}도 사람마다 달라요. 생일을 넣으면 내 사주로 본 키워드와 좋은 달이 나와요. 로그인 없이 무료예요.</p>
          </div>

          <nav aria-label="다른 띠 2027 운세" style={{ marginTop: 26, textAlign: "center" }}>
            <p style={{ margin: "0 0 10px", fontFamily: SANS, fontSize: 13, fontWeight: 600, color: INK.ink45 }}>다른 띠 2027 운세</p>
            <div style={{ display: "flex", gap: 6, justifyContent: "center", flexWrap: "wrap" }}>
              {TTI.filter((x) => x.slug !== tti.slug).map((x) => (
                <Link key={x.slug} href={ttiPagePath(YEAR, x.slug)} style={{ display: "inline-flex", alignItems: "center", minHeight: 40, fontFamily: SANS, fontSize: 15, color: INK.ink70, textDecoration: "none", border: `1px solid ${INK.cardLine}`, borderRadius: 8, padding: "0 14px" }}>
                  {x.name}
                </Link>
              ))}
            </div>
          </nav>
        </div>
      </main>
    </>
  );
}
