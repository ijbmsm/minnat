import { createPublicClient } from "@/lib/supabase/public";
import { outletName } from "@/lib/outlet-names";
import { buildStoryFlow, kstDate, type RawFlow } from "@/lib/story-flow";
import type { StoryArticle, Storyline } from "@/types";

/**
 * 큰 이슈 — 정치가 아니어도 크게 보도된 일 (크롤러 big_stories.py 가 고른다).
 *
 * "크다" 는 느낌이 아니라 잰 값이다: 최근 7일 기사 수 · 주요 매체 수 · 주요 매체가 보도한 날 수.
 * 그 값(evidence)을 화면에 그대로 보여 준다. 읽기 화면은 정치 사안과 같은 흐름 화면을 쓴다.
 */

export interface BigEvidence {
  articles?: number;
  outlets?: number;
  major_articles?: number;
  major_outlets?: number;
  active_days?: number;
  first?: string;
  last?: string;
  window_days?: number;
}

export interface BigStorySummary {
  slug: string;
  title: string;
  category: string;
  blurb: string;
  status: "ongoing" | "closed";
  started_at: string;
  last_seen_at: string;
  evidence: BigEvidence;
  updated_at?: string;
}

interface BigRow {
  id: string;
  slug: string;
  title: string;
  category: string;
  blurb: string | null;
  status: string;
  started_at: string | null;
  last_seen_at: string | null;
  evidence: BigEvidence | null;
  flow: RawFlow | null;
  updated_at: string | null;
}

const LIST_COLUMNS = "slug, title, category, blurb, status, started_at, last_seen_at, evidence, updated_at";

function toSummary(r: Omit<BigRow, "id" | "flow">): BigStorySummary {
  return {
    slug: r.slug,
    title: r.title,
    category: r.category,
    blurb: r.blurb ?? "",
    status: r.status === "closed" ? "closed" : "ongoing",
    started_at: r.started_at ?? "",
    last_seen_at: r.last_seen_at ?? "",
    evidence: r.evidence ?? {},
    updated_at: r.updated_at ?? undefined,
  };
}

