/** GET /api/brief/confirm?t= — 확인 메일의 버튼. 체험을 시작하고 관리 화면으로 보낸다 */
import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { cleanToken } from "@/lib/brief/server";

export async function GET(req: NextRequest) {
  const token = cleanToken(req.nextUrl.searchParams.get("t"));
  if (!token) return NextResponse.redirect(new URL("/brief", req.url));
  const db = createServiceClient();
  const { data } = await db.from("brief_subscribers").select("id, status, confirmed_at").eq("token", token).maybeSingle();
  if (!data) return NextResponse.redirect(new URL("/brief", req.url));
  if (data.status !== "trial") {
    await db
      .from("brief_subscribers")
      .update({ status: "trial", confirmed_at: data.confirmed_at ?? new Date().toISOString(), unsubscribed_at: null })
      .eq("id", data.id);
  }
  return NextResponse.redirect(new URL(`/brief/m/${token}?welcome=1`, req.url));
}
