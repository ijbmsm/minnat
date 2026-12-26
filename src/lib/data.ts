import { cache } from "react";
import { partyLabel } from "@/lib/party-label";
import { createPublicClient } from "@/lib/supabase/public";
import { queryWithRetry } from "@/lib/db-retry";
import { SCORED_CATEGORIES } from "@/lib/constants";
import { memoTTL } from "@/lib/memo-ttl";
import { relateIssues, mergeJudged, queryTerms, REL_DEFAULTS, type Relation, type JudgedRow } from "@/lib/relations";
import type { BoardCase } from "@/lib/camp-board";
import type { Issue, IssueEvent, MemberIssue, Politician, ScoreSnapshot, PresidentProfile, PresidentFull, PresidentPromise, PromiseNews, CreditEvent, SimilarCase, Camp } from "@/types";
import { throwIfDbDown } from "@/lib/db-errors";

/**
 * 목록용 issues 칸 — 상세 화면만 쓰는 무거운 칸을 뺀다.
 * 2026-12-24 실측: 행 평균 2,309바이트 중 ai_analysis 가 985바이트(43%). ai_analysis 는
 * issue-detail-page(getIssueById) 만 읽고, validation_*·verification_note·prompt_hash·
 * analyzer_version·raw_article_id·model 은 화면 어디에서도 안 읽는다.
 * 빠진 칸은 null 로 채워 Issue 모양을 지킨다(목록 화면이 우연히 읽어도 '없음'으로 보이게).
 */
export const ISSUE_LIST_COLUMNS =
  "id, title, summary, category, camp, politician_id, severity, impact_scope, source_tier, source_url, source_name, raw_score, weighted_score, published_at, created_at, verified, cross_verified_sources, actor_name, actor_party, trust_level, criminal_stage, coverage_count, headline_days, is_archive, position_weight, event_id, institutional_stage, easy";

function asListIssues(rows: unknown[] | null): Issue[] {
  return (rows ?? []).map((r) => ({ ai_analysis: null, verification_note: null, ...(r as object) })) as Issue[];
}

export async function getIssues(options?: {
  camp?: string;
  category?: string;
  limit?: number;
  /** "list" 면 ISSUE_LIST_COLUMNS 만 받는다. 공개 /api/issues 는 지금처럼 전체를 준다 */
  columns?: "all" | "list";
}): Promise<Issue[]> {
  const supabase = createPublicClient();
  let query = supabase
    .from("issues")
    .select(options?.columns === "list" ? ISSUE_LIST_COLUMNS : "*")
    .order("published_at", { ascending: false });

  if (options?.camp) {
    query = query.eq("camp", options.camp);
  }
  if (options?.category) {
    query = query.eq("category", options.category);
  }
  if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;
  if (error) {
    console.error("[data] getIssues error:", error.message);
    return [];
  }
  return options?.columns === "list" ? asListIssues(data) : (data as unknown as Issue[]);
}

/**
 * 한 번의 렌더 안에서 같은 id 를 다시 묻지 않는다. 사건 페이지는 generateMetadata 와
 * 본문이 둘 다 이걸 부르는데, 공용 클라이언트에 시간제한 signal 을 달고 나서(#175)
 * fetch 메모이제이션이 확실하지 않다. 크롤러가 새 페이지를 몰아 열 때 DB 요청을 줄인다.
 */
export const getIssueById = cache(async (id: string): Promise<Issue | null> => {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("issues")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    console.error("[data] getIssueById error:", error.message);
    // 없는 기록만 404. DB 가 막힌 거면 던져서 500 — 검색엔진이 페이지를 지우지 않게 (lib/db-errors)
    throwIfDbDown(error, "getIssueById");
    return null;
  }
  return data as Issue;
});

