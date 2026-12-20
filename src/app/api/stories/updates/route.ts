import { NextResponse, type NextRequest } from "next/server";
import { getStoryUpdates } from "@/lib/stories";
import { isValidSlug } from "@/lib/story-memory";

/**
 * GET /api/stories/updates?slugs=a,b,c — 이어 보던 사안의 지금 기사 수와 최근 기사 (최대 12개).
 * 로그인 없이 쓰는 "지난번 본 뒤 새 기사" 표시용. 개인 정보는 오지 않고 가지도 않는다(slug 만).
 */
export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("slugs") ?? "";
  const slugs = [...new Set(raw.split(",").map((s) => s.trim()).filter(isValidSlug))].slice(0, 12);
  if (slugs.length === 0) return NextResponse.json([]);
  const updates = await getStoryUpdates(slugs);
  return NextResponse.json(updates, {
    headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600" },
  });
}
