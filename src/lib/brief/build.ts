/**
 * 정치 브리핑 — 키워드별로 지난 24시간 기사(이슈)를 모은다. LLM 은 쓰지 않는다 (비용 0).
 *
 * 크롤러가 이미 교차검증·요약해 둔 issues(validation_status='passed')만 쓴다. 같은 사건(event_id)이나 제목이 거의 같은 기사는
 * 하나로 합치고, 한 기사가 여러 키워드에 걸리면 먼저 걸린 키워드에만 넣는다. 사실만 옮기고 평가하지 않는다 (CLAUDE.md 원칙).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { CATEGORY_MAP, CRIMINAL_STAGE_LABEL } from "@/lib/constants";
import { plainTitle } from "@/lib/plain-title";
import type { CriminalStage, IssueCategory } from "@/types";

export const PER_KEYWORD = 5;
const KST_OFFSET_MS = 9 * 3600 * 1000;

export interface BriefRow {
  id: string;
  title: string | null;
  summary: string | null;
  actor_name: string | null;
  category: string | null;
  criminal_stage: string | null;
  coverage_count: number | null;
  source_name: string | null;
  event_id: string | null;
  published_at: string | null;
  created_at: string;
}

export interface BriefStory {
  slug: string;
  title: string;
}

export interface BriefItem {
  id: string;
  /** 이 기사를 걸리게 한 키워드 (맨 위 3건에 같이 적는다) */
  keyword: string;
  title: string;
  line: string;
  label: string | null;
  sources: number;
  sourceName: string | null;
  eventId: string | null;
  /** 같은 사건이거나 제목이 거의 같아 합친 기사 수 */
  similar: number;
  /** 0 그 밖 · 1 법안 발의·정책 기록 · 2 공식 처분·법안 통과 — 맨 위 3건 고르는 순서 (평가가 아니라 단계) */
  tier: number;
  /** 이 기사가 든 사안 (없으면 기사 화면의 앞뒤 흐름으로 잇는다) */
  story: BriefStory | null;
}

export interface BriefGroup {
  keyword: string;
  items: BriefItem[];
}

export interface Brief {
  /** KST 기준 날짜 YYYY-MM-DD (메일 제목용) */
  day: string;
  since: string;
  until: string;
  /** 맨 위 '오늘 꼭 볼 3건' — 이 기사들은 아래 키워드 묶음에서 빠진다 */
  top: BriefItem[];
  groups: BriefGroup[];
  total: number;
}

export const TOP_N = 3;
/** 기사가 이보다 적으면 맨 위 칸을 안 만든다 (아래와 똑같은 목록이 된다) */
const TOP_MIN_TOTAL = TOP_N + 1;
/** 제목 글자쌍 겹침(Dice) 이 이 값 이상이면 같은 소식으로 본다 — 12/21 실제 제목으로 맞춤: 같은 소식 0.67~0.77, 다른 소식 0.41 이하 */
export const SIMILAR_AT = 0.55;

const TIER2 = new Set(["criminal_conviction", "civil_judgment", "ethics_violation", "factcheck_false", "self_admission", "official_misconduct", "bill_committee", "bill_plenary", "bill_promulgated", "bill_enforced"]);
const TIER1 = new Set(["bill_proposed", "policy_record"]);

export function tierOf(row: Pick<BriefRow, "category" | "criminal_stage">): number {
  if (row.criminal_stage && row.criminal_stage !== "investigation") return 2;
  if (row.category && TIER2.has(row.category)) return 2;
  if (row.category && TIER1.has(row.category)) return 1;
  return 0;
}

function bigrams(title: string): Set<string> {
  const n = title.toLowerCase().replace(/[^가-힣a-z0-9]/g, "");
  const out = new Set<string>();
  for (let i = 0; i < n.length - 1; i++) out.add(n.slice(i, i + 2));
  return out;
}

/** 두 제목이 얼마나 겹치나 (0~1) */
export function titleSimilarity(a: string, b: string): number {
  const A = bigrams(a);
  const B = bigrams(b);
  if (!A.size || !B.size) return 0;
  let both = 0;
  for (const g of A) if (B.has(g)) both++;
  return (2 * both) / (A.size + B.size);
}

