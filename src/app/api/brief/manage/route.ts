/**
 * POST /api/brief/manage — 관리 화면의 버튼. 토큰(메일 속 링크)으로만 바꾼다.
 * action: keywords(키워드 바꾸기) · stop(그만 받기) · resume(다시 받기) · pay(체험 뒤에도 돈 내고 받겠다)
 */
import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { cleanKeywords, MIN_KEYWORDS } from "@/lib/brief/keywords";
import { cleanToken } from "@/lib/brief/server";

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "잘못된 요청이에요." }, { status: 400 });
  }
  const token = cleanToken(body.t);
  if (!token) return NextResponse.json({ error: "링크가 올바르지 않아요." }, { status: 400 });
  const db = createServiceClient();
  const { data: sub } = await db.from("brief_subscribers").select("id, status").eq("token", token).maybeSingle();
  if (!sub) return NextResponse.json({ error: "신청 정보를 찾지 못했어요." }, { status: 404 });

  const now = new Date().toISOString();
  let patch: Record<string, unknown>;
  switch (body.action) {
    case "keywords": {
      const keywords = cleanKeywords(body.keywords);
      if (keywords.length < MIN_KEYWORDS) return NextResponse.json({ error: "키워드를 하나 이상 넣어 주세요." }, { status: 400 });
      patch = { keywords };
      break;
    }
    case "stop":
      patch = { status: "unsubscribed", unsubscribed_at: now };
      break;
    case "resume":
      patch = { status: "trial", unsubscribed_at: null, confirmed_at: now };
      break;
    case "pay":
      patch = { wants_pay: body.value !== false, wants_pay_at: body.value !== false ? now : null };
      break;
    default:
      return NextResponse.json({ error: "모르는 요청이에요." }, { status: 400 });
  }
  const { error } = await db.from("brief_subscribers").update(patch).eq("id", sub.id);
  if (error) return NextResponse.json({ error: "저장하지 못했어요." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
