import Link from "next/link";
import { notFound } from "next/navigation";
import { Nav } from "@/components/nav";
import { IljuCta } from "@/components/ilju-cta";
import { InkReveal, RevealRing, RiseIn } from "@/components/saju-reveal";
import { ALL_ILJU, iljuCard, iljuOgPath, parseIlju } from "@/lib/saju/ilju";
import { pageMeta, jsonLd, SITE_URL } from "@/lib/seo";
import { BreadcrumbJsonLd } from "@/components/json-ld";
import { INK, mix } from "@/lib/saju-ink";
import { SAJU_CARD_FRAME, sajuAccentVars } from "@/components/saju-ui";
import type { Stem } from "@/lib/saju/constants";
import { CELEB_SOURCE, celebCount, celebsOfIlju } from "@/lib/saju/ilju-celebs";

/**
 * 일주 카드 공개 페이지 (60갑자). 사주 결과를 로그인 없이·생년월일 없이 공유할 때 받는 사람이 여기로 온다.
 * 받은 사람이 할 일은 하나 — "내 일주도 보기".
 */
export const dynamicParams = false;
export function generateStaticParams() {
  return ALL_ILJU.map((pillar) => ({ pillar }));
}

const OH: Record<string, string> = { 목: "var(--sj-el-wood)", 화: "var(--sj-el-fire)", 토: "var(--sj-el-earth)", 금: "var(--sj-el-metal)", 수: "var(--sj-el-water)" };
const SERIF = 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif';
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
const SANS = 'var(--font-sans), "Apple SD Gothic Neo", sans-serif';

export async function generateMetadata({ params }: { params: Promise<{ pillar: string }> }) {
  const { pillar } = await params;
  const p = parseIlju(pillar);
  if (!p) return {};
  const c = iljuCard(p.stem, p.branch);
  const famous = celebsOfIlju(c.pillar, 3).map((x) => x.name);
  const famousLine = famous.length ? ` ${famous.join("·")}도 ${c.pillar}일주예요.` : "";
  return pageMeta({
    title: `${c.pillar}일주 (${c.hanja}) 성격과 특징`,
    description: `${c.pillar} 일주의 별명은 ${c.nickname}${ieyo(c.nickname)}. ${c.vibe} ${c.seat}${famousLine} 생일만 넣으면 내 일주도 바로 나와요.`,
    keywords: [`${c.pillar}일주`, `${c.pillar} 일주`, `${c.hanja}`, "일주 성격", "일주론", "사주 일주", `${c.pillar}일주 연예인`, ...famous.map((n) => `${n} 일주`)],
    path: `/saju/ilju/${c.pillar}`,
    image: { url: `https://drinkplace.kr${iljuOgPath(p.stem, p.branch)}`, width: 1200, height: 630 },
  });
}

