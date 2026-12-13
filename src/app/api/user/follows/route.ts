/**
 * GET /api/user/follows — 내가 팔로우한 사건 (마이페이지).
 * 팔로우 단위는 사건(issue_clusters). 링크는 대표 기사로 건다.
 */
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isMissingTable } from "@/lib/engagement";

export interface MyFollowDto {
  eventId:   string;
  issueId:   string | null;
  summary:   string;
  lastAt:    string | null;
  nextDate:  string | null;
  nextTitle: string | null;
}

export interface MyFollowsResponse {
  available: boolean;
  items:     MyFollowDto[];
}

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { data, error } = await supabase
    .from("issue_follows")
    .select("event_id, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    if (!isMissingTable(error)) console.error("[api] my follows error:", error.message);
    return NextResponse.json({ available: false, items: [] } satisfies MyFollowsResponse);
  }
  const ids = (data ?? []).map(r => r.event_id as string);
  if (ids.length === 0) return NextResponse.json({ available: true, items: [] } satisfies MyFollowsResponse);

  const { data: events } = await supabase
    .from("issue_clusters")
    .select("id, summary, representative_issue_id, last_reported_at, next_branch")
    .in("id", ids);

  type Row = { id: string; summary: string | null; representative_issue_id: string | null; last_reported_at: string | null; next_branch: { date?: string; title?: string } | null };
  const byId = new Map(((events ?? []) as Row[]).map(e => [e.id, e]));
  const items: MyFollowDto[] = ids.flatMap(id => {
    const e = byId.get(id);
    if (!e) return [];
    return [{
      eventId: e.id,
      issueId: e.representative_issue_id,
      summary: e.summary ?? "",
      lastAt: e.last_reported_at,
      nextDate: e.next_branch?.date ?? null,
      nextTitle: e.next_branch?.title ?? null,
    }];
  });
  return NextResponse.json({ available: true, items } satisfies MyFollowsResponse, { headers: { "Cache-Control": "no-store" } });
}
