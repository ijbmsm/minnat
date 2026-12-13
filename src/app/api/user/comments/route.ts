/**
 * GET /api/user/comments — 내가 쓴 이슈 댓글 (마이페이지).
 *
 * 삭제한 댓글은 빠진다(RLS 가 deleted_at IS NULL 만 보여준다).
 * 021 미적용이면 available:false — 화면에서 섹션을 숨긴다.
 */
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isMissingTable } from "@/lib/engagement";

export interface MyCommentDto {
  id:         string;
  issueId:    string;
  issueTitle: string;
  body:       string;
  likeCount:  number;
  createdAt:  string;
}

export interface MyCommentsResponse {
  available: boolean;
  items:     MyCommentDto[];
}

export async function GET(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const limit = Math.min(Math.max(Number(new URL(req.url).searchParams.get("limit")) || 30, 1), 100);

  const { data, error } = await supabase
    .from("issue_comments")
    .select("id, issue_id, body, like_count, created_at")
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    if (!isMissingTable(error)) console.error("[api] my comments error:", error.message);
    return NextResponse.json({ available: false, items: [] } satisfies MyCommentsResponse);
  }

  const rows = (data ?? []) as { id: string; issue_id: string; body: string; like_count: number | null; created_at: string }[];
  const issueIds = [...new Set(rows.map(r => r.issue_id))];
  const { data: issues } = issueIds.length
    ? await supabase.from("issues").select("id, title").in("id", issueIds)
    : { data: [] as { id: string; title: string }[] };
  const titleById = new Map((issues ?? []).map(i => [i.id as string, (i.title as string) ?? ""]));

  const items: MyCommentDto[] = rows.map(r => ({
    id: r.id,
    issueId: r.issue_id,
    issueTitle: titleById.get(r.issue_id) ?? "삭제된 기사",
    body: r.body,
    likeCount: r.like_count ?? 0,
    createdAt: r.created_at,
  }));
  return NextResponse.json({ available: true, items } satisfies MyCommentsResponse, { headers: { "Cache-Control": "no-store" } });
}