export async function getPoliticians(activeOnly = true): Promise<Politician[]> {
  const supabase = createPublicClient();
  let query = supabase
    .from("politicians")
    .select("*, party:parties(*)")
    .order("name");

  if (activeOnly) {
    query = query.eq("active", true);
  }

  const { data, error } = await query;

  if (error) {
    console.error("[data] getPoliticians error:", error.message);
    return [];
  }
  return data as Politician[];
}

/** getIssueById 와 같은 이유로 렌더 한 번에 한 번만 묻는다. */
export const getPoliticianById = cache(async (id: string): Promise<Politician | null> => {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("politicians")
    .select("*, party:parties(*)")
    .eq("id", id)
    .single();

  if (error) {
    console.error("[data] getPoliticianById error:", error.message);
    throwIfDbDown(error, "getPoliticianById");
    return null;
  }
  return data as Politician;
});

/**
 * 사건(event)에 묶이지 않은 기록만 가져온다. 인물 페이지는 이것만 쓴다.
 * 예전엔 그 인물의 기록을 전부(이재명 2,115건, 약 4.8MB) 받아 화면에서 걸렀다.
 * 전체 6,484건 중 묶이지 않은 건 301건뿐이라, DB 에서 거르면 전송량이 95% 가량 준다
 * (2026-12-23 Supabase 무료 전송량 초과로 사이트가 막힌 뒤).
 */
export async function getIssuesByPolitician(name: string): Promise<Issue[]> {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("issues")
    .select(ISSUE_LIST_COLUMNS)
    .eq("actor_name", name)
    .is("event_id", null)
    .order("published_at", { ascending: false });

  if (error) {
    console.error("[data] getIssuesByPolitician error:", error.message);
    return [];
  }
  return asListIssues(data);
}

/** 이 정치인 이름으로 잡힌 이슈 수 — 행은 받지 않는다 (메타데이터·색인 여부 판단용) */
export async function countIssuesByPolitician(name: string): Promise<number> {
  const supabase = createPublicClient();
  const { count, error } = await supabase
    .from("issues")
    .select("id", { count: "exact", head: true })
    .eq("actor_name", name);
  if (error) {
    console.error("[data] countIssuesByPolitician error:", error.message);
    return -1;
  }
  return count ?? 0;
}

// ── Event 조회 ──

const MEMBER_ISSUE_COLUMNS = "id, title, summary, camp, published_at, source_name";

const EVENT_SELECT_COLUMNS = "id, representative_issue_id, actor_name, category, camp, issue_count, coverage_count, headline_days, media_diversity_score, trust_level, verified, weighted_score, cross_verified_sources, first_reported_at, last_reported_at, criminal_stage, position_weight, source_tier, summary, is_active, created_at";

export async function getEvents(options?: {
  camp?: string;
  category?: string;
  limit?: number;
}): Promise<IssueEvent[]> {
  const supabase = createPublicClient();
  let query = supabase
    .from("issue_clusters")
    .select(EVENT_SELECT_COLUMNS)
    .order("last_reported_at", { ascending: false });

  if (options?.camp) {
    query = query.eq("camp", options.camp);
  }
  if (options?.category) {
    query = query.eq("category", options.category);
  }
  if (options?.limit) {
    query = query.limit(options.limit);
  }

  // 실패하면 빈 목록 대신 던진다 — ISR 이 빈 화면을 캐시하지 않고 직전 화면을 유지하게
  const data = await queryWithRetry("getEvents", () => query);
  return (data ?? []) as IssueEvent[];
}

/**
 * 점수가 붙는 분류(공식 처분)만 전부. 진영별 처분 비율은 이걸로 센다.
 *
 * getEvents({ limit: 1000 }) 로 세면 보도 모음·법안 같은 점수 없는 기록 2천여 건에 밀려
 * 최근 두 달 치만 남는다 — 1년·5년·역대 탭이 사실상 같은 숫자를 보였다 (2026-12-16).
 */
