import { createPublicClient } from "@/lib/supabase/public";

/**
 * 같은 소식을 여러 언론사가 쓴 이슈를 한 묶음으로 보고, 검색엔진에는 대표 한 건만 내보낸다.
 *
 * 왜: 2026-12-14 기준 최근 48시간 이슈 160여 건 중 40여 건이 거의 같은 소식이었다
 * ("청와대 '한준호 문자 상대 관계자 아냐'" 9건, "G20 출국" 10건 등). 같은 내용의 페이지가 여러 개면
 * 검색엔진이 사이트 전체를 얕은 중복 페이지로 보고, 정작 대표 페이지에 모일 신호가 흩어진다.
 * 페이지는 그대로 열리고 원문 링크도 그대로다 — canonical 과 사이트맵에서만 대표로 모은다.
 *
 * 규칙 (같은 날 표본으로 맞춤):
 *  - 같은 인물(actor_name)의 이슈끼리만 비교한다. 인물이 없으면 늘 대표다.
 *  - 앞선 48시간 안의 "대표" 이슈와만 비교한다 (시간순으로 훑는 greedy — 묶음이 사슬처럼 번지지 않는다).
 *  - 같은 소식: 제목 글자쌍 유사도 ≥ 0.6, 또는 요약 유사도 ≥ 0.45, 또는 제목 ≥ 0.5 이면서 요약 ≥ 0.3.
 *    (제목만 0.5 로는 "청문회 앞두고 여야 공방" 과 "임명 두고 여야 공방" 처럼 다른 날 다른 일이 묶였다)
 *  - 대표는 묶음에서 가장 먼저 올라온 이슈. 새 보도가 붙어도 대표가 바뀌지 않는다.
 *
 * 사이트맵·뉴스 사이트맵·이슈 페이지가 모두 이 함수 하나로 같은 답을 낸다.
 */

export interface DupRow {
  id: string;
  title: string | null;
  summary: string | null;
  created_at: string;
  actor_name: string | null;
}

const WINDOW_MS = 48 * 60 * 60 * 1000;
/** 이슈 페이지에서 대표를 다시 계산할 때 거슬러 읽는 기간 — 앞선 이슈가 대표인지 아닌지까지 맞추려면 48시간보다 넉넉해야 한다 */
export const LOOKBACK_MS = 7 * 24 * 60 * 60 * 1000;

function norm(s: string | null): string {
  return (s ?? "")
    .replace(/李/g, "이")
    .replace(/與/g, "여")
    .replace(/野/g, "야")
    .replace(/韓/g, "한")
    .replace(/美/g, "미")
    .replace(/[^가-힣A-Za-z0-9]/g, "");
}

function bigrams(s: string): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i + 1 < s.length; i++) out.add(s.slice(i, i + 2));
  return out;
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

interface Feat {
  id: string;
  t: number;
  title: Set<string>;
  summary: Set<string>;
}

function feat(r: DupRow): Feat {
  return {
    id: r.id,
    t: new Date(r.created_at).getTime(),
    title: bigrams(norm(r.title)),
    summary: bigrams(norm(r.summary)),
  };
}

export function isSameNews(a: Pick<Feat, "title" | "summary">, b: Pick<Feat, "title" | "summary">): boolean {
  const jt = jaccard(a.title, b.title);
  if (jt >= 0.6) return true;
  const js = jaccard(a.summary, b.summary);
  return js >= 0.45 || (jt >= 0.5 && js >= 0.3);
}

/**
 * id → 대표 이슈 id. 대표이면 자기 자신.
 * rows 는 순서와 상관없다 (안에서 시간순으로 정렬).
 */
export function canonicalMap(rows: DupRow[]): Map<string, string> {
  const out = new Map<string, string>();
  const byActor = new Map<string, DupRow[]>();
  for (const r of rows) {
    if (!r.actor_name) {
      out.set(r.id, r.id);
      continue;
    }
    const list = byActor.get(r.actor_name);
    if (list) list.push(r);
    else byActor.set(r.actor_name, [r]);
  }

  for (const list of byActor.values()) {
    const feats = list.map(feat).sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const roots: Feat[] = [];
    let start = 0; // roots 중 48시간 창 안에 드는 첫 자리
    for (const f of feats) {
      while (start < roots.length && roots[start].t < f.t - WINDOW_MS) start++;
      let root: Feat | null = null;
      for (let i = start; i < roots.length; i++) {
        if (isSameNews(f, roots[i])) {
          root = roots[i];
          break;
        }
      }
      if (root) out.set(f.id, root.id);
      else {
        roots.push(f);
        out.set(f.id, f.id);
      }
    }
  }
  return out;
}

/** 이슈 한 건의 대표 id — 같은 인물의 앞선 7일 이슈를 읽어 canonicalMap 과 같은 계산을 한다. 실패하면 자기 자신. */
export async function canonicalIssueId(issue: DupRow): Promise<string> {
  if (!issue.actor_name) return issue.id;
  try {
    const until = new Date(issue.created_at).getTime();
    const since = new Date(until - LOOKBACK_MS).toISOString();
    const { data, error } = await createPublicClient()
      .from("issues")
      .select("id, title, summary, created_at, actor_name")
      .eq("actor_name", issue.actor_name)
      .gte("created_at", since)
      .lte("created_at", issue.created_at)
      .order("created_at", { ascending: true })
      .limit(1000);
    if (error) throw error;
    const rows = (data ?? []) as DupRow[];
    if (!rows.some((r) => r.id === issue.id)) rows.push(issue);
    return canonicalMap(rows).get(issue.id) ?? issue.id;
  } catch (e) {
    console.warn("[duplicates] canonicalIssueId 실패, 자기 자신으로", e);
    return issue.id;
  }
}
