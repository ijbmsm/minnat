/**
 * POST /api/brief/subscribe — 정치 브리핑 무료 체험 신청.
 * 이메일·키워드만 받고, 확인 메일의 버튼을 눌러야 보내기 시작한다 (남의 주소로 신청하는 걸 막는다).
 * 이미 있는 주소면 키워드를 바꾸고 확인 메일을 다시 보낸다. 응답은 주소가 있었는지 알려 주지 않는다.
 */
import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { createLimiter, checkRateLimit } from "@/lib/ratelimit";
import { ipHashFrom } from "@/lib/saju/credits";
import { cleanEmail, cleanKeywords, cleanRole, cleanSource, MIN_KEYWORDS } from "@/lib/brief/keywords";
import { newToken, sendConfirmMail } from "@/lib/brief/server";
import { mailConfigured } from "@/lib/brief/mail";

const limiter = createLimiter("brief-sub", 5, "10 m");

export async function POST(req: NextRequest) {
  const key = (await ipHashFrom(req.headers)) ?? "noip";
  const { allowed } = await checkRateLimit(limiter, key);
  if (!allowed) return NextResponse.json({ error: "잠시 뒤에 다시 해 주세요." }, { status: 429 });

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "잘못된 요청이에요." }, { status: 400 });
  }
  // 봇 함정 칸: 사람에게는 안 보이는 칸이 채워져 있으면 조용히 성공처럼 답한다
  if (typeof body.website === "string" && body.website.length > 0) return NextResponse.json({ ok: true });

  if (body.consent !== true) return NextResponse.json({ error: "개인정보 수집·이용에 동의해 주세요." }, { status: 400 });

  const email = cleanEmail(body.email);
  const keywords = cleanKeywords(body.keywords);
  if (!email) return NextResponse.json({ error: "이메일 주소를 확인해 주세요." }, { status: 400 });
  if (keywords.length < MIN_KEYWORDS) return NextResponse.json({ error: "키워드를 하나 이상 넣어 주세요. (2~20자)" }, { status: 400 });

  const db = createServiceClient();
  const { data: existing } = await db.from("brief_subscribers").select("id, token, status").eq("email", email).maybeSingle(); // 저장할 때 소문자로 맞춘다

  let token: string;
  if (existing) {
    token = existing.token as string;
    await db
      .from("brief_subscribers")
      .update({ keywords, role: cleanRole(body.role), status: existing.status === "trial" ? "trial" : "pending", unsubscribed_at: null, consent_at: new Date().toISOString() })
      .eq("id", existing.id);
  } else {
    token = newToken();
    const { error } = await db.from("brief_subscribers").insert({
      email,
      keywords,
      role: cleanRole(body.role),
      source: cleanSource(body.src),
      token,
      status: "pending",
      consent_at: new Date().toISOString(),
    });
    if (error) {
      console.warn("[brief/subscribe] insert 실패", error.message);
      return NextResponse.json({ error: "저장하지 못했어요. 잠시 뒤 다시 해 주세요." }, { status: 500 });
    }
  }

  if (!mailConfigured()) {
    // 메일 발송 계정이 아직 없을 때: 신청은 받아 두고, 연결되면 확인 메일을 보낸다
    return NextResponse.json({ ok: true, pending: true });
  }
  const sent = await sendConfirmMail(email, token, keywords);
  if (!sent.ok) console.warn("[brief/subscribe] 확인 메일 실패", sent.error);
  return NextResponse.json({ ok: true });
}
