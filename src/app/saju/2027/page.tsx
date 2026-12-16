import { Nav } from "@/components/nav";
import { SajuWrappedPage } from "@/components/saju-wrapped-page";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "내 2027, 카드 3장 — 키워드·좋은 달·연애 재물 일",
  description: "생일만 넣으면 2027 정미년 키워드 하나, 좋은 달 둘, 연애·재물·일이 카드 3장으로 나와요. 로그인 없이, 무료.",
  path: "/saju/2027",
  kicker: "사주",
  keywords: ["2027 운세", "2027 정미년", "2027 신년운세", "내년 운세", "사주 카드"],
});

export default function Wrapped2027Page() {
  return (
    <>
      <Nav />
      <SajuWrappedPage code={null} />
    </>
  );
}
