import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { classifyBot, pathSection } from "@/lib/bot-ua";

// 검색·AI 봇 방문을 bot_hits 에 남긴다 (응답은 기다리지 않음). 사람 방문은 남기지 않는다.
function logBotHit(request: NextRequest, event: NextFetchEvent) {
  const bot = classifyBot(request.headers.get("user-agent"));
  if (!bot) return;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) return;
  const path = request.nextUrl.pathname.slice(0, 300);
  event.waitUntil(
    fetch(`${url}/rest/v1/bot_hits`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({ bot, path, section: pathSection(path) }),
    }).catch(() => {})
  );
}

export async function middleware(request: NextRequest, event: NextFetchEvent) {
  logBotHit(request, event);

  // 세션 쿠키가 없으면 갱신할 토큰도 없다 — 비로그인 방문(봇 포함)마다 인증 서버를 부르지 않는다
  if (!request.cookies.getAll().some((c) => c.name.startsWith("sb-"))) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // getUser()로 토큰 검증 + 자동 갱신
  // getSession()은 검증 없이 로컬 쿠키만 읽으므로 사용 금지
  await supabase.auth.getUser();

  return supabaseResponse;
}

export const config = {
  matcher: [
    // 풀이 카드·PDF(/api/saju/card·pdf)는 로그인과 상관없는 공개 그림이라 뺀다 — 세션 쿠키를 붙이면 CDN 이 쥐지 못한다
    "/((?!_next/static|_next/image|favicon.ico|api/saju/card/|api/saju/pdf/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