export async function getScoredEvents(): Promise<IssueEvent[]> {
  const supabase = createPublicClient();
  const scored = SCORED_CATEGORIES.map((c) => c.key);
  const PAGE = 1000;
  const out: IssueEvent[] = [];
  for (let from = 0; from < 20_000; from += PAGE) {
    const data = await queryWithRetry("getScoredEvents", () =>
      supabase
        .from("issue_clusters")
        .select(EVENT_SELECT_COLUMNS)
        .in("category", scored)
        .order("last_reported_at", { ascending: false })
        .order("id", { ascending: true })
        .range(from, from + PAGE - 1),
    );
    const rows = (data ?? []) as IssueEvent[];
    out.push(...rows);
    if (rows.length < PAGE) break;
  }
  return out;
}

/** 진영별 처분 판 — 화면이 쓰는 채점판(scoring_versions.activated_at)의 포함된 사건. 048-board-cases.sql */
export async function getBoardCases(): Promise<BoardCase[]> {
  const supabase = createPublicClient();
  const data = await queryWithRetry("getBoardCases", () =>
    supabase
      .from("board_cases")
      .select("case_id, camp, state, tier, pardoned, decided_on, date_quality, person_name, charge_label, issue_id")
      .order("case_id", { ascending: true })
      .limit(5000),
  );
  return (data ?? []) as BoardCase[];
}

export async function getEventById(id: string): Promise<IssueEvent | null> {
  const supabase = createPublicClient();

  // event 조회 (embedding 제외 — 1536차원 벡터는 프론트에서 불필요)
  const { data: event, error } = await supabase
    .from("issue_clusters")
    .select(EVENT_SELECT_COLUMNS)
    .eq("id", id)
    .single();

  if (error || !event) {
    console.error("[data] getEventById error:", error?.message);
    return null;
  }

  // member issues 조회
  const { data: links } = await supabase
    .from("cluster_issues")
    .select("issue_id")
    .eq("cluster_id", id);

  const issueIds = links?.map((l) => l.issue_id) ?? [];
  let memberIssues: MemberIssue[] = [];

  if (issueIds.length > 0) {
    // 타임라인에 쓰는 6개 컬럼만. select("*") 였을 때 378건짜리 사건은 상세 페이지 하나가 1.2MB 였다
    const { data: issues } = await supabase
      .from("issues")
      .select(MEMBER_ISSUE_COLUMNS)
      .in("id", issueIds)
      .order("published_at", { ascending: true });
    memberIssues = (issues ?? []) as MemberIssue[];
  }

  // next_branch (021) 는 따로 가져온다 — EVENT_SELECT_COLUMNS 에 넣으면
  // 마이그레이션 전 환경에서 event 조회 전체가 400 으로 죽는다.
  const nextBranch = await getNextBranch(supabase, id);

  return {
    ...event,
    ...(nextBranch ? { next_branch: nextBranch } : {}),
    member_issues: memberIssues,
  } as IssueEvent;
}

/** 021 미적용 환경에서는 조용히 null. 컬럼이 생기면 자동으로 살아난다. */
async function getNextBranch(
  supabase: ReturnType<typeof createPublicClient>,
  eventId: string,
): Promise<IssueEvent["next_branch"] | null> {
  try {
    const { data, error } = await supabase
      .from("issue_clusters")
      .select("next_branch")
      .eq("id", eventId)
      .maybeSingle<{ next_branch: IssueEvent["next_branch"] }>();
    if (error || !data?.next_branch) return null;
    return data.next_branch;
  } catch {
    return null;
  }
}

/** 이슈 상세에서 타임라인을 지금 기사 앞뒤로 몇 건씩만 싣는다 — 나머지는 "전체 보기" 가 /api/events/[id] 로 받는다 */
const MEMBER_WINDOW = 5;

