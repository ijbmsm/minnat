/** 사안 페이지의 커뮤니티 반응 읽기 (037). 표가 없는 DB 에서도 사안은 열린다 — 실패하면 null */
import { createPublicClient } from "@/lib/supabase/public";
import { normalizeLeans, normalizeReactions, type CommunityBlock } from "@/lib/community-rules";

export async function getCommunityForStory(slug: string): Promise<CommunityBlock | null> {
  try {
    const supabase = createPublicClient();
    const [r, l] = await Promise.all([
      supabase
        .from("community_reactions")
        .select("source, post_count, comment_count, judged_count, pro_gov, pro_opp, neutral, show_stance, summary, links, updated_at")
        .eq("storyline_slug", slug),
      supabase.from("community_leans").select("source, n, pro_gov, pro_opp, neutral, show, days"),
    ]);
    if (r.error) return null;
    const reactions = normalizeReactions(r.data ?? []);
    if (reactions.length === 0) return null;
    return { reactions, leans: l.error ? [] : normalizeLeans(l.data ?? []) };
  } catch {
    return null;
  }
}
