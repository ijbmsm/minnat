/** 사안 페이지의 쟁점 토론 읽기 (036). 표가 없는 DB 에서도 사안은 열린다 — 실패하면 null */
import { createPublicClient } from "@/lib/supabase/public";
import { normalizeSide, type Debate } from "@/lib/debate-rules";

interface DebateRow {
  id: string;
  question: string;
  background: string | null;
  side_a: unknown;
  side_b: unknown;
}

export async function getDebateForStory(slug: string): Promise<Debate | null> {
  try {
    const supabase = createPublicClient();
    const { data: story } = await supabase
      .from("storylines").select("id").eq("slug", slug).eq("hidden", false)
      .maybeSingle<{ id: string }>();
    if (!story) return null;
    const { data, error } = await supabase
      .from("story_debates")
      .select("id, question, background, side_a, side_b")
      .eq("storyline_id", story.id)
      .eq("hidden", false)
      .maybeSingle<DebateRow>();
    if (error || !data || !data.question.trim()) return null;
    const a = normalizeSide(data.side_a);
    const b = normalizeSide(data.side_b);
    if (!a || !b) return null;
    return { id: data.id, question: data.question.trim(), background: (data.background ?? "").trim(), side_a: a, side_b: b };
  } catch {
    return null;
  }
}
