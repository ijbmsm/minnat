import { partyLabel } from "@/lib/party-label";
import { createPublicClient } from "@/lib/supabase/public";
import { CATEGORY_MAP } from "@/lib/constants";
import type { IssueCategory } from "@/types";

/**
 * 사이트 검색 — 술자리에서 이름 하나로 바로 꺼내 보는 용도.
 * 정치인 · 사안 · 기록(기사 단위)을 한 번에 찾는다. LLM·임베딩 없이 문자열만.
 */

/** 검색어 최대 길이 */
export const MAX_QUERY = 40;

/**
 * PostgREST `.or()` 필터에 그대로 들어가므로 구분자(쉼표·괄호)와 와일드카드를 뺀다.
 * 빈 문자열이면 검색하지 않는다.
 */
export function normalizeQuery(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/[,()%*\\"'.:]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_QUERY)
    .trim();
}

export interface SearchPolitician {
  id: string;
  name: string;
  position: string | null;
  party: string | null;
  camp: string | null;
  active: boolean;
}

export interface SearchStory {
  slug: string;
  title: string;
  status_label: string | null;
  camp: string | null;
}

export interface SearchRecord {
  id: string;
  title: string;
  category: IssueCategory;
  camp: string | null;
  actor_name: string | null;
  published_at: string | null;
  scored: boolean;
}

export interface SearchResult {
  q: string;
  politicians: SearchPolitician[];
  stories: SearchStory[];
  records: SearchRecord[];
}

interface RecordRow {
  id: string;
  title: string | null;
  category: string;
  camp: string | null;
  actor_name: string | null;
  published_at: string | null;
  event_id: string | null;
}

/**
 * 기록 줄 세우기: 같은 사건(event_id)은 한 줄만, 공식 처분이 먼저, 그 안에서는 최신순.
 * 입력은 이미 최신순이라고 가정한다.
 */
export function rankRecords(rows: RecordRow[], limit = 12): SearchRecord[] {
  const seen = new Set<string>();
  const out: SearchRecord[] = [];
  for (const r of rows) {
    if (!r.title) continue;
    const key = r.event_id ?? `i:${r.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const cat = r.category as IssueCategory;
    out.push({
      id: r.id,
      title: r.title,
      category: cat,
      camp: r.camp,
      actor_name: r.actor_name,
      published_at: r.published_at,
      scored: CATEGORY_MAP[cat]?.isScored ?? false,
    });
  }
  // 안정 정렬: 처분 먼저, 원래 순서(최신순) 유지
  return out
    .map((r, i) => ({ r, i }))
    .sort((a, b) => Number(b.r.scored) - Number(a.r.scored) || a.i - b.i)
    .slice(0, limit)
    .map(({ r }) => r);
}

/** 이름이 정확히 같으면 맨 위, 그다음 앞부분이 같은 순, 현직 먼저 */
export function rankPoliticians(list: SearchPolitician[], q: string, limit = 8): SearchPolitician[] {
  const score = (p: SearchPolitician) =>
    (p.name === q ? 0 : p.name.startsWith(q) ? 1 : 2) * 2 + (p.active ? 0 : 1);
  return [...list].sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name, "ko")).slice(0, limit);
}

export async function searchSite(raw: unknown): Promise<SearchResult> {
  const q = normalizeQuery(raw);
  const empty: SearchResult = { q, politicians: [], stories: [], records: [] };
  if (!q) return empty;

  const supabase = createPublicClient();
  const like = `%${q}%`;

  const [pol, sto, rec] = await Promise.all([
    supabase
      .from("politicians")
      .select("id, name, position, active, party_name, party:parties(name, camp)")
      .ilike("name", like)
      .limit(30),
    supabase
      .from("storylines")
      .select("slug, title, status_label, camp, updated_at")
      .eq("hidden", false)
      .or(`title.ilike.${like},blurb.ilike.${like}`)
      .order("updated_at", { ascending: false })
      .limit(8),
    supabase
      .from("issues")
      .select("id, title, category, camp, actor_name, published_at, event_id")
      .or(`title.ilike.${like},actor_name.ilike.${like}`)
      .order("published_at", { ascending: false })
      .limit(80),
  ]);

  for (const [label, r] of [["politicians", pol], ["stories", sto], ["records", rec]] as const) {
    if (r.error) console.error(`[search] ${label} error:`, r.error.message);
  }

  type PolRow = { id: string; name: string; position: string | null; active: boolean; party_name?: string | null; party: { name: string; camp: string } | { name: string; camp: string }[] | null };
  const politicians = ((pol.data ?? []) as PolRow[]).map((p) => {
    const party = Array.isArray(p.party) ? p.party[0] : p.party;
    return { id: p.id, name: p.name, position: p.position, active: p.active, party: partyLabel(p), camp: party?.camp ?? null };
  });

  return {
    q,
    politicians: rankPoliticians(politicians, q),
    stories: ((sto.data ?? []) as SearchStory[]).slice(0, 6),
    records: rankRecords((rec.data ?? []) as RecordRow[]),
  };
}
