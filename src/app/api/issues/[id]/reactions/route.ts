/**
 * 기사 반응 한 표 — 집계(GET) · 투표(POST).
 *
 * 비로그인도 누를 수 있다. 서버가 무작위 키를 httpOnly 쿠키로 발급하고
 * (기사, 키) 당 한 표만 남긴다. 다시 누르면 고른 보기가 바뀐다.
 * 진영은 로그인 사용자의 자기 선택값(display_camp)만 쓰고 추정하지 않는다.
 *
 * 031 미적용이면 available:false — 화면에서 섹션을 숨긴다.
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { likeLimiter, checkRateLimit } from "@/lib/ratelimit";
import {
  isMissingTable, emptyReactionCounts, REACTION_CHOICES, REACTION_CAMP_MIN,
  type ReactionChoice, type ReactionCamp, type ReactionsResponse,
} from "@/lib/engagement";

type Params = { params: Promise<{ id: string }> };

const VOTER_COOKIE = "mn_vk";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const UNAVAILABLE: ReactionsResponse = {
  available: false, total: 0, counts: emptyReactionCounts(), byCamp: {}, mine: null,
};

async function voterKey(userId: string | null, create: boolean): Promise<{ key: string | null; newCookie: string | null }> {
  if (userId) return { key: `u:${userId}`, newCookie: null };
  const jar = await cookies();
  const existing = jar.get(VOTER_COOKIE)?.value;
  if (existing && UUID_RE.test(existing)) return { key: `a:${existing}`, newCookie: null };
  if (!create) return { key: null, newCookie: null };
  const fresh = crypto.randomUUID();
  return { key: `a:${fresh}`, newCookie: fresh };
}

async function summarize(issueId: string, key: string | null): Promise<ReactionsResponse> {
  const svc = createServiceClient();
  const { data, error } = await svc.rpc("issue_reaction_counts", { p_issue_id: issueId });
  if (error) {
    if (!isMissingTable(error)) console.error("[api] reactions count error:", error.message);
    return UNAVAILABLE;
  }

  const counts = emptyReactionCounts();
  const camps: Partial<Record<ReactionCamp, { total: number; counts: Record<ReactionChoice, number> }>> = {};
  let total = 0;
  for (const row of (data ?? []) as { choice: ReactionChoice; camp: ReactionCamp; n: number | string }[]) {
    const n = Number(row.n) || 0;
    if (!(row.choice in counts)) continue;
    counts[row.choice] += n;
    total += n;
    const bucket = (camps[row.camp] ??= { total: 0, counts: emptyReactionCounts() });
    bucket.counts[row.choice] += n;
    bucket.total += n;
  }
  // 표가 적은 성향은 내보내지 않는다 — 누가 눌렀는지 짐작되는 걸 막는다
  const byCamp: ReactionsResponse["byCamp"] = {};
  for (const [camp, b] of Object.entries(camps) as [ReactionCamp, { total: number; counts: Record<ReactionChoice, number> }][]) {
    if (camp !== "none" && b.total >= REACTION_CAMP_MIN) byCamp[camp] = b;
  }

  let mine: ReactionChoice | null = null;
  if (key) {
    const { data: row } = await svc
      .from("issue_reactions").select("choice")
      .eq("issue_id", issueId).eq("voter_key", key)
      .maybeSingle<{ choice: ReactionChoice }>();
    mine = row?.choice ?? null;
  }
  return { available: true, total, counts, byCamp, mine };
}

export async function GET(_req: Request, { params }: Params) {
  const { id } = await params;
  if (!UUID_RE.test(id)) return NextResponse.json(UNAVAILABLE);
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const { key } = await voterKey(user?.id ?? null, false);
    return NextResponse.json(await summarize(id, key), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[api] reactions GET:", (e as Error).message);
    return NextResponse.json(UNAVAILABLE);
  }
}

export async function POST(req: Request, { params }: Params) {
  const { id } = await params;
  if (!UUID_RE.test(id)) return NextResponse.json({ error: "bad id" }, { status: 400 });

  let choice: unknown;
  try { choice = (await req.json() as { choice?: unknown }).choice; } catch { /* 아래에서 거른다 */ }
  if (typeof choice !== "string" || !(REACTION_CHOICES as readonly string[]).includes(choice)) {
    return NextResponse.json({ error: "bad choice" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { key, newCookie } = await voterKey(user?.id ?? null, true);
  if (!key) return NextResponse.json({ error: "no voter" }, { status: 400 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "127.0.0.1";
  const { allowed } = await checkRateLimit(likeLimiter, `react:${user?.id ?? ip}`);
  if (!allowed) return NextResponse.json({ error: "잠시 뒤 다시 눌러 주세요" }, { status: 429 });

  let camp: ReactionCamp = "none";
  if (user) {
    const { data: profile } = await supabase
      .from("user_profiles").select("display_camp").eq("id", user.id)
      .maybeSingle<{ display_camp: "blue" | "red" | "free" | null }>();
    camp = profile?.display_camp ?? "free";
  }

  try {
    const svc = createServiceClient();
    const { error } = await svc.from("issue_reactions").upsert({
      issue_id: id,
      voter_key: key,
      user_id: user?.id ?? null,
      camp,
      choice,
      updated_at: new Date().toISOString(),
    }, { onConflict: "issue_id,voter_key" });
    if (error) {
      if (isMissingTable(error)) return NextResponse.json(UNAVAILABLE, { status: 503 });
      // 존재하지 않는 기사 id 면 FK 에 걸린다
      if (error.code === "23503") return NextResponse.json({ error: "not found" }, { status: 404 });
      console.error("[api] reactions upsert:", error.message);
      return NextResponse.json({ error: "저장하지 못했습니다" }, { status: 500 });
    }

    const res = NextResponse.json(await summarize(id, key));
    if (newCookie) {
      res.cookies.set(VOTER_COOKIE, newCookie, {
        httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
        path: "/", maxAge: 60 * 60 * 24 * 365,
      });
    }
    return res;
  } catch (e) {
    console.error("[api] reactions POST:", (e as Error).message);
    return NextResponse.json({ error: "저장하지 못했습니다" }, { status: 500 });
  }
}
