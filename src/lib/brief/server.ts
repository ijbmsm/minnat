/**
 * 정치 브리핑 — 서버 전용 도우미 (토큰, 사이트 주소, 확인 메일).
 */
import { SITE_URL } from "@/lib/seo";
import { sendMail } from "./mail";
import { esc } from "./render";

export function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Buffer.from(bytes).toString("base64url");
}

/** 프리뷰 배포에서는 그 배포 주소로 링크를 만든다 */
export function baseUrl(): string {
  if (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return SITE_URL;
}

/** 클릭 이동 주소: 사이트 안 기사(앞뒤 흐름 칸 포함)·사안 경로만. 나머지는 정치 첫 화면으로 */
export function safePath(to: string | null): string {
  if (!to) return "/politics";
  if (/^\/issues\/[0-9a-zA-Z-]{1,64}(#flow)?$/.test(to)) return to;
  if (/^\/stories\/[a-z0-9-]{1,80}$/.test(to)) return to;
  return "/politics";
}

export function cleanToken(raw: unknown): string | null {
  return typeof raw === "string" && /^[A-Za-z0-9_-]{20,64}$/.test(raw) ? raw : null;
}

export async function sendConfirmMail(email: string, token: string, keywords: string[]) {
  const url = `${baseUrl()}/api/brief/confirm?t=${encodeURIComponent(token)}`;
  const html = `<!doctype html><html lang="ko"><body style="font-family:-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#1d1d21;line-height:1.7;padding:24px">
<p style="font-size:16px;font-weight:700;margin:0 0 8px">술자리 정치 브리핑 체험 신청을 확인해 주세요</p>
<p style="margin:0 0 8px">고른 키워드: ${keywords.map(esc).join(", ")}</p>
<p style="margin:0 0 16px">아래 버튼을 누르면 내일 아침 7시 30분부터 메일이 와요. 신청한 적이 없으면 이 메일은 지워 주세요.</p>
<p><a href="${esc(url)}" style="display:inline-block;background:#1f8a5f;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">체험 시작하기</a></p>
</body></html>`;
  const text = `술자리 정치 브리핑 체험 신청을 확인해 주세요.\n고른 키워드: ${keywords.join(", ")}\n확인: ${url}\n신청한 적이 없으면 이 메일은 지워 주세요.`;
  return sendMail({ to: email, subject: "[술자리 브리핑] 체험 신청 확인", html, text });
}
