import { NextResponse } from "next/server";
import { getIssues } from "@/lib/data";
import { calculateScores, getCategoryBreakdown } from "@/lib/score";

// 사이트 화면은 이 주소를 쓰지 않는다. 요청마다 기록 1,000건을 통째로 읽던 것을
// 한 시간 캐시로 바꾼다 (2026-12-23 전송량 초과 대응).
export const revalidate = 3600;

export async function GET() {
  const issues = await getIssues({ columns: "list" });
  const score = calculateScores(issues);
  const blueBreakdown = getCategoryBreakdown(issues, "blue");
  const redBreakdown = getCategoryBreakdown(issues, "red");

  return NextResponse.json({
    ...score,
    breakdown: { blue: blueBreakdown, red: redBreakdown },
    updatedAt: new Date().toISOString(),
  });
}
