import Link from "next/link";
import { notFound } from "next/navigation";
import { Nav } from "@/components/nav";
import { IljuCta } from "@/components/ilju-cta";
import { InkReveal, RevealRing, RiseIn } from "@/components/saju-reveal";
import { ALL_ILJU, iljuCard, iljuOgPath, parseIlju } from "@/lib/saju/ilju";
import { pageMeta } from "@/lib/seo";
import { INK, mix } from "@/lib/saju-ink";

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
const MONO = 'var(--font-ibm-plex-mono), "Courier New", monospace';

export async function generateMetadata({ params }: { params: Promise<{ pillar: string }> }) {
  const { pillar } = await params;
  const p = parseIlju(pillar);
  if (!p) return {};
  const c = iljuCard(p.stem, p.branch);
  return pageMeta({
    title: `${c.pillar}일주 (${c.hanja}) 성격과 특징`,
    description: `나는 ${c.pillar} 일주. ${c.vibe} ${c.seat} 너는 무슨 일주야? 생일만 넣으면 바로 나와요.`,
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
  const col = OH[c.element] ?? INK.gold;
  const sameStem = ALL_ILJU.filter((x) => x[0] === c.stem && x !== c.pillar);

  return (
    <>
      <Nav />
      <main style={{ minHeight: "100dvh", background: INK.bg, color: INK.ink, fontFamily: SERIF, padding: "76px 16px 56px" }}>
        <div style={{ maxWidth: 520, margin: "0 auto" }}>
          <p style={{ margin: 0, textAlign: "center", fontFamily: MONO, fontSize: 11, letterSpacing: 2, color: INK.ink45 }}>日柱 · 일주 카드</p>

          <div style={{ position: "relative", display: "flex", justifyContent: "center", alignItems: "flex-end", gap: 10, margin: "22px 0 6px" }}>
            <RevealRing color={col} size={170} />
            <InkReveal style={{ fontSize: 96, lineHeight: 0.9, fontWeight: 600, color: col, textShadow: `0 0 50px ${mix(col, 0x55)}` }}>{c.stem}</InkReveal>
            <InkReveal delay={0.18} style={{ fontSize: 62, lineHeight: 0.9, fontWeight: 300, color: INK.ink70 }}>{c.branch}</InkReveal>
          </div>
          <p style={{ margin: 0, textAlign: "center", fontFamily: MONO, fontSize: 12, color: INK.ink45 }}>{c.hanja} · {c.image} · {c.animal}</p>

          <RiseIn delay={0.5} style={{ textAlign: "center", marginTop: 22 }}>
            <h1 style={{ margin: 0, fontSize: 15, fontWeight: 500, color: INK.gold }}>{c.pillar} 일주</h1>
            <p style={{ margin: "10px 0 0", fontSize: 22, fontWeight: 600, lineHeight: 1.5, wordBreak: "keep-all" }}>{c.vibe}</p>
            <p style={{ margin: "10px 0 0", fontSize: 15, lineHeight: 1.7, color: INK.ink70, wordBreak: "keep-all" }}>{c.seat}</p>
            <div style={{ display: "flex", gap: 6, justifyContent: "center", flexWrap: "wrap", marginTop: 14 }}>
              {c.keywords.map((k) => (
                <span key={k} style={{ fontFamily: MONO, fontSize: 12, color: INK.ink70, border: `1px solid ${INK.cardLine}`, borderRadius: 20, padding: "4px 12px" }}>#{k}</span>
              ))}
            </div>
          </RiseIn>

          <div style={{ marginTop: 26 }}>
            <IljuCta pillar={c.pillar} />
          </div>

          <section style={{ marginTop: 28, border: `1px solid ${INK.cardLine}`, borderRadius: 14, background: INK.card, padding: "20px 18px" }}>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{c.pillar} 일주는 이런 사람</h2>
            <dl style={{ margin: "14px 0 0", display: "grid", gap: 12 }}>
              {[
                ["바탕", c.core],
                ["강점", c.strength],
                ["약점", c.weakness],
                [`일지 ${c.sipshin}`, c.seatDetail],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt style={{ fontFamily: MONO, fontSize: 11, letterSpacing: 1, color: INK.gold }}>{k}</dt>
                  <dd style={{ margin: "4px 0 0", fontSize: 15, lineHeight: 1.75, color: INK.ink, wordBreak: "keep-all" }}>{v}</dd>
                </div>
              ))}
            </dl>
            <p style={{ margin: "14px 0 0", fontSize: 13, lineHeight: 1.65, color: INK.ink45 }}>
              일주는 여덟 글자 중 두 글자예요. 같은 {c.pillar} 일주라도 태어난 달과 시간에 따라 사주 전체는 달라집니다.
            </p>
          </section>

          <nav aria-label={`${c.stem} 일간의 다른 일주`} style={{ marginTop: 22, textAlign: "center" }}>
            <p style={{ margin: "0 0 8px", fontFamily: MONO, fontSize: 11, color: INK.ink45 }}>{c.stem} 일간의 다른 일주</p>
            <div style={{ display: "flex", gap: 6, justifyContent: "center", flexWrap: "wrap" }}>
              {sameStem.map((x) => (
                <Link key={x} href={`/saju/ilju/${x}`} style={{ fontSize: 14, color: INK.ink70, textDecoration: "none", border: `1px solid ${INK.cardLine}`, borderRadius: 8, padding: "6px 10px" }}>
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