function windowMembers(event: IssueEvent, currentId: string): IssueEvent {
  const all = event.member_issues ?? [];
  if (all.length <= MEMBER_WINDOW * 2 + 1) return event;
  const at = Math.max(0, all.findIndex((m) => m.id === currentId));
  const start = Math.max(0, Math.min(at - MEMBER_WINDOW, all.length - (MEMBER_WINDOW * 2 + 1)));
  return {
    ...event,
    member_issues: all.slice(start, start + MEMBER_WINDOW * 2 + 1),
    member_total: all.length,
    member_offset: start,
  };
}

export async function getEventByIssueId(issueId: string): Promise<IssueEvent | null> {
  const supabase = createPublicClient();

  // issue의 event_id 조회
  const { data: issue } = await supabase
    .from("issues")
    .select("event_id")
    .eq("id", issueId)
    .single();

  if (!issue?.event_id) return null;
  const event = await getEventById(issue.event_id);
  return event ? windowMembers(event, issueId) : null;
}

export async function getEventsByPolitician(name: string): Promise<IssueEvent[]> {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("issue_clusters")
    .select(EVENT_SELECT_COLUMNS)
    .eq("actor_name", name)
    .order("last_reported_at", { ascending: false });

  if (error) {
    console.error("[data] getEventsByPolitician error:", error.message);
    return [];
  }
  return (data ?? []) as IssueEvent[];
}

// ── 감경 이벤트 ──

export async function getCreditsForEvent(eventId: string): Promise<CreditEvent[]> {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("credit_events")
    .select("*")
    .eq("event_id", eventId)
    .eq("verified", true)
    .order("effective_date", { ascending: false });

  if (error) {
    console.error("[data] getCreditsForEvent error:", error.message);
    return [];
  }
  return (data ?? []) as CreditEvent[];
}

export async function getCreditsByActor(actorName: string): Promise<CreditEvent[]> {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("credit_events")
    .select("*")
    .eq("actor_name", actorName)
    .eq("verified", true)
    .order("effective_date", { ascending: false });

  if (error) {
    console.error("[data] getCreditsByActor error:", error.message);
    return [];
  }
  return (data ?? []) as CreditEvent[];
}

// ── 유사 사례 ──

export async function getSimilarEvents(eventId: string): Promise<SimilarCase[]> {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .rpc("match_similar_events", {
      query_event_id: eventId,
      // 같은 사람·같은 단계를 먼저 고르려고 후보를 넉넉히 받는다 (similar-rank.ts)
      match_count: 10,
      // 임베딩이 로컬 mpnet 으로 바뀌며(034) 바닥 유사도가 높아졌다. 관련 없는 사건 쌍의
      // 중앙값이 0.44~0.52 라 예전 0.5 로는 아무거나 걸린다. 0.65 ≈ 다른 사건 p90.
      similarity_threshold: 0.65,
    });

  if (error) {
    console.error("[data] getSimilarEvents error:", error.message);
    return [];
  }
  return (data ?? []) as SimilarCase[];
}

// ── 스냅샷 ──

export async function getLatestSnapshot(): Promise<ScoreSnapshot | null> {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("score_snapshots")
    .select("*")
    .order("date", { ascending: false })
    .limit(1)
    .single();

  if (error) {
    console.error("[data] getLatestSnapshot error:", error.message);
    return null;
  }
  return data as ScoreSnapshot;
}

// ── 전 대통령 ──

export async function getPresidents(): Promise<PresidentProfile[]> {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("president_profiles")
    .select("*, politician:politicians(*, party:parties(*))")
    .order("term_number", { ascending: true });

  if (error) {
    console.error("[data] getPresidents error:", error.message);
    return [];
  }
  return (data ?? []) as PresidentProfile[];
}