/** 보이는 큰 이슈 — 진행중 먼저, 그다음 최근 보도순. 흐름이 없는 것은 아직 싣지 않는다 */
export async function listBigStories(limit = 60): Promise<BigStorySummary[]> {
  const { data, error } = await createPublicClient()
    .from("big_stories")
    .select(LIST_COLUMNS)
    .eq("hidden", false)
    .not("flow", "is", null)
    .order("last_seen_at", { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  const rows = (data as Omit<BigRow, "id" | "flow">[]).map(toSummary);
  return rows.sort((a, b) =>
    (a.status === b.status ? 0 : a.status === "ongoing" ? -1 : 1) || b.last_seen_at.localeCompare(a.last_seen_at));
}

/** "최근 7일 주요 언론 34곳이 5일에 걸쳐 보도했습니다" */
export function evidenceLine(ev: BigEvidence): string {
  if (!ev.articles) return "";
  const parts = [`${ev.window_days ?? 7}일간 기사 ${ev.articles.toLocaleString()}건`];
  if (ev.major_outlets) parts.push(`주요 언론 ${ev.major_outlets}곳`);
  if (ev.active_days) parts.push(`${ev.active_days}일에 걸쳐 보도`);
  return `큰 이슈로 고른 근거: ${parts.join(" · ")}`;
}

export async function getBigStory(slug: string): Promise<{ story: Storyline; summary: BigStorySummary } | null> {
  const supabase = createPublicClient();
  const { data: row } = await supabase
    .from("big_stories")
    .select(`id, flow, ${LIST_COLUMNS}`)
    .eq("slug", slug)
    .eq("hidden", false)
    .maybeSingle<BigRow>();
  if (!row) return null;

  const { data: arts } = await supabase
    .from("big_story_articles")
    .select("id, url, title, outlet, published_at")
    .eq("story_id", row.id)
    .order("published_at")
    .limit(1000);

  const articles: StoryArticle[] = (arts ?? []).map((a) => ({
    id: a.id as string,
    title: a.title as string,
    published_at: kstDate(a.published_at as string),
    source_name: outletName(a.outlet as string) ?? (a.outlet as string) ?? "",
    source_kind: "보도",
    grade: "claim",
    source_url: a.url as string,
  }));

  const summary = toSummary(row);
  const flow = buildStoryFlow(row.flow, articles, row.blurb ? [row.blurb] : []);
  const story: Storyline = {
    slug: row.slug,
    title: row.title,
    camp: "both",
    status: summary.status,
    status_label: row.category,
    started_at: summary.started_at || flow.stats.first,
    ended_at: summary.status === "closed" ? summary.last_seen_at : null,
    blurb: row.blurb ?? "",
    updated_at: row.updated_at ?? undefined,
    lead: row.blurb ? [row.blurb] : [],
    figures: [],
    people: [],
    chapters: [],
    disputes: [],
    related: [],
    flow,
  };
  return { story, summary };
}

/** 큰 이슈 기준 (크롤러 big_stories.py is_big 과 같은 값) */
export const BIG_RULE = { articles: 60, majorArticles: 30, outlets: 15, majorOutlets: 10, days: 2 } as const;

export interface NearBigStory {
  title: string;
  category: string;
  evidence: BigEvidence;
  /** 아직 못 채운 기준 — 사람이 읽는 말 */
  missing: string[];
}

export function missingCriteria(ev: BigEvidence): string[] {
  const out: string[] = [];
  const days = ev.active_days ?? 0;
  if (days < BIG_RULE.days) out.push(`주요 언론이 다룬 날 ${BIG_RULE.days - days}일 더`);
  const a = ev.articles ?? 0;
  if (a < BIG_RULE.articles) out.push(`기사 ${BIG_RULE.articles - a}건 더`);
  const mo = ev.major_outlets ?? 0;
  if (mo < BIG_RULE.majorOutlets) out.push(`주요 언론 ${BIG_RULE.majorOutlets - mo}곳 더`);
  const ma = ev.major_articles ?? 0;
  if (!out.length && ma < BIG_RULE.majorArticles) out.push(`주요 언론 기사 ${BIG_RULE.majorArticles - ma}건 더`);
  const o = ev.outlets ?? 0;
  if (!out.length && o < BIG_RULE.outlets) out.push(`언론 ${BIG_RULE.outlets - o}곳 더`);
  return out;
}

/**
 * 기준에 가까운 후보 — 큰 이슈가 하나도 없을 때 빈 화면 대신 보여 준다.
 * 크롤러가 잰 뒤 작다고 숨긴 행(hidden_reason=small) 중 최근 3일 안에 잰 것. 숨긴 행이라 서버 전용 클라이언트로 읽는다.
 */
export async function listNearBigStories(limit = 5): Promise<NearBigStory[]> {
  try {
    const { createServiceClient } = await import("@/lib/supabase/service");
    const since = new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString();
    const { data, error } = await createServiceClient()
      .from("big_stories")
      .select("title, category, evidence, updated_at")
      .eq("hidden", true)
      .eq("hidden_reason", "small")
      .gte("updated_at", since)
      .not("evidence", "is", null)
      .limit(50);
    if (error || !data) return [];
    return (data as { title: string; category: string | null; evidence: BigEvidence | null }[])
      .filter((r) => r.title?.trim() && r.evidence && (r.evidence.articles ?? 0) > 0)
      .map((r) => ({ title: r.title.trim(), category: r.category ?? "", evidence: r.evidence!, missing: missingCriteria(r.evidence!) }))
      .filter((r) => r.missing.length > 0)
      .sort((x, y) => (y.evidence.articles ?? 0) - (x.evidence.articles ?? 0))
      .slice(0, limit);
  } catch {
    return [];
  }
}
