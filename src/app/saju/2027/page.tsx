import { Nav } from "@/components/nav";
import { SajuWrappedPage } from "@/components/saju-wrapped-page";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { INK } from "@/lib/saju-ink";
import { NewYearOffer } from "@/components/saju-paywall";
import { SAMJAE_PATH, TTI, ttiPagePath } from "@/lib/saju/zodiac-year";

export const metadata = pageMeta({
  title: "내 2027, 카드 3장 — 키워드·좋은 달·일 돈 연애",
  description: "생일만 넣으면 2027 정미년(붉은 양의 해) 키워드 하나, 좋은 달 둘, 일·돈·연애가 카드 3장으로 나와요. 로그인 없이 무료예요.",
  path: "/saju/2027",
  kicker: "사주",
  keywords: ["2027 운세", "2027 정미년", "2027 신년운세", "내년 운세", "사주 카드"],
});

export default function Wrapped2027Page() {
  return (
    <>
      <Nav />
      <SajuWrappedPage code={null} />
      <NewYearOffer />
      {/* 띠별 2027 운세 — 생일 없이 띠만으로 보는 쪽 (검색으로 들어온 사람이 여기서 갈라진다) */}
      <nav aria-label="2027 띠별 운세" style={{ background: INK.bg, padding: "8px 16px 56px", textAlign: "center" }}>
        <p style={{ margin: "0 0 10px", fontSize: 13, fontWeight: 600, color: INK.ink45 }}>띠로 보는 2027 운세</p>
        <div style={{ display: "flex", gap: 6, justifyContent: "center", flexWrap: "wrap", maxWidth: 520, margin: "0 auto" }}>
          {TTI.map((t) => (
            <Link key={t.slug} href={ttiPagePath(2027, t.slug)} style={{ display: "inline-flex", alignItems: "center", minHeight: 40, fontSize: 15, color: INK.ink70, textDecoration: "none", border: `1px solid ${INK.cardLine}`, borderRadius: 8, padding: "0 14px" }}>
              {t.name}
            </Link>
          ))}
          <Link href={SAMJAE_PATH(2027)} style={{ display: "inline-flex", alignItems: "center", minHeight: 40, fontSize: 15, color: INK.gold, fontWeight: 600, textDecoration: "none", border: `1px solid ${INK.cardLine}`, borderRadius: 8, padding: "0 14px" }}>
            2027 삼재 띠
          </Link>
        </div>
      </nav>
    </>
  );
}
