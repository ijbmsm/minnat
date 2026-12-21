/**
 * GET /api/brief/send — 매일 07:30 KST (vercel.json crons). 체험 중인 사람에게 오늘 브리핑을 보낸다.
 * Vercel Cron 은 CRON_SECRET 을 Authorization: Bearer 로 붙여 보낸다. 없거나 틀리면 401.
 * 같은 날 두 번 돌아도 brief_sends (subscriber_id, sent_on) 고유 키 때문에 한 번만 간다.
 */
import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { buildBrief, briefWindow } from "@/lib/brief/build";
import { briefSubject, renderBriefHtml, renderBriefText } from "@/lib/brief/render";
import { mailConfigured, sendMail } from "@/lib/brief/mail";
import { baseUrl } from "@/lib/brief/server";
import { PRIVACY_RETENTION_DAYS } from "@/lib/brief/keywords";

export const maxDuration = 300;

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const db = createServiceClient();
  // 보관 기간 지난 신청 지우기 (신청 화면 안내와 같은 기준). 메일 계정이 없어도 돈다
  const cutoff = new Date(Date.now() - PRIVACY_RETENTION_DAYS * 24 * 3600 * 1000).toISOString();
  await db.from("brief_subscribers").delete().eq("status", "unsubscribed").lt("unsubscribed_at", cutoff);
  await db.from("brief_subscribers").delete().eq("status", "pending").lt("created_at", cutoff);

  if (!mailConfigured()) return NextResponse.json({ ok: false, reason: "mail_not_configured" });

  const { day } = briefWindow();
  const { data: subs, error } = await db
    .from("brief_subscribers")
    .select("id, email, keywords, token, last_sent_on")
    .eq("status", "trial")
    .limit(500);
  if (error) return NextResponse.json({ ok: false, reason: error.message }, { status: 500 });

  const base = baseUrl();
  let sent = 0, skipped = 0, failed = 0;
  for (const s of subs ?? []) {
    if (s.last_sent_on === day || !Array.isArray(s.keywords) || s.keywords.length === 0) { skipped++; continue; }
    const { data: row, error: insErr } = await db
      .from("brief_sends")
      .insert({ subscriber_id: s.id, sent_on: day })
      .select("id")
      .single();
    if (insErr || !row) { skipped++; continue; } // 이미 보냄 (고유 키)
    const brief = await buildBrief(db, s.keywords as string[]);
    const opts = { baseUrl: base, sendId: row.id as string, token: s.token as string };
    const res = await sendMail({
      to: s.email as string,
      subject: briefSubject(brief),
      html: renderBriefHtml(brief, opts),
      text: renderBriefText(brief, opts),
      unsubscribeUrl: `${base}/brief/m/${s.token}?ask=stop`,
    });
    if (res.ok) {
      sent++;
      await db.from("brief_sends").update({ items: brief.total, provider_id: res.id ?? null }).eq("id", row.id);
      await db.from("brief_subscribers").update({ last_sent_on: day }).eq("id", s.id);
    } else {
      failed++;
      console.warn("[brief/send] 실패", res.error);
      await db.from("brief_sends").delete().eq("id", row.id); // 다음 실행에서 다시 보내게
    }
  }
  return NextResponse.json({ ok: true, day, sent, skipped, failed });
}
