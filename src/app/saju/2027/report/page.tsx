import { Nav } from "@/components/nav";
import { Saju2027ReportPage } from "@/components/saju-2027-report-page";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "2027 신년운세 정밀 풀이 — 열두 달 일·돈·연애 계획표",
  description: "생일과 태어난 시간으로 2027 정미년 열두 달의 일·돈·연애 점수를 계산해요. 열두 달 그래프는 무료고, 달마다 할 일은 정밀 풀이에서 볼 수 있어요.",
  path: "/saju/2027/report",
  kicker: "사주",
  keywords: ["2027 신년운세", "2027 운세", "신년운세 월별", "2027 정미년 운세", "토정비결 2027"],
});

export default function Page() {
  return (<><Nav /><Saju2027ReportPage /></>);
}