export default async function IljuPage({ params }: { params: Promise<{ pillar: string }> }) {
  const { pillar } = await params;
  const p = parseIlju(pillar);
  if (!p) notFound();
  const c = iljuCard(p.stem, p.branch);
  const col = OH[c.element] ?? INK.gold;
  const sameStem = ALL_ILJU.filter((x) => x[0] === c.stem && x !== c.pillar);
  const allCelebs = celebsOfIlju(c.pillar, 80);
  const celebs = allCelebs.slice(0, 12);
  const moreCelebs = allCelebs.slice(12);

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
      <main style={{ ...sajuAccentVars(c.stem as Stem), minHeight: "100dvh", background: INK.bg, color: INK.ink, fontFamily: SERIF, padding: "76px 16px 56px" }}>
        <div style={{ maxWidth: 520, margin: "0 auto" }}>
          <p style={{ margin: 0, textAlign: "center", fontFamily: SANS, fontSize: 13, fontWeight: 600, color: INK.ink45 }}>일주 카드 · 日柱</p>

          <div style={{ position: "relative", display: "flex", justifyContent: "center", alignItems: "flex-end", gap: 10, margin: "22px 0 6px" }}>
            <RevealRing color={col} size={170} />
            <InkReveal style={{ fontSize: 96, lineHeight: 0.9, fontWeight: 600, color: col, textShadow: `0 0 50px ${mix(col, 0x55)}` }}>{c.stem}</InkReveal>
            <InkReveal delay={0.18} style={{ fontSize: 62, lineHeight: 0.9, fontWeight: 300, color: INK.ink70 }}>{c.branch}</InkReveal>
          </div>
          <p style={{ margin: 0, textAlign: "center", fontFamily: SANS, fontSize: 14, color: INK.ink70 }}>{c.hanja} · {c.image} · {c.animal}</p>

          <RiseIn delay={0.5} style={{ textAlign: "center", marginTop: 22 }}>
            <h1 style={{ margin: 0, fontSize: 20, fontWeight: 600, color: INK.accent }}>{c.pillar} 일주</h1>
            <p style={{ margin: "10px 0 0", fontSize: 25, fontWeight: 700, lineHeight: 1.45, wordBreak: "keep-all" }}>{c.vibe}</p>
            <p style={{ margin: "10px 0 0", fontSize: 17, lineHeight: 1.65, color: INK.ink, wordBreak: "keep-all" }}>{c.seat}</p>
            <div style={{ display: "flex", gap: 6, justifyContent: "center", flexWrap: "wrap", marginTop: 14 }}>
              {c.keywords.map((k) => (
                <span key={k} style={{ fontFamily: SANS, fontSize: 14, color: INK.ink, border: `1px solid ${INK.cardLine}`, borderRadius: 20, padding: "5px 13px" }}>#{k}</span>
              ))}
            </div>
          </RiseIn>

          <div style={{ marginTop: 26 }}>
            <IljuCta pillar={c.pillar} />
          </div>

          <section style={{ marginTop: 28, ...SAJU_CARD_FRAME, padding: "20px 18px" }}>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{c.pillar} 일주는 이런 사람</h2>
            <dl style={{ margin: "14px 0 0", display: "grid", gap: 12 }}>
              {[
                ["바탕", c.core],
                ["강점", c.strength],
                ["약점", c.weakness],
                [`내가 앉은 자리의 기운(${c.sipshin})`, c.seatDetail],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt style={{ fontFamily: SANS, fontSize: 13, fontWeight: 700, color: INK.accent }}>{k}</dt>
                  <dd style={{ margin: "4px 0 0", fontSize: 16, lineHeight: 1.75, color: INK.ink, wordBreak: "keep-all" }}>{v}</dd>
                </div>
              ))}
            </dl>
            <p style={{ margin: "14px 0 0", fontFamily: SANS, fontSize: 13, lineHeight: 1.65, color: INK.ink45, wordBreak: "keep-all" }}>
              일주는 여덟 글자 중 두 글자예요. 같은 {c.pillar} 일주라도 태어난 달과 시간에 따라 사주 전체는 달라져요.
            </p>
          </section>

          {celebs.length > 0 && (
            <section aria-labelledby="ilju-celebs" style={{ marginTop: 22, ...SAJU_CARD_FRAME, padding: "20px 18px" }}>
              <h2 id="ilju-celebs" style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{c.pillar} 일주로 태어난 사람들</h2>
              <p style={{ margin: "6px 0 0", fontFamily: SANS, fontSize: 13, color: INK.ink45 }}>
                널리 알려진 순 · 모두 {celebCount(c.pillar)}명
              </p>
              <ul style={{ listStyle: "none", margin: "14px 0 0", padding: 0, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 8 }}>
                {celebs.map((x) => (
                  <li key={x.id} style={{ border: `1px solid ${INK.cardLine}`, borderRadius: 10, padding: "10px 12px" }}>
                    <span style={{ display: "block", fontSize: 16, fontWeight: 600, color: INK.ink, wordBreak: "keep-all" }}>{x.name}</span>
                    <span style={{ display: "block", marginTop: 3, fontFamily: SANS, fontSize: 13, color: INK.ink70 }}>
                      {x.job} · <span style={{ color: col }}>{x.born.slice(0, 4)}</span>
                    </span>
                  </li>
                ))}
              </ul>
              {moreCelebs.length > 0 && (
                <details style={{ marginTop: 12, fontFamily: SANS, fontSize: 14, color: INK.ink70 }}>
                  <summary style={{ cursor: "pointer", minHeight: 40, display: "flex", alignItems: "center", fontWeight: 600 }}>{moreCelebs.length}명 더 보기</summary>
                  <p style={{ margin: "6px 0 0", lineHeight: 1.8, wordBreak: "keep-all" }}>
                    {moreCelebs.map((x) => `${x.name}(${x.job})`).join(", ")}
                  </p>
                </details>
              )}
              <p style={{ margin: "12px 0 0", fontFamily: SANS, fontSize: 12, lineHeight: 1.6, color: INK.ink45, wordBreak: "keep-all" }}>
                공개된 양력 생일로 일주만 계산했어요. 밤 11시 넘어 태어났다면 일주가 하루 다를 수 있어요. 정치인은 넣지 않았어요. 출처 Wikidata({CELEB_SOURCE.fetchedAt} 기준).
              </p>
            </section>
          )}

          <nav aria-label={`${c.stem} 일간의 다른 일주`} style={{ marginTop: 22, textAlign: "center" }}>
            <p style={{ margin: "0 0 10px", fontFamily: SANS, fontSize: 13, fontWeight: 600, color: INK.ink45 }}>{c.stem}{euro(c.stem)} 시작하는 다른 일주</p>
            <div style={{ display: "flex", gap: 6, justifyContent: "center", flexWrap: "wrap" }}>
              {sameStem.map((x) => (
                <Link key={x} href={`/saju/ilju/${x}`} style={{ display: "inline-flex", alignItems: "center", minHeight: 40, fontFamily: SANS, fontSize: 15, color: INK.ink70, textDecoration: "none", border: `1px solid ${INK.cardLine}`, borderRadius: 8, padding: "0 14px" }}>
                  {x}
                </Link>
              ))}
            </div>
          </nav>
        </div>
      </main>
    </>
  );
}