/** 오늘 아침 7시(KST)까지 24시간. now 가 7시 전이면 어제 7시까지 */
export function briefWindow(now: Date = new Date()): { day: string; since: Date; until: Date } {
  const kst = new Date(now.getTime() + KST_OFFSET_MS);
  const y = kst.getUTCFullYear();
  const m = kst.getUTCMonth();
  let d = kst.getUTCDate();
  if (kst.getUTCHours() < 7) d -= 1;
  const untilKst = Date.UTC(y, m, d, 7, 0, 0);
  const until = new Date(untilKst - KST_OFFSET_MS);
  const since = new Date(until.getTime() - 24 * 3600 * 1000);
  const dayKst = new Date(untilKst);
  const day = `${dayKst.getUTCFullYear()}-${String(dayKst.getUTCMonth() + 1).padStart(2, "0")}-${String(dayKst.getUTCDate()).padStart(2, "0")}`;
  return { day, since, until };
}

/** 요약의 첫 문장 (너무 길면 자른다) */
export function firstSentence(text: string | null | undefined, max = 110): string {
  if (!text) return "";
  const t = text.replace(/\s+/g, " ").trim();
  const m = t.match(/^.+?[.!?。](?=\s|$)/);
  const s = (m ? m[0] : t).trim();
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}

export function labelOf(row: Pick<BriefRow, "category" | "criminal_stage">): string | null {
  if (row.criminal_stage && row.criminal_stage in CRIMINAL_STAGE_LABEL) {
    return CRIMINAL_STAGE_LABEL[row.criminal_stage as CriminalStage];
  }
  const c = row.category ? CATEGORY_MAP[row.category as IssueCategory] : undefined;
  return c?.label ?? null;
}

/** 키워드가 이 기사에 걸리나 (DB 필터와 같은 기준을 화면 쪽에서도 다시 본다) */
export function matches(row: BriefRow, keyword: string): boolean {
  const k = keyword.toLowerCase();
  return [row.actor_name, row.title, row.summary].some((v) => (v ?? "").toLowerCase().includes(k));
}

/**
 * 키워드별 묶기 — 순수 함수라 테스트한다.
 * rowsByKeyword 는 키워드마다 DB 가 돌려준 후보 (보도 많은 순).
 * 같은 사건(event_id)이거나 제목이 거의 같은 기사는 먼저 넣은 기사 하나로 합치고 similar 를 센다.
 */
export function groupBrief(keywords: string[], rowsByKeyword: Map<string, BriefRow[]>): BriefGroup[] {
  const usedIssue = new Set<string>();
  const byEvent = new Map<string, BriefItem>();
  const kept: BriefItem[] = [];
  return keywords.map((keyword) => {
    const items: BriefItem[] = [];
    for (const row of rowsByKeyword.get(keyword) ?? []) {
      if (!matches(row, keyword)) continue;
      if (usedIssue.has(row.id)) continue;
      const title = plainTitle(row.title) || "(제목 없음)";
      const same = (row.event_id && byEvent.get(row.event_id)) || kept.find((k) => titleSimilarity(k.title, title) >= SIMILAR_AT);
      if (same) {
        usedIssue.add(row.id);
        same.similar += 1;
        continue;
      }
      // 이 키워드 칸이 찼으면 남겨 둔다 — 다음 키워드에 걸리면 거기 들어간다
      if (items.length >= PER_KEYWORD) continue;
      usedIssue.add(row.id);
      const item: BriefItem = {
        id: row.id,
        keyword,
        title,
        line: firstSentence(row.summary),
        label: labelOf(row),
        sources: Math.max(1, row.coverage_count ?? 1),
        sourceName: row.source_name,
        eventId: row.event_id,
        similar: 0,
        tier: tierOf(row),
        story: null,
      };
      items.push(item);
      kept.push(item);
      if (row.event_id) byEvent.set(row.event_id, item);
    }
    return { keyword, items };
  });
}

/**
 * 맨 위 '오늘 꼭 볼 3건': 공식 처분·법안 단계가 있는 기사 → 많이 보도된 기사 순.
 * 고른 기사는 아래 묶음에서 뺀다 (같은 기사를 두 번 읽지 않게). 기사가 적으면 안 만든다.
 */
export function pickTop(groups: BriefGroup[], n = TOP_N): { top: BriefItem[]; groups: BriefGroup[] } {
  const all = groups.flatMap((g) => g.items);
  if (all.length < Math.max(TOP_MIN_TOTAL, n + 1)) return { top: [], groups };
  const order = all.map((it, i) => ({ it, i }));
  order.sort((a, b) => b.it.tier - a.it.tier || b.it.sources - a.it.sources || b.it.similar - a.it.similar || a.i - b.i);
  const top = order.slice(0, n).map((o) => o.it);
  const ids = new Set(top.map((t) => t.id));
  return { top, groups: groups.map((g) => ({ keyword: g.keyword, items: g.items.filter((it) => !ids.has(it.id)) })) };
}

