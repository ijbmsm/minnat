import { createPublicClient } from "@/lib/supabase/public";
import type {
  Camp, EasyText, EvidenceGrade, IssueCategory, Storyline, StorylineSummary, StoryChapter, StoryArticle,
} from "@/types";
import { deriveGrade, pickSuccessor } from "@/lib/story-format";
import { CATEGORY_MAP } from "@/lib/constants";
import { buildStoryFlow, kstDate, normParty, type RawFlow } from "@/lib/story-flow";
import { outletName } from "@/lib/outlet-names";
import { cleanEasy } from "@/lib/glossary";

export { deriveGrade, storyDuration, campBalance } from "@/lib/story-format";

/**
 * 사안 조회 — 원본은 DB 다.
 *
 * 원고를 파일로 두고 사람이 쓰던 구조를 버렸다. 기사 본문(issues.summary)은 이미
 * 크롤러가 쓰는데 사안 원고만 사람에게 맡기면 기능이 멈춘다. 이제 크롤러가
 * storylines / storyline_chapters / storyline_articles 를 만들고 갱신한다.
 */

interface StoryRow {
  id: string;
  slug: string;
  title: string;
  blurb: string | null;
  lead: string[] | null;
  camp: Camp | "both" | null;
  status: "ongoing" | "closed";
  status_label: string | null;
  started_at: string | null;
  ended_at: string | null;
  outcome: { label: string; description: string } | null;
  figures: { value: string; label: string }[] | null;
  people: { name: string; role: string; chapter_positions?: number[] }[] | null;
  updated_at: string;
  flow?: RawFlow | null;
  easy?: EasyText | null;
}

const STORY_COLUMNS =
  "id, slug, title, blurb, lead, camp, status, status_label, started_at, ended_at, outcome, figures, people, updated_at";

export async function listStories(): Promise<StorylineSummary[]> {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("storylines")
    .select(STORY_COLUMNS)
    .eq("hidden", false)
    .order("updated_at", { ascending: false });

  if (error || !data) return [];

  const rows = data as StoryRow[];
  const counts = await countArticlesBySlug(rows.map((r) => r.id));
  return rows
    .map((r) => toSummary(r, counts.get(r.id) ?? { chapters: 0, articles: 0 }))
    .sort((a, b) => {
      // 진행중이 먼저. 그 안에서는 규모(근거 기사 수) 순 — 큰 사안이 위로 와야 한다.
      // 최신순으로만 두면 어제 난 단발 뉴스가 몇 년짜리 사안을 밀어낸다
      if (a.status !== b.status) return a.status === "ongoing" ? -1 : 1;
      if (b.article_count !== a.article_count) return b.article_count - a.article_count;
      return (b.started_at ?? "").localeCompare(a.started_at ?? "");
    });
}

