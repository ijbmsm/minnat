"use client";

import { Nav } from "@/components/nav";
import { createClient } from "@/lib/supabase/client";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { safeNext } from "@/lib/login";
import { isPrivatePath } from "@/lib/saju/my-report";
import { HANJI, HANJI_TYPE, HanjiPage } from "@/components/saju-hanji";

function LoginForm() {
  const searchParams = useSearchParams();
  const next = safeNext(searchParams.get("next")) ?? "/";
  const hasError = searchParams.get("error") === "true";

  const subtitle =
    next.startsWith("/board") ? "게시판에 참여하려면 로그인이 필요합니다" :
    next.startsWith("/issues") ? "로그인하면 보던 기사로 돌아와 댓글을 이어 쓸 수 있어요" :
    next.startsWith("/mypage") ? "내 사주 기록과 댓글을 보려면 로그인이 필요합니다" :
    "술자리에 참여하려면 로그인이 필요합니다";
  const [loading, setLoading] = useState(false);

  async function handleKakaoLogin() {
    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "kakao",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
        scopes: "account_email",
      },
    });
    if (error) {
      setLoading(false);
    }
  }

  // 사주에서 넘어온 로그인 — 같은 한지 화면에서 왜 로그인하는지 말한다 (2026-12-28: 결제 버튼을 누르면 회색 화면에
  // "사주팔자를 보려면 로그인이 필요합니다" 가 떠서, 방금 "로그인 없이 볼 수 있어요" 라고 한 말과 어긋났다)
  if (next.startsWith("/saju")) {
    const report = next.startsWith("/saju/2027/report");
    const mine = isPrivatePath(next);
    return (
      <HanjiPage kicker="술자리 사주" title="로그인">
        <div style={{ maxWidth: 420, margin: "0 auto" }}>
          <p style={{ ...HANJI_TYPE.head, margin: 0, lineHeight: 1.5, wordBreak: "keep-all" }}>
            {mine ? "산 풀이를 내 계정에 저장해요" : report ? "전에 산 풀이를 찾아 드려요" : "풀이는 로그인한 계정에 남겨 둬요"}
          </p>
          <p style={{ ...HANJI_TYPE.body, margin: "12px 0 0", wordBreak: "keep-all" }}>
            {mine ? "로그인하면 보던 풀이로 돌아가요. 다른 기기에서는 마이페이지에서 다시 볼 수 있어요."
              : report ? "로그인하면 방금 넣은 생일로 산 풀이가 열려요."
              : "그래야 나중에 다른 기기에서도 다시 열 수 있어요. 로그인하면 가려던 화면이 열려요."}
          </p>
          {hasError && <p role="alert" style={{ ...HANJI_TYPE.desc, margin: "16px 0 0", color: HANJI.seal }}>로그인이 끝나지 않았어요. 다시 눌러 주세요.</p>}
          <button onClick={handleKakaoLogin} disabled={loading}
            style={{ width: "100%", minHeight: 52, marginTop: 24, border: "none", borderRadius: 2, background: "#FEE500", color: "#191919", fontFamily: HANJI.sans, fontSize: 16, fontWeight: 700, cursor: loading ? "default" : "pointer", opacity: loading ? 0.6 : 1 }}>
            {loading ? "카카오로 넘어가는 중이에요" : "카카오로 로그인"}
          </button>
        </div>
      </HanjiPage>
    );
  }

  return (
    <main className="flex min-h-[80dvh] flex-col items-center justify-center px-4 pt-14">
    <div className="w-full max-w-sm">
      <h1 className="mb-2 text-center text-2xl font-bold">로그인</h1>
      <p className="mb-8 text-center text-sm text-fg-2">
        {subtitle}
      </p>

      {hasError && (
        <div className="mb-4 rounded-xl bg-red-500/10 px-4 py-3 text-center text-sm text-red-400/70">
          로그인에 실패했습니다. 다시 시도해주세요.
        </div>
      )}

      <button
        onClick={handleKakaoLogin}
        disabled={loading}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FEE500] px-4 py-3 text-sm font-semibold text-[#191919] transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        {loading ? "로그인 중..." : "카카오로 시작하기"}
      </button>

      <p className="mt-6 text-center text-xs text-fg-2">
        카카오 계정으로 간편하게 로그인할 수 있습니다
      </p>
    </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <>
      <Nav />
      <Suspense fallback={<div className="min-h-[80dvh]" />}>
        <LoginForm />
      </Suspense>
    </>
  );
}
