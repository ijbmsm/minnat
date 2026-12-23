import { Nav } from "@/components/nav";
import Link from "next/link";
import { Report2027Full } from "@/components/saju-2027-report";
import { INK } from "@/lib/saju-ink";
import { pageMeta } from "@/lib/seo";
import { report2027Chart, reportDataFor } from "@/lib/saju/report2027-server";
import { validateReport } from "@/lib/saju/report2027-prompt";
import { SAMPLE_BIRTH, SAMPLE_SITUATION, SAMPLE_TEXT } from "@/lib/saju/report2027-sample";
import { SITUATION_LABEL } from "@/lib/saju/report2027-prompt";

export const metadata = pageMeta({
  title: "2027 정밀 풀이 샘플 — 이렇게 나와요",
  description: "2027 신년운세 정밀 풀이가 실제로 어떻게 나오는지 한 사람 샘플 전체를 보여 드려요.",
  path: "/saju/2027/report/sample",
  kicker: "사주",
});

/** 받침 있으면 "으로", 없거나 ㄹ 받침이면 "로" */
function roParticle(word: string): string {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  if (c < 0 || c > 11171) return "(으)로";
  const jong = c % 28;
  return jong === 0 || jong === 8 ? "로" : "으로";
}

export default function SamplePage() {
  const data = reportDataFor({ ...SAMPLE_BIRTH, dayBoundaryRule: "midnight" });
  const { text } = validateReport(SAMPLE_TEXT, data);
  return (
    <>
      <Nav />
      <main style={{ minHeight: "100dvh", background: INK.bg, color: INK.ink, paddingTop: 56, paddingBottom: 56 }}>
        <div style={{ maxWidth: 980, margin: "0 auto", padding: "0 16px" }}>
          <p style={{ margin: "20px 0 18px", padding: "12px 14px", borderRadius: 10, background: INK.panel, fontSize: 14, lineHeight: 1.6, color: INK.ink70, wordBreak: "keep-all" }}>
            다른 사람 샘플이에요. 1995년 3월 14일 오전 9시에 태어난 여성, 지금 상황 &apos;{SITUATION_LABEL[SAMPLE_SITUATION]}&apos;{roParticle(SITUATION_LABEL[SAMPLE_SITUATION])} 쓴 2027 정밀 풀이 전체예요.
            내 풀이는 내 생일과 내가 고른 상황으로 새로 써요.{" "}
            <Link href="/saju/2027/report" style={{ color: INK.gold, fontWeight: 700 }}>내 것 보기 ›</Link>
          </p>
          <Report2027Full data={data} text={text} chart={report2027Chart({ ...SAMPLE_BIRTH, dayBoundaryRule: "midnight" })} />
        </div>
      </main>
    </>
  );
}