export async function getStory(slug: string): Promise<Storyline | null> {
  const supabase = createPublicClient();
  // flow 는 033 에서 생긴 컬럼이다. 없는 DB 에서도 사안이 열리게 실패하면 빼고 다시 읽는다
  const withFlow = await supabase
    .from("storylines")
    .select(`${STORY_COLUMNS}, flow, easy`)
    .eq("slug", slug)
    .eq("hidden", false)
    .maybeSingle<StoryRow>();
  const story = withFlow.error
    ? (await supabase
        .from("storylines")
        .select(STORY_COLUMNS)
        .eq("slug", slug)
        .eq("hidden", false)
        .maybeSingle<StoryRow>()).data
    : withFlow.data;
  if (!story) return null;

  const { data: chapterRows } = await supabase
    .from("storyline_chapters")
    .select("id, position, when_label, title, body, link, link_is_causal, grade")
    .eq("storyline_id", story.id)
    .order("position");

  const chapters = chapterRows ?? [];
  const { data: articleRows } = await supabase
    .from("storyline_articles")
    .select("id, chapter_id, issue_id, score, issues(id, title, summary, published_at, source_name, source_tier, category, criminal_stage, institutional_stage, verified, source_url, cross_verified_sources, actor_name, actor_party, camp, easy)")
    .eq("storyline_id", story.id)
    .eq("hidden", false);

  const byChapter = new Map<string, StoryArticle[]>();
  for (const row of articleRows ?? []) {
    // PostgREST 는 조인 결과를 관계에 따라 객체로도 배열로도 준다
    const joined = (row as unknown as { issues?: IssueJoin | IssueJoin[] }).issues;
    const issue = Array.isArray(joined) ? joined[0] : joined;
    if (!issue || !row.chapter_id) continue;
    const list = byChapter.get(row.chapter_id) ?? [];
    list.push(toArticle(row.id, issue));
    byChapter.set(row.chapter_id, list);
  }

  const ordinal = (n: number) => "①②③④⑤⑥⑦⑧⑨⑩"[n - 1] ?? `${n}`;
  const built: StoryChapter[] = chapters.map((c, i) => ({
    id: c.id,
    ordinal: ordinal(c.position),
    when: c.when_label ?? "",
    grade: (c.grade ?? "claim") as EvidenceGrade,
    title: c.title,
    body: c.body ?? "",
    // 마지막 장에는 다음으로 잇는 줄을 두지 않는다
    link: i === chapters.length - 1 ? undefined : c.link || undefined,
    articles: (byChapter.get(c.id) ?? []).sort((a, b) =>
      a.published_at.localeCompare(b.published_at),
    ),
  }));

  return {
    ...toSummary(story, { chapters: built.length, articles: built.reduce((n, c) => n + c.articles.length, 0) }),
    lead: story.lead ?? [],
    figures: story.figures ?? [],
    people: (story.people ?? []).map((p) => ({
      name: p.name,
      role: p.role,
      chapter_ids: (p.chapter_positions ?? [])
        .map((pos) => chapters.find((c) => c.position === pos)?.id)
        .filter((v): v is string => Boolean(v)),
    })),
    chapters: built,
    flow: buildStoryFlow(story.flow ?? null, built.flatMap((c) => c.articles), story.lead ?? []),
    easy: cleanEasy(story.easy),
    disputes: [],
    next_branch: null,
    outcome: story.outcome,
    related: [],
  };
}

export async function listStorySlugs(): Promise<string[]> {
  const supabase = createPublicClient();
  const { data } = await supabase.from("storylines").select("slug").eq("hidden", false);
  return (data ?? []).map((r) => r.slug as string);
}

// ── 파생 ──

interface IssueJoin {
  id: string;
  title: string;
  summary: string | null;
  published_at: string;
  source_name: string | null;
  source_tier: number | null;
  category: string | null;
  criminal_stage: string | null;
  institutional_stage: string | null;
  verified: boolean | null;
  source_url: string | null;
  cross_verified_sources: { name: string }[] | null;
  actor_name?: string | null;
  actor_party?: string | null;
  camp?: Camp | null;
  easy?: EasyText | null;
}

function toArticle(rowId: string, issue: IssueJoin): StoryArticle {
  return {
    id: rowId,
    title: issue.title,
    // 한국 날짜로 — UTC 로 자르면 아침 기사가 전날로 보인다
    published_at: kstDate(issue.published_at),
    source_name: outletName(issue.source_name) ?? "출처 미상",
    // 내부 카테고리 키(criminal_conviction)를 그대로 노출하지 않는다
    source_kind: CATEGORY_MAP[(issue.category ?? "") as IssueCategory]?.label ?? "",
    grade: deriveGrade(issue),
    body: issue.summary ?? undefined,
    source_url: issue.source_url ?? undefined,
    issue_id: issue.id,
    cross_verified: (issue.cross_verified_sources ?? []).map((s) => outletName(s.name) ?? "").filter(Boolean),
    actor: issue.actor_name ?? undefined,
    party: normParty(issue.actor_party) || undefined,
    camp: issue.camp ?? null,
    easy: cleanEasy(issue.easy),
  };
}

function toSummary(row: StoryRow, counts: { chapters: number; articles: number }): StorylineSummary {
  return {
    slug: row.slug,
    title: row.title,
    camp: row.camp ?? "both",
    status: row.status,
    status_label: row.status_label ?? "",
    started_at: row.started_at ?? "",
    ended_at: row.ended_at,
    blurb: row.blurb ?? "",
    chapter_count: counts.chapters,
    article_count: counts.articles,
    updated_at: row.updated_at,
  };
}