export async function getPresidentById(id: string): Promise<PresidentFull | null> {
  const supabase = createPublicClient();

  const { data: profile, error } = await supabase
    .from("president_profiles")
    .select("*, politician:politicians(*, party:parties(*))")
    .eq("id", id)
    .single();

  if (error || !profile) {
    console.error("[data] getPresidentById error:", error?.message);
    return null;
  }

  // 관련 데이터 병렬 조회
  const [associates, pardons, economy, promises, appointments] = await Promise.all([
    supabase.from("president_associates").select("*").eq("president_id", id).order("date", { ascending: true }).then(r => r.data ?? []),
    supabase.from("president_pardons").select("*").eq("president_id", id).order("pardon_date", { ascending: true }).then(r => r.data ?? []),
    supabase.from("president_economy").select("*").eq("president_id", id).order("year", { ascending: true }).then(r => r.data ?? []),
    supabase.from("president_promises").select("*").eq("president_id", id)
      .order("sort_order", { ascending: true, nullsFirst: false }).then(r => r.data ?? []),
    supabase.from("president_appointments").select("*").eq("president_id", id).order("date", { ascending: true }).then(r => r.data ?? []),
  ]);

  // 공약별 최근 관련 기사 (크롤러 promises.py 가 모은다). 표가 없거나 실패해도 공약은 그대로 보인다.
  if (promises.length > 0) {
    const { data: news } = await supabase
      .from("promise_news")
      .select("promise_id, url, title, source_name, published_at, milestone")
      .in("promise_id", promises.map((p: { id: string }) => p.id))
      .order("published_at", { ascending: false })
      .limit(300);
    const byPromise = new Map<string, PromiseNews[]>();
    for (const n of (news ?? []) as (PromiseNews & { promise_id: string })[]) {
      const list = byPromise.get(n.promise_id) ?? [];
      if (list.length < 3) list.push(n);
      byPromise.set(n.promise_id, list);
    }
    for (const p of promises as PresidentPromise[]) p.news = byPromise.get(p.id) ?? [];
  }

  // 사법 기록 이벤트
  const politicianName = (profile as PresidentProfile).politician?.name;
  let events: IssueEvent[] = [];
  if (politicianName) {
    const { data: evts } = await supabase
      .from("issue_clusters")
      .select(EVENT_SELECT_COLUMNS)
      .eq("actor_name", politicianName)
      .order("last_reported_at", { ascending: false });
    events = (evts ?? []) as IssueEvent[];
  }

  return {
    ...profile,
    associates,
    pardons,
    economy,
    promises,
    appointments,
    events,
  } as PresidentFull;
}

// ── 흐름 · 등장 정치인 ────────────────────────────────────────────────

