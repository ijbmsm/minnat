/**
 * 지금 뜨는 이슈 — 기사 끝 독자 질문 한 표. 집계(GET) · 투표(POST).
 *
 * 비로그인도 누를 수 있다. 서버가 무작위 키를 httpOnly 쿠키로 주고 (이슈, 키) 당 한 표만 남긴다.
 * 다시 누르면 고른 보기가 바뀐다. 보기 수는 이슈의 explain.question 에서 확인한다.
 * 042 미적용이면 available:false — 화면에서 결과 없이 질문만 보인다.
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { likeLimiter, checkRateLimit } from "@/lib/ratelimit";
import { isMissingTable } from "@/lib/engagement";
import type { RadarPollResponse } from "@/lib/radar-poll";

type Params = { params: Promise<{ id: string }> };

const VOTER_COOKIE = "mn_vk";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UNAVAILABLE: RadarPollResponse = { available: false, total: 0, counts: [], mine: null };

async function voterKey(userId: string | null, create: boolean): Promise<{ key: string | null; newCookie: string | null }> {
  if (userId) return { key: `u:${userId}`, newCookie: null };
  const jar = await cookies();
  const existing = jar.get(VOTER_COOKIE)?.value;
  if (existing && UUID_RE.test(existing)) return { key: `a:${existing}`, newCookie: null };
  if (!create) return { key: null, newCookie: null };
  const fresh = crypto.randomUUID();
  return { key: `a:${fresh}`, newCookie: fresh };
}

async function summarize(issueId: string, key: string | null): Promise<RadarPollResponse> {
  const svc = createServiceClient();
  const { data, error } = await svc.rpc("radar_poll_counts", { p_issue_id: issueId });
  if (error) {
    if (!isMissingTable(error)) console.error("[api] radar poll count:", error.message);
    return UNAVAILABLE;
  }
  const counts = [0, 0, 0];
  for (const row of (data ?? []) as { choice: number; n: number | string }[]) {
    if (row.choice >= 0 && row.choice <= 2) counts[row.choice] = Number(row.n) || 0;
  }
  let mine: number | null = null;
  if (key) {
    const { data: row } = await svc
      .from("radar_poll_votes").select("choice")
      .eq("issue_id", issueId).eq("voter_key", key)
      .maybeSingle<{ choice: number }>();
    mine = row?.choice ?? null;
  }
  return { available: true, total: counts.reduce((a, b) => a + b, 0), counts, mine };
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
    console.error("[api] radar poll GET:", (e as Error).message);
    return NextResponse.json(UNAVAILABLE);
  }
}

export async function POST(req: Request, { params }: Params) {
  const { id } = await params;
  if (!UUID_RE.test(id)) return NextResponse.json({ error: "bad id" }, { status: 400 });

  let choice: unknown;
  try { choice = (await req.json() as { choice?: unknown }).choice; } catch { /* 아래에서 거른다 */ }
  if (typeof choice !== "number" || !Number.isInteger(choice) || choice < 0 || choice > 2) {
    return NextResponse.json({ error: "bad choice" }, { status: 400 });
  }

  const svc = createServiceClient();
  // 이 이슈에 질문이 있고 그 보기 안의 번호인지 — 없는 보기에 표가 쌓이지 않게
  const { data: issue } = await svc
    .from("radar_issues").select("explain").eq("id", id).eq("hidden", false)
    .maybeSingle<{ explain: { question?: { choices?: string[] } | null } | null }>();
  const n = issue?.explain?.question?.choices?.length ?? 0;
  if (!issue) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (choice >= n) return NextResponse.json({ error: "bad choice" }, { status: 400 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { key, newCookie } = await voterKey(user?.id ?? null, true);
  if (!key) return NextResponse.json({ error: "no voter" }, { status: 400 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "127.0.0.1";
  const { allowed } = await checkRateLimit(likeLimiter, `radarpoll:${user?.id ?? ip}`);
  if (!allowed) return NextResponse.json({ error: "잠시 뒤 다시 눌러 주세요" }, { status: 429 });

  try {
    const { error } = await svc.from("radar_poll_votes").upsert(
      { issue_id: id, voter_key: key, choice, updated_at: new Date().toISOString() },
      { onConflict: "issue_id,voter_key" },
    );
    if (error) {
      if (isMissingTable(error)) return NextResponse.json(UNAVAILABLE, { status: 503 });
      console.error("[api] radar poll upsert:", error.message);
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
    console.error("[api] radar poll POST:", (e as Error).message);
    return NextResponse.json({ error: "저장하지 못했습니다" }, { status: 500 });
  }
}
