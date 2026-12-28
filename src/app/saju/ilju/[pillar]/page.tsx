import Link from "next/link";
import { notFound } from "next/navigation";
import { Nav } from "@/components/nav";
import { IljuCta } from "@/components/ilju-cta";
import { ALL_ILJU, iljuCard, iljuOgPath, parseIlju } from "@/lib/saju/ilju";
import { pageMeta, jsonLd, SITE_URL } from "@/lib/seo";
import { BreadcrumbJsonLd } from "@/components/json-ld";
import { HANJI, HANJI_EL, HANJI_TYPE, HanjiChapter, HanjiDivider, HanjiLead, HanjiNote, HanjiPage, hanjiChoice, tintedAnimal } from "@/components/saju-hanji";
import { sajuAccentVars } from "@/components/saju-ui";
import type { Stem } from "@/lib/saju/constants";

/**
 * 일주 카드 공개 페이지 (60갑자). 사주 결과를 로그인 없이·생년월일 없이 공유할 때 받는 사람이 여기로 온다.
 * 받은 사람이 할 일은 하나 — "내 일주도 보기".
 */
export const dynamicParams = false;
export function generateStaticParams() {
  return ALL_ILJU.map((pillar) => ({ pillar }));
}

/** 받침 없음·ㄹ받침 → '로', 그 밖 → '으로' */
function euro(w: string): string {
  const code = w.charCodeAt(w.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return '로';
  const jong = code % 28;
  return jong === 0 || jong === 8 ? '로' : '으로';
}
/** 받침 없음 → '예요', 그 밖 → '이에요' */
function ieyo(w: string): string {
  const code = w.charCodeAt(w.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return '예요';
  return code % 28 === 0 ? '예요' : '이에요';
}

export async function generateMetadata({ params }: { params: Promise<{ pillar: string }> }) {
  const { pillar } = await params;
  const p = parseIlju(pillar);
  if (!p) return {};
  const c = iljuCard(p.stem, p.branch);
  return pageMeta({
    title: `${c.pillar}일주 (${c.hanja}) 성격과 특징`,
    description: `${c.pillar} 일주의 별명은 ${c.nickname}${ieyo(c.nickname)}. ${c.vibe} ${c.seat} 생일만 넣으면 내 일주도 바로 나와요.`,
    keywords: [`${c.pillar}일주`, `${c.pillar} 일주`, `${c.hanja}`, "일주 성격", "일주론", "사주 일주"],
    path: `/saju/ilju/${c.pillar}`,
    image: { url: `https://drinkplace.kr${iljuOgPath(p.stem, p.branch)}`, width: 1200, height: 630 },
  });
}

export default async function IljuPage({ params }: { params: Promise<{ pillar: string }> }) {
  const { pillar } = await params;
  const p = parseIlju(pillar);
  if (!p) notFound();
  const c = iljuCard(p.stem, p.branch);
  const col = HANJI_EL[c.element].ink;
  const sameStem = ALL_ILJU.filter((x) => x[0] === c.stem && x !== c.pillar);

  const url = `${SITE_URL}/saju/ilju/${encodeURIComponent(c.pillar)}`;
  // 일주 설명 글 — 검색·AI 답변이 "갑자일주 성격"을 물을 때 인용할 수 있게 본문과 같은 내용만 싣는다.
  const article = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: `${c.pillar}일주 (${c.hanja}) 성격과 특징`,
    description: `${c.vibe} ${c.seat}`,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    inLanguage: "ko-KR",
    isAccessibleForFree: true,
    image: [`${SITE_URL}${iljuOgPath(p.stem, p.branch)}`],
    articleSection: "사주",
    keywords: [`${c.pillar}일주`, c.hanja, ...c.keywords].join(", "),
    author: { "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: "술자리", url: SITE_URL },
    publisher: { "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: "술자리", url: SITE_URL, logo: { "@type": "ImageObject", url: `${SITE_URL}/icon-512.png` } },
    about: { "@type": "DefinedTerm", name: `${c.pillar}일주`, alternateName: c.hanja, inDefinedTermSet: "60갑자 일주" },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(article) }} />
      <BreadcrumbJsonLd
        items={[
          { name: "술자리", url: SITE_URL },
          { name: "사주", url: `${SITE_URL}/saju` },
          { name: `${c.pillar}일주`, url },
        ]}
      />
      <Nav />
      <HanjiPage kicker={`日柱 · ${c.nickname}`} title={`${c.pillar}일주`} sub={`${c.image} · ${c.animal}띠 자리에 앉은 날에 태어난 사람이에요.`}>
        <div style={sajuAccentVars(c.stem as Stem)}>
          {/* 표지 — 일간 오행 색으로 물들인 띠 그림과 큰 한자 (한자는 그림 구실, 곁에 한글 읽기) */}
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 300px) auto", justifyContent: "center", alignItems: "end", gap: 24 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={tintedAnimal(c.stem, c.branch)} alt={`${c.nickname} 수묵 그림`} width={600} height={600} style={{ display: "block", width: "100%", maxWidth: 300, height: "auto" }} />
            <div style={{ textAlign: "center", paddingBottom: 14 }}>
              <div aria-hidden style={{ fontFamily: HANJI.serif, fontSize: 76, fontWeight: 700, lineHeight: 1.08, color: col, writingMode: "vertical-rl" }}>{c.hanja}</div>
              <div style={{ ...HANJI_TYPE.tail, marginTop: 8, color: HANJI.ink2 }}>{c.stem} · {c.branch}</div>
            </div>
          </div>

          <p style={{ ...HANJI_TYPE.title, margin: "22px 0 0" }}>{c.vibe}</p>
          <p style={{ ...HANJI_TYPE.body, margin: "12px 0 0" }}>{c.seat}</p>
          <p style={{ ...HANJI_TYPE.desc, margin: "12px 0 0", color: HANJI.ink3 }}>{c.keywords.join(" · ")}</p>

          <div style={{ marginTop: 26 }}>
            <IljuCta pillar={c.pillar} />
          </div>

          <section style={{ marginTop: HANJI.sectionPad }}>
            <HanjiDivider />
            <div role="heading" aria-level={2}><HanjiChapter mark="性情" title={`${c.pillar} 일주는 이런 사람`} /></div>
            <HanjiLead sub={`약한 곳은 ${c.weaknessShort}${ieyo(c.weaknessShort)}.`}>{c.strengthShort}</HanjiLead>
            <dl style={{ margin: "24px 0 0", display: "grid", gap: 20 }}>
              {[
                ["바탕", c.core],
                ["강점", c.strength],
                ["약점", c.weakness],
                [`내가 앉은 자리의 기운(${c.sipshin})`, c.seatDetail],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt style={{ ...HANJI_TYPE.strong, fontWeight: 700 }}>{k}</dt>
                  <dd style={{ ...HANJI_TYPE.body, margin: "4px 0 0" }}>{v}</dd>
                </div>
              ))}
            </dl>
            <HanjiNote style={{ marginTop: 18 }}>
              일주는 여덟 글자 중 두 글자예요. 같은 {c.pillar} 일주라도 태어난 달과 시간에 따라 사주 전체는 달라져요.
            </HanjiNote>
          </section>

          <nav aria-label={`${c.stem} 일간의 다른 일주`} style={{ marginTop: HANJI.sectionPad }}>
            <HanjiDivider />
            <div role="heading" aria-level={2}><HanjiChapter mark="同干" title={`${c.stem}${euro(c.stem)} 시작하는 다른 일주`} /></div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 18 }}>
              {sameStem.map((x) => (
                <Link key={x} href={`/saju/ilju/${x}`} style={{ ...hanjiChoice(false), display: "inline-flex", alignItems: "center", textDecoration: "none", fontFamily: HANJI.serif, fontSize: 16, color: HANJI.ink }}>
                  {x}
                </Link>
              ))}
            </div>
          </nav>
        </div>
      </HanjiPage>
    </>
  );
}
