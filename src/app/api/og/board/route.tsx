/**
 * GET /api/og/board
 * 진영별 처분 비율 공유 카드 (1200×630). /politics 의 og:image.
 * 링크를 카톡·X 에 붙이면 지금 비율이 그대로 보인다. 숫자는 서버가 DB 에서 직접 센다 — 주소로 숫자를 받지 않는다.
 */
import { ImageResponse } from "@vercel/og";
import { NextRequest } from "next/server";
import { getScoredEvents } from "@/lib/data";
import { buildCampBoard } from "@/lib/camp-board";
import { CAMP_COLORS } from "@/lib/constants";

export const runtime = "edge";
// 빌드 때 미리 그리면 글꼴을 못 받아 빌드가 깨진다. 요청 때 그리고 CDN 에 1시간 둔다.
export const dynamic = "force-dynamic";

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
  const [fontData, events] = await Promise.all([loadFont(req), getScoredEvents().catch(() => [])]);
  const board = buildCampBoard(events);
  const { score } = board.views.recent;
  const n = score.blueCount + score.redCount;
  const blue = n > 0 ? score.bluePct : 50;
  const red = n > 0 ? score.redPct : 50;
  const B = CAMP_COLORS.blue;
  const R = CAMP_COLORS.red;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 80px",
          backgroundColor: "#0c0c10",
          backgroundImage: `radial-gradient(55% 80% at 0% 35%, ${B.primary}55, transparent 70%), radial-gradient(55% 80% at 100% 35%, ${R.primary}55, transparent 70%)`,
          color: "rgba(255,255,255,0.92)",
          fontFamily: fontData ? "ShillaKR, sans-serif" : "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 30, color: "rgba(255,255,255,0.55)" }}>
          <span>술자리 · 진영별 처분 비율</span>
          <span>최근 1년</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: 30, color: "rgba(255,255,255,0.7)" }}>{B.label}</span>
              <span style={{ display: "flex", alignItems: "flex-end", fontSize: 170, lineHeight: 1, color: B.glow }}>
                {blue}
                <span style={{ fontSize: 60, color: "rgba(255,255,255,0.45)", marginBottom: 18, marginLeft: 6 }}>%</span>
              </span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
              <span style={{ fontSize: 30, color: "rgba(255,255,255,0.7)" }}>{R.label}</span>
              <span style={{ display: "flex", alignItems: "flex-end", fontSize: 170, lineHeight: 1, color: R.glow }}>
                {red}
                <span style={{ fontSize: 60, color: "rgba(255,255,255,0.45)", marginBottom: 18, marginLeft: 6 }}>%</span>
              </span>
            </div>
          </div>
          <div style={{ display: "flex", position: "relative", marginTop: 28, height: 22 }}>
            <div style={{ display: "flex", width: "100%", height: 22, borderRadius: 11, overflow: "hidden" }}>
              <div style={{ width: `${blue}%`, height: "100%", backgroundColor: B.glow }} />
              <div style={{ flexGrow: 1, height: "100%", backgroundColor: R.glow }} />
            </div>
            <div style={{ position: "absolute", left: "50%", top: -10, width: 3, height: 42, backgroundColor: "rgba(255,255,255,0.6)" }} />
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, color: "rgba(255,255,255,0.45)" }}>
          <span>기소·판결·징계 등 공식 처분만 · {n}건</span>
          <span>drinkplace.kr</span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: fontData ? [{ name: "ShillaKR", data: fontData, weight: 700 as const, style: "normal" as const }] : undefined,
      headers: { "Cache-Control": "public, max-age=1800, s-maxage=3600" },
    },
  );
}
