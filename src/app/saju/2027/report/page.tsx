import { Nav } from "@/components/nav";
import { Saju2027ReportPage } from "@/components/saju-2027-report-page";
import { Report2027SamplePeek } from "@/components/saju-2027-sample-peek";
import { pageMeta } from "@/lib/seo";
import { createClient } from "@/lib/supabase/server";

export const metadata = pageMeta({
  title: "2027 새해 운세 — 열두 달 일·돈·연애 계획표",
  description: "생일과 태어난 시간으로 2027 정미년 열두 달의 일·돈·연애 점수를 계산해요. 열두 달 그래프는 무료고, 달마다 할 일은 새해 운세에서 볼 수 있어요.",
  path: "/saju/2027/report",
  kicker: "사주",
  keywords: ["2027 신년운세", "2027 운세", "신년운세 월별", "2027 정미년 운세", "토정비결 2027"],
});

export default async function Page() {
  // 결제는 로그인한 계정에 붙는다 (2026-12-27) — 화면이 로그인 여부를 알아야 결제 앞에서 로그인으로 보낸다
  let loggedIn = false;
  try { const { data: { user } } = await (await createClient()).auth.getUser(); loggedIn = !!user; } catch { /* 로그인 안 한 것으로 */ }
  return (<><Nav /><Saju2027ReportPage loggedIn={loggedIn} sample={<Report2027SamplePeek />} /></>);
}
