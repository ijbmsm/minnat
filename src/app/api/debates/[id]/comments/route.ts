/**
 * 쟁점 토론 댓글 — 목록(GET) · 작성(POST).
 * 어느 편 의견인지(a/b/none)는 글쓴이가 고른다. 진영 배지는 붙이지 않는다.
 */
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { postLimiter, checkRateLimit } from "@/lib/ratelimit";
import { isMissingTable, maskName, COMMENT_MAX } from "@/lib/engagement";
import type { DebateCommentDto, DebateCommentsResponse, DebateSide } from "@/lib/debate-rules";

type Params = { params: Promise<{ id: string }> };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PAGE = 60;

interface Row {
  id: string;
  user_id: string;
  side: DebateSide | "none";
  body: string;
  created_at: string;
}

export async function GET(_req: Request, { params }: Params) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const empty: DebateCommentsResponse = { available: false, loggedIn: !!user, items: [] };
  if (!UUID_RE.test(id)) return NextResponse.json(empty);

  const { data, error } = await supabase
    .from("debate_comments")
    .select("id, user_id, side, body, created_at")
    .eq("debate_id", id)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(PAGE);
  if (error) {
    if (!isMissingTable(error)) console.error("[api] debate comments list:", error.message);
    return NextResponse.json(empty);
  }
  const rows = (data ?? []) as Row[];
  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const { data: profiles } = userIds.length
    ? await supabase.from("user_profiles").select("id, kakao_nickname").in("id", userIds)
    : { data: [] as { id: string; kakao_nickname: string | null }[] };
  const nick = new Map((profiles ?? []).map((p) => [p.id as string, p.kakao_nickname as string | null]));

  const items: DebateCommentDto[] = rows.map((r) => {
    const mine = user?.id === r.user_id;
    return {
      id: r.id,
      side: r.side,
      maskedName: mine ? "나" : maskName(nick.get(r.user_id) ?? null),
      body: r.body,
      createdAt: r.created_at,
      mine,
    };
  });
  return NextResponse.json({ available: true, loggedIn: !!user, items } satisfies DebateCommentsResponse,
    { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request, { params }: Params) {
  const { id } = await params;
  if (!UUID_RE.test(id)) return NextResponse.json({ error: "bad id" }, { status: 400 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "로그인이 필요합니다" }, { status: 401 });

  const { allowed } = await checkRateLimit(postLimiter, `debate-comment:${user.id}`);
  if (!allowed) return NextResponse.json({ error: "잠시 후 다시 시도해주세요" }, { status: 429 });

  const payload = await req.json().catch(() => ({})) as { body?: unknown; side?: unknown };
  const body = typeof payload.body === "string" ? payload.body.trim().slice(0, COMMENT_MAX) : "";
  if (body.length < 2) return NextResponse.json({ error: "2자 이상 입력해주세요" }, { status: 400 });
  const side: DebateSide | "none" = payload.side === "a" || payload.side === "b" ? payload.side : "none";

  const { data: debate } = await supabase.from("story_debates").select("id").eq("id", id).maybeSingle();
  if (!debate) return NextResponse.json({ error: "토론을 찾을 수 없습니다" }, { status: 404 });

  const { data, error } = await supabase
    .from("debate_comments")
    .insert({ debate_id: id, user_id: user.id, side, body })
    .select("id, created_at")
    .single<{ id: string; created_at: string }>();
  if (error) {
    if (isMissingTable(error)) return NextResponse.json({ error: "아직 준비되지 않은 기능입니다" }, { status: 503 });
    console.error("[api] debate comment insert:", error.message);
    return NextResponse.json({ error: "등록하지 못했습니다" }, { status: 500 });
  }
  const item: DebateCommentDto = { id: data.id, side, maskedName: "나", body, createdAt: data.created_at, mine: true };
  return NextResponse.json({ item }, { status: 201 });
}
