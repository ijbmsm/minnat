/**
 * 쟁점 토론 투표 — 집계(GET) · 투표(POST).
 *
 * 비로그인도 한 표. 기사 반응(031)과 같은 쿠키 키(mn_vk)를 쓴다. 다시 누르면 고른 쪽이 바뀐다.
 * 진영은 기록하지 않는다. 결과는 내가 고른 뒤에만 화면에 보이고(클라이언트),
 * 선거 공표 금지 기간에는 서버가 숫자를 내보내지 않는다.
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { likeLimiter, checkRateLimit } from "@/lib/ratelimit";
import { isMissingTable } from "@/lib/engagement";
import { inElectionBlackout, type DebateSide, type DebateVotesResponse } from "@/lib/debate-rules";

type Params = { params: Promise<{ id: string }> };

const VOTER_COOKIE = "mn_vk";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UNAVAILABLE: DebateVotesResponse = { available: false, hidden: false, total: 0, a: 0, b: 0, mine: null };

async function voterKey(userId: string | null, create: boolean): Promise<{ key: string | null; newCookie: string | null }> {
  if (userId) return { key: `u:${userId}`, newCookie: null };
  const jar = await cookies();
  const existing = jar.get(VOTER_COOKIE)?.value;
  if (existing && UUID_RE.test(existing)) return { key: `a:${existing}`, newCookie: null };
  if (!create) return { key: null, newCookie: null };
  const fresh = crypto.randomUUID();
  return { key: `a:${fresh}`, newCookie: fresh };
}

async function summarize(debateId: string, key: string | null): Promise<DebateVotesResponse> {
  const svc = createServiceClient();
  let mine: DebateSide | null = null;
  if (key) {
    const { data: row, error } = await svc
      .from("debate_votes").select("side")
      .eq("debate_id", debateId).eq("voter_key", key)
      .maybeSingle<{ side: DebateSide }>();
    if (error) {
      if (!isMissingTable(error)) console.error("[api] debate vote mine:", error.message);
      return UNAVAILABLE;
    }
    mine = row?.side ?? null;
  }
  if (inElectionBlackout()) return { available: true, hidden: true, total: 0, a: 0, b: 0, mine };

  const { data, error } = await svc.rpc("debate_vote_counts", { p_debate_id: debateId });
  if (error) {
    if (!isMissingTable(error)) console.error("[api] debate vote counts:", error.message);
    return UNAVAILABLE;
  }
  let a = 0;
  let b = 0;
  for (const row of (data ?? []) as { side: string; n: number | string }[]) {
    if (row.side === "a") a += Number(row.n) || 0;
    if (row.side === "b") b += Number(row.n) || 0;
  }
  return { available: true, hidden: false, total: a + b, a, b, mine };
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
    console.error("[api] debate votes GET:", (e as Error).message);
    return NextResponse.json(UNAVAILABLE);
  }
}

export async function POST(req: Request, { params }: Params) {
  const { id } = await params;
  if (!UUID_RE.test(id)) return NextResponse.json({ error: "bad id" }, { status: 400 });

  let side: unknown;
  try { side = (await req.json() as { side?: unknown }).side; } catch { /* 아래에서 거른다 */ }
  if (side !== "a" && side !== "b") return NextResponse.json({ error: "bad side" }, { status: 400 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { key, newCookie } = await voterKey(user?.id ?? null, true);
  if (!key) return NextResponse.json({ error: "no voter" }, { status: 400 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "127.0.0.1";
  const { allowed } = await checkRateLimit(likeLimiter, `debate:${user?.id ?? ip}`);
  if (!allowed) return NextResponse.json({ error: "잠시 뒤 다시 눌러 주세요" }, { status: 429 });

  try {
    const svc = createServiceClient();
    // 숨겨진 토론에는 표를 받지 않는다. 결론이 난 토론은 투표가 닫혔다 (037)
    const { data: debate } = await svc.from("story_debates").select("*").eq("id", id).eq("hidden", false)
      .maybeSingle<{ status?: string | null }>();
    if (!debate) return NextResponse.json({ error: "not found" }, { status: 404 });
    if (debate.status === "concluded") return NextResponse.json({ error: "결론이 나서 투표를 닫았습니다" }, { status: 409 });

    const { error } = await svc.from("debate_votes").upsert({
      debate_id: id,
      voter_key: key,
      user_id: user?.id ?? null,
      side,
      updated_at: new Date().toISOString(),
    }, { onConflict: "debate_id,voter_key" });
    if (error) {
      if (isMissingTable(error)) return NextResponse.json(UNAVAILABLE, { status: 503 });
      console.error("[api] debate vote upsert:", error.message);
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
    console.error("[api] debate votes POST:", (e as Error).message);
    return NextResponse.json({ error: "저장하지 못했습니다" }, { status: 500 });
  }
}
