/** GET /api/brief/o/:sendId — 열람 픽셀. 처음 연 시각만 남긴다. 실패해도 그림은 돌려준다 */
import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";

const GIF = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");
const UUID = /^[0-9a-f-]{36}$/i;

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (UUID.test(id)) {
    try {
      await createServiceClient().from("brief_sends").update({ opened_at: new Date().toISOString() }).eq("id", id).is("opened_at", null);
    } catch { /* 측정 실패는 무시 */ }
  }
  return new NextResponse(GIF, { headers: { "Content-Type": "image/gif", "Cache-Control": "no-store, max-age=0" } });
}
