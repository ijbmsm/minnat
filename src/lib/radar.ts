import { createPublicClient } from "@/lib/supabase/public";
import { createServiceClient } from "@/lib/supabase/service";
import { outletName } from "@/lib/outlet-names";

/**
 * 지금 뜨는 이슈 — 크롤러 radar.py 가 30분마다 고른다.
 *
 * 여러 곳(언론사 RSS·구글 트렌드·공개 커뮤니티 인기글)에서 동시에 늘어난 이야기 가운데
 * 기사 4건·언론사 3곳 이상으로 확인된 것만 싣는다. 설명 문장마다 근거 기사 번호가 붙어 있고,
 * 근거 기사로 확인되지 않은 문장은 크롤러에서 지운 뒤 저장한다.
 * 커뮤니티 글 제목은 저장소에도 화면에도 싣지 않는다 — 게시판 이름과 수만 보인다.
 */

export type RadarStatus = "rising" | "hot" | "cooling" | "past";

export interface RadarSentence {
  text: string;
  cites: number[];
  /** 근거 기사를 낸 언론사 수 — 1이면 '한 곳 보도' 로 표시 */
  outlets?: number;
}

/** 기사 제목·요약에 그대로 있는 발언만 — 크롤러 check_quote 가 원문과 맞춰 본 뒤 남긴다 */
export interface RadarQuote {
  speaker: string;
  quote: string;
  context?: string;
  cites: number[];
  outlets?: number;
}

/** 읽은 뒤 묻는 중립 질문 — 보기 2~3개 */
export interface RadarQuestion {
  text: string;
  choices: string[];
}

export interface RadarExplain {
  headline: string;
  summary: string;
  what: RadarSentence[];
  why: RadarSentence[];
  next: RadarSentence[];
  trail: { ref: number; text: string; at: string }[];
  unclear: string[];
  checked?: { kept: number; dropped: number };
  /** version 2 부터 */
  quotes?: RadarQuote[];
  question?: RadarQuestion | null;
  version?: number;
}

export interface RadarHour {
  h: string;
  news: number;
  community: number;
  trend: number;
}

export interface RadarSignals {
  articles?: number;
  outlets?: number;
  major_outlets?: number;
  news_outlets?: number;
  boards?: number;
  board_names?: string[];
  trend?: { keyword: string; traffic: number } | null;
  wiki?: { title: string; views: number } | null;
  families?: string[];
  hourly?: RadarHour[];
  spread?: { at: string; kind: "news" | "community" | "trend"; source: string }[];
}

export interface RadarIssue {
  id?: string;
  slug: string;
  title: string;
  section: string;
  status: RadarStatus;
  score: number;
  signals: RadarSignals;
  explain: RadarExplain;
  related: { story?: { slug: string; title: string }; big?: { slug: string; title: string } } | null;
  first_seen_at: string;
  last_seen_at: string;
  explained_at: string | null;
  updated_at: string;
}

export interface RadarArticle {
  ref: number;
  url: string;
  title: string;
  outlet: string | null;
  published_at: string;
}

const COLUMNS =
  "slug, title, section, status, score, signals, explain, related, first_seen_at, last_seen_at, explained_at, updated_at";

export const STATUS_LABEL: Record<RadarStatus, string> = {
  rising: "급상승",
  hot: "화제",
  cooling: "잦아드는 중",
  past: "지난 일",
};

const STATUS_ORDER: Record<RadarStatus, number> = { rising: 0, hot: 1, cooling: 2, past: 3 };

