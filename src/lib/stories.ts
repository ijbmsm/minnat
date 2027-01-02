import { createPublicClient } from "@/lib/supabase/public";
import type {
  Camp, EasyText, EvidenceGrade, IssueCategory, Storyline, StorylineSummary, StoryChapter, StoryArticle,
} from "@/types";
import { deriveGrade, pickSuccessor } from "@/lib/story-format";
import { CATEGORY_MAP } from "@/lib/constants";
import { buildStoryFlow, kstDate, normParty, type RawFlow } from "@/lib/story-flow";
import { outletName } from "@/lib/outlet-names";
import { cleanEasy } from "@/lib/glossary";
import { mediaCoverage, type Coverage } from "@/lib/media-coverage";
import { memoTTL } from "@/lib/memo-ttl";
import { pickPersonStory, type PersonNow, type PersonStoryRow } from "@/lib/person-now";
import { throwIfDbDown } from "@/lib/db-errors";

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

/**
 * 목록 카드(toSummary)가 쓰는 칸만. lead·outcome·figures·people 은 사안 상세(getStory)만 쓴다.
 * 2026-12-27 계기판(#240): listStories 한 번에 storylines 약 433KB(압축 전). 공개 사안 215개 기준
 * 행 JSON 평균 1,163자 → 359자(−69%).
 */
export const STORY_LIST_COLUMNS = "id, slug, title, blurb, camp, status, status_label, started_at, ended_at, updated_at";

export async function listStories(): Promise<StorylineSummary[]> {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("storylines")
    .select(STORY_LIST_COLUMNS)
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
  let story: StoryRow | null = withFlow.data;
  if (withFlow.error) {
    const plain = await supabase
      .from("storylines")
      .select(STORY_COLUMNS)
      .eq("slug", slug)
      .eq("hidden", false)
      .maybeSingle<StoryRow>();
    // 두 번 다 못 읽었으면 DB 문제다 — 404(없는 사안) 대신 던져서 500 (lib/db-errors)
    throwIfDbDown(plain.error, "getStory");
    story = plain.data;
  }
  if (!story) return null;

  const { data: chapterRows, error: chapterError } = await supabase
    .from("storyline_chapters")
    .select("id, position, when_label, title, body, link, link_is_causal, grade")
    .eq("storyline_id", story.id)
    .order("position");
  // 장을 못 읽으면 '근거 기사 0건'으로 보여 noindex 가 붙는다 — 그러지 않게 던진다
  throwIfDbDown(chapterError, "getStory chapters");

  const chapters = chapterRows ?? [];
  const { data: articleRows, error: articleError } = await supabase
    .from("storyline_articles")
    .select("id, chapter_id, issue_id, score, issues(id, title, summary, published_at, source_name, source_tier, category, criminal_stage, institutional_stage, verified, source_url, cross_verified_sources, actor_name, actor_party, camp, easy)")
    .eq("storyline_id", story.id)
    .eq("hidden", false);
  throwIfDbDown(articleError, "getStory articles");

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

/**
 * 진행 중인 사안 중 근거 기사가 가장 많은 n개의 이름과 주소만 — 404 화면의 추천용.
 * listStories() 는 사안 214개 전부(약 110KB)와 숫자를 받는다. 여기선 기사 수 상위 30개의 숫자(뷰 066)와
 * 그 30개의 slug·title 만 받는다(수 KB). 순서는 listStories 의 진행 중 사안과 같다(기사 수, 같으면 시작일).
 * 뷰가 없거나 30개 안에 진행 중이 n개 안 되면 listStories 로 돌아간다.
 */
export async function listTopOngoingStories(n = 3): Promise<{ slug: string; title: string }[]> {
  const supabase = createPublicClient();
  const { data: top, error } = await supabase
    .from("storyline_counts")
    .select("storyline_id, articles")
    .order("articles", { ascending: false })
    .limit(30);
  if (!error && top && top.length > 0) {
    const counts = new Map((top as { storyline_id: string; articles: number }[]).map((r) => [r.storyline_id, Number(r.articles) || 0]));
    const { data: rows } = await supabase
      .from("storylines")
      .select("id, slug, title, started_at")
      .in("id", [...counts.keys()])
      .eq("hidden", false)
      .eq("status", "ongoing");
    const picked = ((rows ?? []) as { id: string; slug: string; title: string; started_at: string | null }[])
      .sort((a, b) => (counts.get(b.id)! - counts.get(a.id)!) || (b.started_at ?? "").localeCompare(a.started_at ?? ""))
      .slice(0, n)
      .map(({ slug, title }) => ({ slug, title }));
    if (picked.length >= n) return picked;
  }
  const all = await listStories();
  return all.filter((s) => s.status === "ongoing").slice(0, n).map((s) => ({ slug: s.slug, title: s.title }));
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
    // 세기만 하므로 storyline_id 만 받는다 (id 까지 받으면 행마다 uuid 36자가 더 온다).
    // 1000행씩 끊을 때 순서가 흔들리지 않게 id 로 정렬은 한다
    let q = supabase.from(table).select("storyline_id").in("storyline_id", ids);
    if (table === "storyline_articles") q = q.eq("hidden", false);
    const { data, error } = await q.order("id").range(from, from + PAGE - 1);
    if (error || !data) return out;
    for (const r of data) out.push(r.storyline_id as string);
    if (data.length < PAGE) return out;
  }
}

