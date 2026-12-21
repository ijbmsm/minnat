/**
 * GET /api/brief/preview?k=이재명,장동혁 — 오늘 아침 브리핑이 어떻게 오는지 메일 그대로 보여 준다.
 * 신청 화면 iframe 과 샘플 링크가 쓴다. 검색엔진에는 안 보이게 한다.
 */
import { NextRequest, NextResponse } from "next/server";
import { createPublicClient } from "@/lib/supabase/public";
import { buildBrief } from "@/lib/brief/build";
import { cleanKeywords } from "@/lib/brief/keywords";
import { renderBriefHtml } from "@/lib/brief/render";
import { baseUrl } from "@/lib/brief/server";

export const revalidate = 600;
const DEFAULT = ["이재명", "장동혁", "국민의힘"];

export async function GET(req: NextRequest) {
  const asked = cleanKeywords(req.nextUrl.searchParams.get("k") ?? "");
  const keywords = asked.length ? asked.slice(0, 5) : DEFAULT;
  const brief = await buildBrief(createPublicClient(), keywords);
  const html = renderBriefHtml(brief, { baseUrl: baseUrl(), framed: true });
  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex",
      "Cache-Control": "public, s-maxage=600, stale-while-revalidate=600",
    },
  });
}
