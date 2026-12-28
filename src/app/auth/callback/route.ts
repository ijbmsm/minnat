import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { ipHashFrom } from "@/lib/saju/credits";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { safeNext } from "@/lib/login";

/**
 * OAuth 콜백. 세션 교환 후:
 *  - saju_credits 행을 보장한다 (신규 가입이면 이 시점에 생성).
 *  - 신규 가입이고 `saju_ref` 쿠키(공유 링크로 들어온 reading id)가 있으면 추천 관계를 기록한다.
 *    보상은 피추천인이 첫 풀이를 완료할 때 지급 (credits.maybeRewardReferrer).
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  // 같은 사이트 경로만 받는다 — "@evil.com" 같은 값이 origin 뒤에 붙으면 외부로 나간다
  const next = safeNext(searchParams.get("next")) ?? "/";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        try { await ensureCreditsAndReferral(user.id, request); } catch (e) {
          console.warn('[auth callback] credits/referral 처리 실패', e instanceof Error ? e.message : e);
        }
      }
      const res = NextResponse.redirect(`${origin}${next}`);
      res.cookies.set('saju_ref', '', { maxAge: 0, path: '/' });
      return res;
    }
  }

  // 실패해도 가려던 곳을 들고 간다 — 없으면 사주에서 온 사람이 회색 일반 로그인 화면에 떨어지고, 다시 로그인해도 첫 화면으로 간다 (2026-12-28)
  return NextResponse.redirect(`${origin}/auth/login?error=true${next !== "/" ? `&next=${encodeURIComponent(next)}` : ""}`);
}

async function ensureCreditsAndReferral(userId: string, request: Request): Promise<void> {
  const svc = createServiceClient();
  const ipHash = await ipHashFrom(request.headers);

  // 신규 여부 = 이번에 행이 생겼는가
  const { data: inserted } = await svc
    .from('saju_credits')
    .upsert({ user_id: userId, signup_ip_hash: ipHash }, { onConflict: 'user_id', ignoreDuplicates: true })
    .select('user_id');
  const isNew = Array.isArray(inserted) && inserted.length > 0;
  if (!isNew) return;

  // 가입 수 — 1st-party 측정 (supabase/043). 실패해도 로그인은 계속
  try {
    await svc.from('site_events').insert({ event: 'signup', path: '/auth/callback', props: {} });
  } catch { /* ignore */ }

  const cookieStore = await cookies();
  const refReadingId = cookieStore.get('saju_ref')?.value;
  if (!refReadingId) return;

  const { data: reading } = await svc
    .from('saju_readings')
    .select('user_id')
    .eq('id', refReadingId)
    .maybeSingle<{ user_id: string }>();
  if (!reading || reading.user_id === userId) return;

  await svc.from('saju_referrals').upsert({
    referred_user_id: userId,
    referrer_user_id: reading.user_id,
    source_reading_id: refReadingId,
    ip_hash: ipHash,
  }, { onConflict: 'referred_user_id', ignoreDuplicates: true });
}