/**
 * 066 의 storyline_counts 뷰에서 숫자만 받는다 — 사안 한 줄에 숫자 둘.
 * 예전 방식(allStorylineIds)은 기사·장 행을 전부(3,870행, 12-28) 받아 앱에서 셌다.
 * 뷰가 없거나 읽기에 실패하면 null 을 돌려 예전 방식으로 센다(마이그레이션 전 미리보기 등).
 */
export async function countsFromView(ids: string[]): Promise<Map<string, { chapters: number; articles: number }> | null> {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("storyline_counts")
    .select("storyline_id, chapters, articles")
    .in("storyline_id", ids)
    .limit(Math.max(ids.length, 1));
  if (error || !data) return null;
  const out = new Map<string, { chapters: number; articles: number }>();
  for (const id of ids) out.set(id, { chapters: 0, articles: 0 });
  for (const r of data as { storyline_id: string; chapters: number; articles: number }[]) {
    if (out.has(r.storyline_id)) out.set(r.storyline_id, { chapters: Number(r.chapters) || 0, articles: Number(r.articles) || 0 });
  }
  return out;
}

async function countArticlesBySlug(ids: string[]) {
  if (ids.length > 0) {
    const viaView = await countsFromView(ids);
    if (viaView) return viaView;
  }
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
  /** 사안 상태 한 줄 ("진행 중", "1심 선고" 등). 없으면 null */
  status_label?: string | null;
  /** 사안에 든 기사 중 이 기사보다 늦게 나온 것, 최신순 (opts.after 를 줄 때만 채운다) */
  later?: { id: string; title: string; published_at: string }[];
}

/** 기사 화면 '그 뒤' 칸에 쓰는 사안 속 이후 기사 수 */
const STORY_LATER_ROWS = 3;

export async function getStoryForIssue(
  issueId: string,
  opts: { after?: string } = {},
): Promise<IssueStoryLink | null> {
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
    .select("id, slug, title, status, status_label, blurb, updated_at")
    .in("id", ids)
    .eq("hidden", false)
    .order("updated_at", { ascending: false })
    .limit(1);
  const s = stories?.[0];
  if (!s) return null;
  const link: IssueStoryLink = {
    slug: s.slug as string,
    title: s.title as string,
    status: s.status === "closed" ? "closed" : "ongoing",
    blurb: (s.blurb as string | null) ?? null,
    status_label: (s.status_label as string | null) ?? null,
  };
  if (opts.after) {
    // 검색으로 옛 기사에 들어온 사람에게 "그 뒤" 를 보여 주려는 것 — 실패해도 기사는 열려야 한다
    const { data: arts } = await supabase
      .from("storyline_articles")
      .select("issue_id, issues!inner(id, title, published_at)")
      .eq("storyline_id", s.id as string)
      .eq("hidden", false)
      .not("chapter_id", "is", null)
      .gt("issues.published_at", opts.after)
      .limit(500);
    const seen = new Set<string>([issueId]);
    const later: { id: string; title: string; published_at: string }[] = [];
    for (const row of (arts ?? []) as unknown as { issues?: IssueLite | IssueLite[] }[]) {
      const it = Array.isArray(row.issues) ? row.issues[0] : row.issues;
      if (!it || seen.has(it.id)) continue;
      seen.add(it.id);
      later.push({ id: it.id, title: it.title, published_at: it.published_at });
    }
    later.sort((a, b) => b.published_at.localeCompare(a.published_at));
    link.later = later.slice(0, STORY_LATER_ROWS);
  }
  return link;
}

