/**
 * DELETE /api/issues/comments/[commentId] — 내 댓글 삭제.
 *
 * 행을 지우지 않고 deleted_at 을 찍는다(021 규약: 신고·감사 추적용으로 행은 남긴다).
 * RLS 가 본인 행만 UPDATE 를 허용한다. user_id 조건을 한 번 더 건다.
 */
import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import { isMissingTable } from "@/lib/engagement";

type Params = { params: Promise<{ commentId: string }> };

export async function DELETE(_req: Request, { params }: Params) {
  const { commentId } = await params;
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "로그인이 필요합니다" }, { status: 401 });

  const { error, count } = await supabase
    .from("issue_comments")
    .update({ deleted_at: new Date().toISOString() }, { count: "exact" })
    .eq("id", commentId)
    .eq("user_id", user.id)
    .is("deleted_at", null);

  if (error) {
    if (isMissingTable(error)) return NextResponse.json({ error: "아직 준비되지 않은 기능입니다" }, { status: 503 });
    console.error("[api] comment delete error:", error.message);
    return NextResponse.json({ error: "삭제하지 못했습니다" }, { status: 500 });
  }
  if (count === 0) return NextResponse.json({ error: "댓글을 찾을 수 없습니다" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