/** PostgREST `or=` 값에 들어갈 수 없는 문자를 막는다 (쉼표·괄호·따옴표·와일드카드) */
function safeIlikeTerm(s: string): string | null {
  const t = s.trim();
  if (t.length < 2 || t.length > 20) return null;
  if (/[,()"'*%\\]/.test(t)) return null;
  return t;
}

// ── 이 기사의 앞뒤 흐름 ──────────────────────────────────────────────
// 예전 "갈래"(같은 인물·범주 클러스터)와 "맞불 구도"(이름이 나온 기사)는 서로 다른 일을 섞어
// 2026-12-13 표본에서 정밀도가 46%·0% 였다. 이제는 같은 인물 ±120일 + 이 기사의 구체적인 말이
// 제목에 든 기사 ±60일을 모은 뒤, 겹치는 말(근거)이 충분한 것만 잇는다. 근거가 약하면 보여주지 않는다.

/**
 * 흐름 칸 후보는 제목만 맞춰 보고(lib/relations) 화면에도 요약을 안 그린다. 요약까지 받으면 기사 화면마다
 * 최대 500건 × 요약을 받아 Supabase 전송량이 컸다 (2026-12-23) — 요약은 빼고 받는다.
 */
export type FlowItem = Pick<Issue, "id" | "title" | "camp" | "actor_name" | "published_at">;

export interface IssueFlow {
  earlier:   Relation<FlowItem>[];
  later:     Relation<FlowItem>[];
  otherSide: Relation<FlowItem>[];
  /** 같은 날 같은 내용으로 다른 매체가 낸 보도 수 */
  sameReportCount: number;
}

const FLOW_COLS = "id, title, camp, actor_name, published_at";

/** 정치인 이름 목록 — 흐름 칸 검색어 고르기에만 쓴다. 기사 화면마다 읽지 않게 한 서버에서 6시간에 한 번 */
const politicianNames = memoTTL<string[]>(async () => {
  const { data, error } = await createPublicClient().from("politicians").select("name").limit(1000);
  if (error || !data) return null;
  return (data as { name: string }[]).map((p) => p.name);
}, 6 * 60 * 60 * 1000);

type JudgedRaw = Omit<JudgedRow<FlowItem>, "item">;

/** 크롤러가 Sonnet 5.5 로 판정해 둔 연결 (supabase/032). 테이블이 없거나 실패하면 빈 배열 — 규칙 결과만 보인다. */
async function getJudgedRelations(issueId: string): Promise<JudgedRow<FlowItem>[]> {
  const supabase = createPublicClient();
  // none 도 읽는다 — said='none' 인 쌍은 규칙 연결을 지우는 데 쓴다 (mergeJudged)
  const cols = "issue_id, related_id, kind, anchor_quote, related_quote, said";
  const [a, b] = await Promise.all([
    supabase.from("issue_relations").select(cols).eq("issue_id", issueId).limit(80),
    supabase.from("issue_relations").select(cols).eq("related_id", issueId).limit(80),
  ]);
  if (a.error || b.error) return [];
  const rows = [...((a.data ?? []) as JudgedRaw[]), ...((b.data ?? []) as JudgedRaw[])];
  if (rows.length === 0) return [];
  const otherId = (r: JudgedRaw) => (r.issue_id === issueId ? r.related_id : r.issue_id);
  const { data, error } = await supabase.from("issues").select(FLOW_COLS).in("id", [...new Set(rows.map(otherId))]);
  if (error) return [];
  const byId = new Map(((data ?? []) as FlowItem[]).map((x) => [x.id, x]));
  return rows.flatMap((r) => {
    const item = byId.get(otherId(r));
    return item ? [{ ...r, item }] : [];
  });
}

export async function getIssueFlow(issue: Issue): Promise<IssueFlow | null> {
  const supabase = createPublicClient();
  const at = new Date(issue.published_at).getTime();
  if (Number.isNaN(at)) return null;
  const around = (days: number) => [new Date(at - days * 864e5).toISOString(), new Date(at + days * 864e5).toISOString()] as const;

  const [sa0, sa1] = around(REL_DEFAULTS.sameActorDays);
  const [oa0, oa1] = around(REL_DEFAULTS.otherActorDays);

  const [own, names] = await Promise.all([
    issue.actor_name
      ? supabase.from("issues").select(FLOW_COLS)
          .eq("actor_name", issue.actor_name).neq("id", issue.id)
          .gte("published_at", sa0).lte("published_at", sa1)
          .order("published_at", { ascending: false }).limit(300)
      : Promise.resolve({ data: [] as FlowItem[], error: null }),
    politicianNames().then((n) => n ?? []),
  ]);
  if (own.error) {
    console.error("[data] getIssueFlow own error:", own.error.message);
    return null;
  }

  // 다른 사람이 이 인물을 부른 기사 + 이 기사의 구체적인 말이 제목에 들어간 기사
  const terms = [...new Set([issue.actor_name ?? "", ...queryTerms(issue, names)])]
    .map((w) => safeIlikeTerm(w))
    .filter((w): w is string => !!w);

  let others: FlowItem[] = [];
  if (terms.length > 0) {
    let q = supabase.from("issues").select(FLOW_COLS)
      .or(terms.map((w) => `title.ilike.*${w}*`).join(","))
      .neq("id", issue.id)
      .gte("published_at", oa0).lte("published_at", oa1)
      .order("published_at", { ascending: false }).limit(200);
    if (issue.actor_name) q = q.neq("actor_name", issue.actor_name);
    const { data, error } = await q;
    if (error) console.error("[data] getIssueFlow others error:", error.message);
    else others = (data ?? []) as FlowItem[];
  }

  const pool = [...((own.data ?? []) as FlowItem[]), ...others];
  const r = mergeJudged<FlowItem>(issue, relateIssues<FlowItem>(issue, pool), await getJudgedRelations(issue.id));
  if (r.earlier.length + r.later.length + r.otherSide.length === 0) return null;
  return { earlier: r.earlier, later: r.later, otherSide: r.otherSide, sameReportCount: r.sameReport.length };
}

export interface IssueFigure {
  /** politicians 테이블에 없으면 null — 이 경우 링크를 걸지 않는다 */
  id:          string | null;
  name:        string;
  camp:        Camp;
  position:    string | null;
  partyName:   string | null;
  /** 이 사안에서 이 사람 이름으로 남은 기록 제목 하나 */
  roleLine:    string;
  /** 전체 기록 수 */
  totalRecords: number;
  isSubject:   boolean;
}

/** 이 사안에 등장한 정치인 — 본인 + 맞불 기록의 인물들. politicians 로 보강. */
export async function getIssueFigures(issue: Issue, flow: IssueFlow | null): Promise<IssueFigure[]> {
  const order: { name: string; camp: Camp; roleLine: string; isSubject: boolean }[] = [];
  const push = (name: string | null, camp: Camp, roleLine: string, isSubject: boolean) => {
    if (!name) return;
    if (order.some(o => o.name === name)) return;
    order.push({ name, camp, roleLine, isSubject });
  };

  push(issue.actor_name, issue.camp, issue.title, true);
  // 근거가 있는 연결에 나온 사람만 — 이름만 같이 나온 사람은 넣지 않는다
  for (const r of [...(flow?.otherSide ?? []), ...(flow?.earlier ?? []), ...(flow?.later ?? [])]) {
    if (r.item.camp) push(r.item.actor_name, r.item.camp, r.item.title, false);
  }
  // 한 명이어도 돌려준다 — 머리말 칩이 본인의 실제 정당명을 쓴다. 등장인물 칸은 2명 이상일 때만 그린다.
  if (order.length === 0) return [];

  const names = order.map(o => o.name);
  const supabase = createPublicClient();

  // 기록 수는 행을 받지 않고 센다. 예전엔 이름마다 기록을 통째로(이재명 2,115행) 받아 화면에서 셌다 —
  // 사건 페이지마다 불려서 전송량을 먹었다 (2026-12-23 무료 전송량 초과 뒤)
  const [{ data: profiles }, ...countResults] = await Promise.all([
    supabase.from("politicians").select("id, name, position, party_name, party:parties(name)").in("name", names),
    ...names.map(n => supabase.from("issues").select("id", { count: "exact", head: true }).eq("actor_name", n)),
  ]);

  type ProfileRow = { id: string; name: string; position: string | null; party_name?: string | null; party: { name: string } | { name: string }[] | null };
  const byName = new Map<string, ProfileRow>();
  for (const p of (profiles ?? []) as ProfileRow[]) byName.set(p.name, p);

  const countByName = new Map<string, number>();
  names.forEach((n, i) => countByName.set(n, countResults[i]?.count ?? 0));

  return order.map(o => {
    const p = byName.get(o.name);
    const party = Array.isArray(p?.party) ? p?.party[0] : p?.party;
    return {
      id: p?.id ?? null,
      name: o.name,
      camp: o.camp,
      position: p?.position ?? null,
      partyName: partyLabel(p) ?? party?.name ?? null,
      roleLine: o.roleLine,
      totalRecords: countByName.get(o.name) ?? 0,
      isSubject: o.isSubject,
    };
  });
}