interface IssueLite { id: string; title: string; published_at: string }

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

/**
 * 한쪽 성향 매체만 다룬 사안 (2026-12-19 요청, Ground News 의 Blindspot 과 같은 생각).
 * 사안 화면의 '다룬 매체' 막대와 같은 기준으로 센다: 숨긴 기사·장 밖 기사·흐름에서 주제 밖으로 뺀 기사는 빼고,
 * 같은 기사는 한 번만, 매체 이름은 outletName 으로 맞춘 뒤 mediaCoverage 로.
 */
export interface OneSidedStory {
  story: StorylineSummary;
  coverage: Coverage;
}

export async function listOneSidedStories(): Promise<OneSidedStory[]> {
  const supabase = createPublicClient();
  const [stories, offRes] = await Promise.all([
    listStories(),
    supabase.from("storylines").select("id, slug, off_topic:flow->off_topic").eq("hidden", false),
  ]);
  const offBy = new Map<string, Set<string>>();
  const idBySlug = new Map<string, string>();
  for (const r of (offRes.data ?? []) as { id: string; slug: string; off_topic: unknown }[]) {
    offBy.set(r.id, new Set(Array.isArray(r.off_topic) ? r.off_topic.map(String) : []));
    idBySlug.set(r.slug, r.id);
  }

  const PAGE = 1000;
  const byStory = new Map<string, { id: string; source_name: string }[]>();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("storyline_articles")
      .select("id, storyline_id, issue_id, chapter_id, issues(source_name)")
      .eq("hidden", false)
      .not("chapter_id", "is", null)
      .order("id")
      .range(from, from + PAGE - 1);
    if (error || !data) break;
    for (const row of data as unknown as {
      id: string; storyline_id: string; issue_id: string | null;
      issues?: { source_name: string | null } | { source_name: string | null }[];
    }[]) {
      const joined = Array.isArray(row.issues) ? row.issues[0] : row.issues;
      const key = row.issue_id ?? row.id;
      if (offBy.get(row.storyline_id)?.has(key)) continue;
      const list = byStory.get(row.storyline_id) ?? [];
      list.push({ id: key, source_name: outletName(joined?.source_name ?? null) ?? "" });
      byStory.set(row.storyline_id, list);
    }
    if (data.length < PAGE) break;
  }

  const out: OneSidedStory[] = [];
  for (const s of stories) {
    const id = idBySlug.get(s.slug);
    const c = id ? mediaCoverage(byStory.get(id) ?? []) : null;
    if (c?.missing) out.push({ story: s, coverage: c });
  }
  return out;
}

/**
 * 이어 보던 사안의 지금 상태 (2026-12-20) — 로그인 없이 "지난번 본 뒤 새 기사 N건" 을 보여 주려고.
 * 기사 수는 storyline_articles(숨김 제외) 를 센 값 하나로만 비교한다(lib/story-memory).
 * 내려간(hidden) 사안·없는 slug 는 결과에서 빠진다.
 */
export interface StoryUpdate {
  slug: string;
  title: string;
  status: "ongoing" | "closed";
  status_label: string;
  article_count: number;
  latest: { title: string; date: string } | null;
}

