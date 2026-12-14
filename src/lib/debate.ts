/** 사안 페이지의 쟁점 토론 읽기 (036). 표가 없는 DB 에서도 사안은 열린다 — 실패하면 null */
import { createPublicClient } from "@/lib/supabase/public";
import { normalizeSide, type Debate } from "@/lib/debate-rules";

interface DebateRow {
  id: string;
  question: string;
  background: string | null;
  side_a: unknown;
  side_b: unknown;
  status?: string | null;
  conclusion?: string | null;
  conclusion_issue_ids?: string[] | null;
  concluded_at?: string | null;
}

function toConclusion(row: DebateRow): Debate["conclusion"] {
  const text = (row.conclusion ?? "").trim();
  if (row.status !== "concluded" || !text) return null;
  return { text, issue_ids: (row.conclusion_issue_ids ?? []).map(String), concludedAt: row.concluded_at ?? null };
}

export async function getDebateForStory(slug: string): Promise<Debate | null> {
  try {
    const supabase = createPublicClient();
    const { data: story } = await supabase
      .from("storylines").select("id").eq("slug", slug).eq("hidden", false)
      .maybeSingle<{ id: string }>();
    if (!story) return null;
    const query = (cols: string) => supabase
      .from("story_debates").select(cols)
      .eq("storyline_id", story.id).eq("hidden", false)
      .maybeSingle<DebateRow>();
    let { data, error } = await query("id, question, background, side_a, side_b, status, conclusion, conclusion_issue_ids, concluded_at");
    // 037 이 아직 없는 DB
    if (error) ({ data, error } = await query("id, question, background, side_a, side_b"));
    if (error || !data || !data.question.trim()) return null;
    const a = normalizeSide(data.side_a);
    const b = normalizeSide(data.side_b);
    if (!a || !b) return null;
    return { id: data.id, question: data.question.trim(), background: (data.background ?? "").trim(), side_a: a, side_b: b, conclusion: toConclusion(data) };
  } catch {
    return null;
  }
}