/**
 * storyline_id 만 1000행씩 끊어서 전부 읽는다.
 * 한 번에 읽으면 PostgREST 기본 상한(1000행)에서 잘려, 뒤쪽 사안이 "근거 기사 0건" 으로 보였다
 * (2026-12-13: 176개 사안의 기사 수 합이 정확히 1000, 118개가 0건).
 */
async function allStorylineIds(
  table: "storyline_chapters" | "storyline_articles",
  ids: string[],
): Promise<string[]> {
  const supabase = createPublicClient();
  const PAGE = 1000;
  const out: string[] = [];
  for (let from = 0; ; from += PAGE) {
    let q = supabase.from(table).select("id, storyline_id").in("storyline_id", ids);
    if (table === "storyline_articles") q = q.eq("hidden", false);
    const { data, error } = await q.order("id").range(from, from + PAGE - 1);
    if (error || !data) return out;
    for (const r of data) out.push(r.storyline_id as string);
    if (data.length < PAGE) return out;
  }
}

async function countArticlesBySlug(ids: string[]) {
  const out = new Map<string, { chapters: number; articles: number }>();
  if (ids.length === 0) return out;
  const [chapters, articles] = await Promise.all([
    allStorylineIds("storyline_chapters", ids),
    allStorylineIds("storyline_articles", ids),
  ]);
  for (const id of ids) out.set(id, { chapters: 0, articles: 0 });
  for (const sid of chapters) { const c = out.get(sid); if (c) c.chapters += 1; }
  for (const sid of articles) { const c = out.get(sid); if (c) c.articles += 1; }
  return out;
}


/** 기사 → 그 기사가 들어 있는 사안(스토리). 기사 상세에서 "이 사건의 전체 흐름" 으로 잇는다. */
export interface IssueStoryLink {
  slug:   string;
  title:  string;
  status: "ongoing" | "closed";
  blurb:  string | null;
}

export async function getStoryForIssue(issueId: string): Promise<IssueStoryLink | null> {
  const supabase = createPublicClient();
  const { data: rows, error } = await supabase
    .from("storyline_articles")
    .select("storyline_id")
    .eq("issue_id", issueId)
    .eq("hidden", false)
    .limit(5);
  if (error || !rows?.length) return null;

  const ids = [...new Set(rows.map(r => r.storyline_id as string))];
  const { data: stories } = await supabase
    .from("storylines")
    .select("slug, title, status, blurb, updated_at")
    .in("id", ids)
    .eq("hidden", false)
    .order("updated_at", { ascending: false })
    .limit(1);
  const s = stories?.[0];
  if (!s) return null;
  return {
    slug: s.slug as string,
    title: s.title as string,
    status: s.status === "closed" ? "closed" : "ongoing",
    blurb: (s.blurb as string | null) ?? null,
  };
}

/**
 * 내려간 사안의 주소를 이어받은 사안.
 *
 * 크롤러는 사건 묶음이 바뀌면 옛 사안을 지우지 않고 내린다(hidden). 그 주소로 들어오던
 * 검색·공유 유입이 404 로 끊기지 않게, 같은 기사를 가장 많이 품은 보이는 사안으로 보낸다.
 * 겹치는 기사가 없으면 null — 억지로 아무 사안으로나 보내지 않는다.
 */
export async function findSuccessorSlug(slug: string): Promise<string | null> {
  const supabase = createPublicClient();
  const { data: gone } = await supabase
    .from("storylines")
    .select("id")
    .eq("slug", slug)
    .eq("hidden", true)
    .maybeSingle<{ id: string }>();
  if (!gone) return null;

  const { data: mine } = await supabase
    .from("storyline_articles")
    .select("issue_id")
    .eq("storyline_id", gone.id)
    .limit(500);
  const issueIds = [...new Set((mine ?? []).map((r) => r.issue_id as string))];
  if (issueIds.length === 0) return null;

  const { data: shared } = await supabase
    .from("storyline_articles")
    .select("storyline_id, storylines!inner(slug, hidden)")
    .in("issue_id", issueIds.slice(0, 200))
    .eq("hidden", false)
    .eq("storylines.hidden", false)
    .neq("storyline_id", gone.id)
    .limit(1000);

  return pickSuccessor(
    (shared ?? []).map((r) => {
      const s = r.storylines as unknown as { slug: string } | { slug: string }[] | null;
      return Array.isArray(s) ? s[0]?.slug : s?.slug;
    }),
  );
}