export async function getStoryUpdates(slugs: string[]): Promise<StoryUpdate[]> {
  const list = [...new Set(slugs)].slice(0, 12);
  if (list.length === 0) return [];
  const supabase = createPublicClient();
  const { data: found, error } = await supabase
    .from("storylines")
    .select("id, slug, title, status, status_label")
    .in("slug", list)
    .eq("hidden", false);
  if (error) return [];
  // 이 기기에 남은 옛 주소(별칭)도 지금 사안으로 읽는다 — 응답의 slug 는 요청한 그대로 둔다
  const rows = [...(found ?? [])];
  const missing = list.filter((s) => !rows.some((r) => r.slug === s));
  if (missing.length > 0) {
    const { data: al } = await supabase
      .from("storyline_slug_aliases")
      .select("alias, storylines!inner(id, slug, title, status, status_label, hidden)")
      .in("alias", missing);
    for (const a of (al ?? []) as unknown as { alias: string; storylines: { id: string; title: string; status: string; status_label: string | null; hidden: boolean } }[]) {
      const st = Array.isArray(a.storylines) ? a.storylines[0] : a.storylines;
      if (st && !st.hidden) rows.push({ ...st, slug: a.alias });
    }
  }
  if (!rows.length) return [];

  const ids = rows.map((r) => r.id as string);
  const counts = new Map<string, number>();
  const latest = new Map<string, { title: string; at: string }>();
  const PAGE = 1000;
  for (let from = 0; ; from += PAGE) {
    const { data, error: e } = await supabase
      .from("storyline_articles")
      .select("id, storyline_id, issues(title, published_at)")
      .in("storyline_id", ids)
      .eq("hidden", false)
      .order("id")
      .range(from, from + PAGE - 1);
    if (e || !data) break;
    for (const r of data) {
      const sid = r.storyline_id as string;
      counts.set(sid, (counts.get(sid) ?? 0) + 1);
      const iss = r.issues as unknown as { title: string; published_at: string } | { title: string; published_at: string }[] | null;
      const one = Array.isArray(iss) ? iss[0] : iss;
      if (one?.published_at) {
        const cur = latest.get(sid);
        if (!cur || one.published_at > cur.at) latest.set(sid, { title: one.title, at: one.published_at });
      }
    }
    if (data.length < PAGE) break;
  }

  // 요청한 순서대로
  const bySlug = new Map(rows.map((r) => [r.slug as string, r]));
  const out: StoryUpdate[] = [];
  for (const slug of list) {
    const r = bySlug.get(slug);
    if (!r) continue;
    const id = r.id as string;
    const l = latest.get(id);
    out.push({
      slug,
      title: r.title as string,
      status: r.status === "closed" ? "closed" : "ongoing",
      status_label: (r.status_label as string | null) ?? "",
      article_count: counts.get(id) ?? 0,
      latest: l ? { title: l.title, date: kstDate(l.at) } : null,
    });
  }
  return out;
}


/**
 * 옛 기사 화면의 '지금은' — 제목에 나온 사람이 주인공인 진행 중 사안 (lib/person-now).
 * 실패해도 기사는 열려야 하므로 null.
 */
/**
 * 진행 중 사안 전체(people·쉬운 풀이 포함, 약 0.24MB)는 사람과 상관없이 같다. 오래된 기사 화면마다 받아
 * Supabase 전송량이 컸다 (2026-12-23) — 한 서버에서 1시간에 한 번만 읽고, 사람 고르기는 그 목록에서 한다.
 */
const ongoingStoryRows = memoTTL<PersonStoryRow[]>(async () => {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("storylines")
    .select("slug, title, status, updated_at, people, easy")
    .eq("hidden", false)
    .eq("status", "ongoing")
    .order("updated_at", { ascending: false })
    .limit(300);
  if (error || !data) return null;
  return (data as { slug: string; title: string; status: string; updated_at: string; people: { name: string }[] | null; easy: unknown }[])
    .map((r) => ({ ...r, one_line: cleanEasy(r.easy)?.one_line ?? null }));
}, 60 * 60 * 1000);

export async function getPersonNowStory(
  issue: { title: string; actor_name: string | null; published_at: string },
  exclude?: string | null,
): Promise<PersonNow | null> {
  const rows = await ongoingStoryRows();
  if (!rows) return null;
  return pickPersonStory(rows, issue, exclude);
}


/**
 * 옛 사안 주소(별칭) → 지금 주소 (supabase/054). 크롤러가 같은 사안을 다른 일로 다시 쓰면서 주소만 남았던 것을
 * 고칠 때 옛 주소를 별칭으로 남긴다. 테이블이 없거나 실패하면 null — 원래대로 404/후계 사안 찾기로 간다.
 */
export async function resolveStoryAlias(slug: string): Promise<string | null> {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("storyline_slug_aliases")
    .select("storylines!inner(slug, hidden)")
    .eq("alias", slug)
    .maybeSingle();
  if (error || !data) return null;
  const s = (data as unknown as { storylines: { slug: string; hidden: boolean } | { slug: string; hidden: boolean }[] }).storylines;
  const one = Array.isArray(s) ? s[0] : s;
  return one && !one.hidden ? one.slug : null;
}
