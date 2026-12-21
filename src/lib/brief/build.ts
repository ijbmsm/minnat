/**
 * 정치 브리핑 — 키워드별로 지난 24시간 기사(이슈)를 모은다. LLM 은 쓰지 않는다 (비용 0).
 *
 * 크롤러가 이미 교차검증·요약해 둔 issues(validation_status='passed')만 쓴다. 같은 사건(event_id)은 한 번만,
 * 한 기사가 여러 키워드에 걸리면 먼저 걸린 키워드에만 넣는다. 사실만 옮기고 평가하지 않는다 (CLAUDE.md 원칙).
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

export interface BriefItem {
  id: string;
  title: string;
  line: string;
  label: string | null;
  sources: number;
  sourceName: string | null;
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
  groups: BriefGroup[];
  total: number;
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
 */
export function groupBrief(keywords: string[], rowsByKeyword: Map<string, BriefRow[]>): BriefGroup[] {
  const usedIssue = new Set<string>();
  const usedEvent = new Set<string>();
  return keywords.map((keyword) => {
    const items: BriefItem[] = [];
    for (const row of rowsByKeyword.get(keyword) ?? []) {
      if (items.length >= PER_KEYWORD) break;
      if (!matches(row, keyword)) continue;
      if (usedIssue.has(row.id)) continue;
      if (row.event_id && usedEvent.has(row.event_id)) continue;
      usedIssue.add(row.id);
      if (row.event_id) usedEvent.add(row.event_id);
      items.push({
        id: row.id,
        title: plainTitle(row.title) || "(제목 없음)",
        line: firstSentence(row.summary),
        label: labelOf(row),
        sources: Math.max(1, row.coverage_count ?? 1),
        sourceName: row.source_name,
      });
    }
    return { keyword, items };
  });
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
  const groups = groupBrief(keywords, rows);
  return {
    day,
    since: since.toISOString(),
    until: until.toISOString(),
    groups,
    total: groups.reduce((n, g) => n + g.items.length, 0),
  };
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
