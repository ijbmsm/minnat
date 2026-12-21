/**
 * GET /api/brief/c/:sendId?to=/issues/… — 브리핑 링크 클릭 기록 후 이동.
 * 이동 주소는 사이트 안 경로(/issues/…)만 받는다 — 바깥 주소로 튕기는 열린 리다이렉트를 막는다.
 */
import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { safePath } from "@/lib/brief/server";

const UUID = /^[0-9a-f-]{36}$/i;

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const to = safePath(req.nextUrl.searchParams.get("to"));
  if (UUID.test(id)) {
    try {
      const db = createServiceClient();
      const { data } = await db.from("brief_sends").select("clicks, first_click_at, opened_at").eq("id", id).maybeSingle();
      if (data) {
        const now = new Date().toISOString();
        await db
          .from("brief_sends")
          .update({ clicks: (data.clicks ?? 0) + 1, first_click_at: data.first_click_at ?? now, opened_at: data.opened_at ?? now })
          .eq("id", id);
      }
    } catch { /* 측정 실패는 무시 */ }
  }
  const url = new URL(to, req.url);
  url.searchParams.set("utm_source", "brief");
  return NextResponse.redirect(url);
}
