/**
 * GET /api/og/card?title=...&kicker=...
 * 페이지 공유 카드 (1200×630). 사안·사주·목록 페이지의 og:image 로 쓴다 (lib/seo.ts pageMeta).
 * 제목만 받는다 — 개인정보·출생정보는 절대 받지 않는다.
 */
import { ImageResponse } from "@vercel/og";
import { NextRequest } from "next/server";
import { cleanOgText } from "@/lib/og-text";

export const runtime = "edge";

async function loadFont(req: NextRequest): Promise<ArrayBuffer | null> {
  try {
    const res = await fetch(new URL("/fonts/ShillaCulture-Bold.otf", req.url));
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    // 미리보기 배포처럼 로그인 화면(HTML)이 돌아오면 글꼴이 아니다 — 그대로 넘기면 그림 전체가 깨진다
    const sig = new TextDecoder().decode(new Uint8Array(buf, 0, Math.min(4, buf.byteLength)));
    return sig === "OTTO" || sig === "\u0000\u0001\u0000\u0000" || sig === "true" ? buf : null;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const s = req.nextUrl.searchParams;
  const title = cleanOgText(s.get("title") ?? "술자리", 80);
  const kicker = cleanOgText(s.get("kicker") ?? "", 20);
  // 해외용 사주 화면은 한글 "술자리" 대신 영문 이름을 단다 (2026-12-21)
  const brand = cleanOgText(s.get("brand") ?? "술자리", 24);
  // 신라문화체에는 일본어 가나 자리에 빈 글자가 들어 있어 가나가 통째로 안 보였다 (2026-12-21 운영 확인).
  // 한글 없이 가나·한자만 있는 제목은 기본 글꼴로 그린다 — 기본 글꼴은 가나·한자를 다 그린다.
  const japanese = /[\u3040-\u30ff\u4e00-\u9fff]/.test(title + kicker) && !/[\uac00-\ud7a3]/.test(title + kicker);
  const fontData = japanese ? null : await loadFont(req);
  // 긴 제목은 글자를 줄여 두세 줄에 담는다
  const size = title.length > 40 ? 52 : title.length > 22 ? 64 : 76;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 88px",
          backgroundColor: "#0a0a0c",
          color: "rgba(255,255,255,0.92)",
          fontFamily: fontData ? "ShillaKR, sans-serif" : "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 28, color: "rgba(255,255,255,0.4)", letterSpacing: "0.12em" }}>
          {kicker ? `${brand} · ${kicker}` : brand}
        </div>
        <div style={{ display: "flex", fontSize: size, lineHeight: 1.3, maxWidth: 1024 }}>{title}</div>
        <div style={{ display: "flex", fontSize: 24, color: "rgba(255,255,255,0.3)" }}>drinkplace.kr</div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: fontData ? [{ name: "ShillaKR", data: fontData, weight: 700 as const, style: "normal" as const }] : undefined,
      // 폰트를 못 읽으면 빈 이미지가 나온다 — immutable 로 오래 묶지 않는다
      headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" },
    },
  );
}