/** 기사 → 사안. 기사가 직접 들었거나 같은 사건의 기사가 든 사안 중 최근에 고친 것 (숨김 제외) */
async function attachStories(db: SupabaseClient, items: BriefItem[]): Promise<void> {
  if (!items.length) return;
  const ids = items.map((i) => i.id);
  const events = [...new Set(items.map((i) => i.eventId).filter((e): e is string => !!e))];
  const filter = events.length ? `issue_id.in.(${ids.join(",")}),event_id.in.(${events.join(",")})` : `issue_id.in.(${ids.join(",")})`;
  const { data: rows, error } = await db
    .from("storyline_articles")
    .select("storyline_id, issue_id, event_id")
    .eq("hidden", false)
    .or(filter)
    .limit(500);
  if (error || !rows?.length) return;
  const storyIds = [...new Set(rows.map((r) => r.storyline_id as string))];
  const { data: stories } = await db
    .from("storylines")
    .select("id, slug, title, updated_at")
    .in("id", storyIds)
    .eq("hidden", false);
  const byId = new Map((stories ?? []).map((s) => [s.id as string, s as { slug: string; title: string; updated_at: string }]));
  for (const it of items) {
    const cands = rows
      .filter((r) => r.issue_id === it.id || (it.eventId && r.event_id === it.eventId))
      .map((r) => byId.get(r.storyline_id as string))
      .filter((s): s is { slug: string; title: string; updated_at: string } => !!s && /^[a-z0-9-]{1,80}$/.test(s.slug));
    cands.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    if (cands[0]) it.story = { slug: cands[0].slug, title: plainTitle(cands[0].title) || cands[0].title };
  }
}

const SELECT = "id, title, summary, actor_name, category, criminal_stage, coverage_count, source_name, event_id, published_at, created_at";

/** 키워드 하나에 대한 후보. 키워드는 cleanKeyword 를 거친 값이라 필터 문법을 깨지 않는다 */
async function fetchFor(db: SupabaseClient, keyword: string, since: Date, until: Date): Promise<BriefRow[]> {
  // 값을 큰따옴표로 감싼다 — 공백·가운뎃점이 든 키워드도 or 필터 문법을 깨지 않게 (따옴표는 cleanKeyword 가 이미 뺐다)
  const q = (v: string) => `"${v}"`;
  const { data, error } = await db
    .from("issues")
    .select(SELECT)
    .eq("validation_status", "passed")
    .gte("created_at", since.toISOString())
    .lt("created_at", until.toISOString())
    .or(`actor_name.eq.${q(keyword)},title.ilike.${q(`%${keyword}%`)},summary.ilike.${q(`%${keyword}%`)}`)
    .order("coverage_count", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) {
    console.warn("[brief] fetch 실패", keyword, error.message);
    return [];
  }
  return (data ?? []) as BriefRow[];
}

export async function buildBrief(db: SupabaseClient, keywords: string[], now: Date = new Date()): Promise<Brief> {
  const { day, since, until } = briefWindow(now);
  const rows = new Map<string, BriefRow[]>();
  await Promise.all(keywords.map(async (k) => rows.set(k, await fetchFor(db, k, since, until))));
  const grouped = groupBrief(keywords, rows);
  const total = grouped.reduce((n, g) => n + g.items.length, 0);
  // 사안을 못 찾아도 메일은 나가야 한다 — 그때는 기사 화면의 앞뒤 흐름으로 잇는다
  await attachStories(db, grouped.flatMap((g) => g.items)).catch((e) => console.warn("[brief] 사안 찾기 실패", e));
  const { top, groups } = pickTop(grouped);
  return { day, since: since.toISOString(), until: until.toISOString(), top, groups, total };
}

/** 신청 화면에 보여 줄 추천 키워드: 최근 7일 많이 나온 인물 */
export async function suggestKeywords(db: SupabaseClient, limit = 12): Promise<string[]> {
  const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const { data, error } = await db
    .from("issues")
    .select("actor_name")
    .eq("validation_status", "passed")
    .gte("created_at", since)
    .not("actor_name", "is", null)
    .limit(1000);
  if (error || !data) return [];
  const counts = new Map<string, number>();
  for (const r of data as { actor_name: string | null }[]) {
    if (!r.actor_name) continue;
    counts.set(r.actor_name, (counts.get(r.actor_name) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([n]) => n);
}