/** 보이는 이슈 — 지금 뜨는 것 먼저, 같은 상태끼리는 점수와 최근 순 */
export async function listRadarIssues(limit = 40): Promise<RadarIssue[]> {
  const { data, error } = await createPublicClient()
    .from("radar_issues")
    .select(COLUMNS)
    .eq("hidden", false)
    .not("explain", "is", null)
    .order("last_seen_at", { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  return (data as RadarIssue[]).sort(
    (a, b) =>
      STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
      (a.status === "past" ? b.last_seen_at.localeCompare(a.last_seen_at) : b.score - a.score),
  );
}

export async function getRadarIssue(slug: string): Promise<{ issue: RadarIssue; articles: RadarArticle[] } | null> {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("radar_issues")
    .select(`id, ${COLUMNS}`)
    .eq("slug", slug)
    .eq("hidden", false)
    .maybeSingle<RadarIssue & { id: string }>();
  if (error || !data || !data.explain) return null;
  const { data: arts } = await supabase
    .from("radar_issue_articles")
    .select("ref, url, title, outlet, published_at")
    .eq("issue_id", data.id)
    .order("ref");
  const articles = ((arts as RadarArticle[] | null) ?? []).map((a) => ({ ...a, outlet: outletName(a.outlet) }));
  return { issue: data, articles };
}

/**
 * 같은 일로 두 번 잡혀 하나로 접힌 이슈의 옛 주소 → 남긴 이슈 주소.
 * 접힌 행은 숨김이라 공개 키로는 못 읽어 서버 전용 키로 slug 하나만 본다. 접힘이 이어졌으면 끝까지 따라간다.
 */
export async function mergedTarget(slug: string): Promise<string | null> {
  let supabase;
  try {
    supabase = createServiceClient();
  } catch {
    return null;
  }
  let cur = slug;
  for (let hop = 0; hop < 4; hop++) {
    const { data } = await supabase
      .from("radar_issues")
      .select("hidden_reason, signals")
      .eq("slug", cur)
      .maybeSingle<{ hidden_reason: string | null; signals: { merged_into?: string } | null }>();
    const next = data?.hidden_reason === "merged" ? data.signals?.merged_into : undefined;
    if (!next || next === cur) return cur === slug ? null : cur;
    cur = next;
  }
  return cur === slug ? null : cur;
}

const KST = "Asia/Seoul";

/** "12월 14일 오후 3:20" */
export function kstTime(iso: string): string {
  return new Date(iso).toLocaleString("ko-KR", {
    timeZone: KST,
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** "방금", "40분 전", "3시간 전", "어제" */
export function ago(iso: string, now = Date.now()): string {
  const m = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (m < 5) return "방금";
  if (m < 60) return `${m}분 전`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}시간 전`;
  const d = Math.round(h / 24);
  return d === 1 ? "어제" : `${d}일 전`;
}

/** KST 날짜 "2026-12-14" */
export function kstDay(iso: string): string {
  return new Date(iso).toLocaleDateString("sv-SE", { timeZone: KST });
}

/** "오후 7:54" */
export function kstClock(iso: string): string {
  return new Date(iso).toLocaleTimeString("ko-KR", { timeZone: KST, hour: "numeric", minute: "2-digit" });
}

/** 근거 줄: "매일경제 외 1곳 · 기사 2건" — 본문 사이에 번호를 끼우지 않고 문단 끝에 한 번 */
export function sourceLine(refs: number[], byRef: Map<number, RadarArticle>): string {
  const arts = [...new Set(refs)].map((r) => byRef.get(r)).filter((a): a is RadarArticle => !!a);
  const names = [...new Set(arts.map((a) => a.outlet).filter((x): x is string => !!x))];
  if (!arts.length) return "";
  const who = names.length === 0 ? "" : names.length === 1 ? names[0] : `${names[0]} 외 ${names.length - 1}곳`;
  return [who, arts.length > 1 ? `기사 ${arts.length}건` : ""].filter(Boolean).join(" · ");
}

/** 첫 문단에 이미 나온 발언은 인용 상자에서 뺀다 — 같은 말이 두 번 나오지 않게 */
export function freshQuotes(ex: RadarExplain): RadarQuote[] {
  const flat = (t: string) => t.replace(/[\s"'“”‘’.,?!…·]/g, "");
  const lede = flat(ex.what.map((s) => s.text).join(""));
  return (ex.quotes ?? []).filter((q) => !lede.includes(flat(q.quote)));
}

/** 목록 칩: "기사 12건·9곳 · 커뮤니티 3곳 · 구글 트렌드" */
export function signalChips(s: RadarSignals): string[] {
  const out: string[] = [];
  if (s.articles) out.push(`기사 ${s.articles}건·${s.outlets ?? 0}곳`);
  if (s.boards) out.push(`커뮤니티 ${s.boards}곳`);
  if (s.trend) out.push("구글 트렌드");
  return out;
}
