/**
 * POST /api/inbound/resend — 문의 메일(help@…)을 운영자 메일함으로 넘긴다.
 *
 * 결제 창에 문의 주소를 내걸었으니 그 주소로 온 메일이 사람에게 닿아야 한다 (paywall/contact.ts).
 * Resend 가 도메인으로 온 메일을 받아 email.received 웹훅을 보내면, 원문 그대로(첨부 포함) 운영자 주소로 전달한다.
 * 웹훅에는 본문이 없다 — 전달은 Resend 가 받은 메일의 id 로 한다 (resend.emails.receiving.forward).
 *
 * 환경변수 (셋 다 있어야 동작, 없으면 503):
 *   RESEND_API_KEY          Resend API 키
 *   RESEND_WEBHOOK_SECRET   웹훅 서명 시크릿 (Resend 웹훅 상세 화면)
 *   INBOUND_FORWARD_TO      받을 주소. 개인 주소라 코드에 적지 않는다 (공개 저장소)
 *   INBOUND_FORWARD_FROM    (선택) 전달 메일의 보낸 사람. 기본은 문의 주소 — Resend 에서 보내기 인증을 마친 도메인이어야 한다
 */
import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';
import { BIZ_CONTACT_DEFAULT } from '@/lib/saju/paywall/contact';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest): Promise<NextResponse> {
  const apiKey = process.env.RESEND_API_KEY, secret = process.env.RESEND_WEBHOOK_SECRET, to = (process.env.INBOUND_FORWARD_TO ?? '').trim();
  if (!apiKey || !secret || !to) return NextResponse.json({ error: 'not_configured' }, { status: 503 });

  // 서명은 받은 글자 그대로 확인한다 — JSON 으로 읽었다 다시 쓰면 서명이 달라진다
  const payload = await req.text();
  const resend = new Resend(apiKey);
  let event: { type?: string; data?: { email_id?: string; subject?: string } };
  try {
    event = resend.webhooks.verify({
      payload,
      headers: {
        id: req.headers.get('svix-id') ?? '',
        timestamp: req.headers.get('svix-timestamp') ?? '',
        signature: req.headers.get('svix-signature') ?? '',
      },
      webhookSecret: secret,
    }) as typeof event;
  } catch {
    return NextResponse.json({ error: 'bad_signature' }, { status: 400 });
  }

  if (event.type !== 'email.received' || !event.data?.email_id) return NextResponse.json({ ok: true, skipped: true });

  const from = (process.env.INBOUND_FORWARD_FROM ?? '').trim() || `술자리 문의 <${BIZ_CONTACT_DEFAULT}>`;
  // 같은 메일의 웹훅이 다시 와도 한 번만 전달한다
  const { data, error } = await resend.emails.receiving.forward(
    { emailId: event.data.email_id, to, from },
    { idempotencyKey: `inbound-forward/${event.data.email_id}` },
  );
  if (error) {
    // 주소나 본문은 로그에 남기지 않는다
    console.error('[inbound] 문의 메일 전달 실패:', error.name, String(error.message).slice(0, 160));
    return NextResponse.json({ error: 'forward_failed' }, { status: 500 }); // 5xx 면 Resend 가 다시 보낸다
  }
  return NextResponse.json({ ok: true, id: data?.id });
}
