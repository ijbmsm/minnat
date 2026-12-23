import { cache } from "react";
import { createPublicClient } from "@/lib/supabase/public";
import { termsIn } from "@/lib/glossary";
import { memoTTL } from "@/lib/memo-ttl";
import type { GlossaryEntry, Storyline } from "@/types";

/** 용어 사전은 크롤러가 하루 몇 번 늘리는 정도라, 한 서버에서 6시간에 한 번만 읽는다 */
const GLOSSARY_TTL_MS = 6 * 60 * 60 * 1000;

const loadGlossary = memoTTL<GlossaryEntry[]>(async () => {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("glossary_terms")
    .select("term, aliases, short, detail, kind")
    .eq("hidden", false)
    .limit(5000);
  if (error) {
    console.error("[glossary] load error:", error.message);
    return null;
  }
  return (data ?? []) as GlossaryEntry[];
}, GLOSSARY_TTL_MS);

/**
 * 용어 풀이 사전 전체 (039 glossary_terms, 숨김 제외). 수백 줄이라 한 번에 읽는다.
 * 기사 화면마다 통째로 받으면 전송량이 커서(약 0.3MB × 하루 6천 번) 서버 메모리에 6시간 둔다.
 * 039 가 안 깔렸거나 실패해도 화면은 열려야 하므로 빈 배열.
 */
export const getGlossary = cache(async (): Promise<GlossaryEntry[]> => (await loadGlossary()) ?? []);

/** 사안 화면에 나오는 글만 모아서, 그 안에 나오는 낱말 풀이만 넘긴다 */
export async function glossaryForStory(story: Storyline): Promise<GlossaryEntry[]> {
  const all = await getGlossary();
  if (all.length === 0) return [];
  const s = story.flow.summary;
  const texts = [
    story.easy?.one_line ?? "", story.easy?.why ?? "", story.easy?.next ?? "",
    s?.what ?? "", s?.now ?? "", ...(s?.sides ?? []).map((x) => x.says),
    ...story.flow.days.flatMap((d) => d.beats.map((b) => b.text)),
  ];
  for (const a of story.chapters.flatMap((c) => c.articles)) {
    texts.push(a.body ?? "", a.easy?.one_line ?? "", a.easy?.why ?? "", a.easy?.next ?? "");
  }
  return termsIn(texts, all);
}

/** 기사 화면용 */
export async function glossaryForTexts(texts: string[]): Promise<GlossaryEntry[]> {
  const all = await getGlossary();
  return all.length === 0 ? [] : termsIn(texts, all);
}
