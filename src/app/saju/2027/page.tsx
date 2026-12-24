import { Nav } from "@/components/nav";
import { SajuWrappedPage } from "@/components/saju-wrapped-page";
import { pageMeta } from "@/lib/seo";
import { HANJI, HanjiChapter, HanjiDivider, HanjiNote, HanjiPrice } from "@/components/saju-hanji";
import { TtiLinks } from "./tti-links";
import { NewYearOffer } from "@/components/saju-paywall";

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
      <SajuWrappedPage code={null}>
        {/* 유료 상품 "2027 새해 운세" 입구 — 결제 모드가 켜졌을 때만 보인다 */}
        <div style={{ marginTop: 36 }}><NewYearOffer /></div>
        {/* 띠별 2027 운세 — 생일 없이 띠만으로 보는 쪽 (검색으로 들어온 사람이 여기서 갈라진다) */}
        <nav aria-label="2027 띠별 운세" style={{ marginTop: HANJI.sectionPad }}>
          <HanjiDivider />
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <HanjiChapter mark="十二支" title="띠로 보는 2027 운세" />
            <HanjiPrice price={null} />
          </div>
          <HanjiNote style={{ marginTop: 10 }}>생일을 넣지 않고 띠 하나로 보는 풀이예요. 내 띠를 눌러 보세요.</HanjiNote>
          <TtiLinks year={2027} />
        </nav>
      </SajuWrappedPage>
    </>
  );
}
