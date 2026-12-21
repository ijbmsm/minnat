/**
 * 메일 보내기 — Resend HTTP API (의존성 없이 fetch). 키가 없으면 보내지 않고 false 를 돌려준다.
 * 필요한 환경변수: RESEND_API_KEY, BRIEF_FROM (예: "술자리 브리핑 <brief@drinkplace.kr>", 도메인 인증 필요)
 */

export interface MailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** 그만 받기 주소 (List-Unsubscribe 헤더) */
  unsubscribeUrl?: string;
}

export function mailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.BRIEF_FROM);
}

export async function sendMail(input: MailInput, fetchImpl: typeof fetch = fetch): Promise<{ ok: boolean; id?: string; error?: string }> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.BRIEF_FROM;
  if (!key || !from) return { ok: false, error: "mail_not_configured" };
  const headers: Record<string, string> = {};
  if (input.unsubscribeUrl) {
    headers["List-Unsubscribe"] = `<${input.unsubscribeUrl}>`;
  }
  try {
    const res = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [input.to], subject: input.subject, html: input.html, text: input.text, headers }),
      signal: AbortSignal.timeout(15_000),
    });
    const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) return { ok: false, error: body.message ?? `http_${res.status}` };
    return { ok: true, id: body.id };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "send_failed" };
  }
}
