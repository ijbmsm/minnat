/**
 * 기사(기록) 화면의 "그 뒤" 칸.
 *
 * 바깥 방문은 거의 다 검색으로 옛 기사 화면에 들어온다(2026-12 기준 기록 화면의 84% 가 2주 넘은 기사).
 * 그 사람이 궁금한 건 "그래서 지금은?" 인데, 답(사안 링크·이후 기사)이 공유·투표 아래 세 화면 밑에 있었다.
 * 여기서는 이 기사보다 늦게 나온 기사만 골라 최신순으로 몇 개 올린다.
 * 사안에 든 기사를 먼저, 앞뒤 흐름(겹치는 말로 이은 것)을 다음으로 — 같은 기사는 한 번만.
 */

export interface AfterItem {
  id: string;
  title: string;
  published_at: string;
  /** 지금 기사보다 며칠 뒤인지 (0 이상) */
  days: number;
  /** 사안에 든 기사(story)인지, 겹치는 말로만 이은 흐름 기사(flow)인지 — 제목 문구를 정직하게 고르는 데 쓴다 */
  from: "story" | "flow";
}

export interface AfterInput {
  issue: { id: string; published_at: string };
  storyLater?: { id: string; title: string; published_at: string }[] | null;
  flowLater?: { id: string; title: string; published_at: string }[] | null;
}

export const AFTER_ROWS = 2;

/**
 * 흐름(겹치는 말로 이은 기사) 중 '그 뒤' 칸에 올려도 되는 것만.
 * 다른 사람 기사는 "사퇴하라" 같은 흔한 말 하나로도 이어져 엉뚱한 기사가 첫 화면에 떴다
 * (김장겸→한준호 기사 밑에 주진우 기사, 2026-12-20 사용자 지적). 같은 인물이거나 판정으로 이은 것만 둔다.
 */
export function strongFlowLater<T extends { actor_name: string | null }>(
  rels: { item: T; judged?: unknown }[] | null | undefined,
  actor: string | null | undefined,
): T[] {
  const me = (actor ?? "").trim();
  return (rels ?? [])
    .filter((r) => !!r.judged || (!!me && (r.item.actor_name ?? "").trim() === me))
    .map((r) => r.item);
}

const DAY = 86_400_000;

/** 두 시각 사이 날짜 차이 (한국 날짜 기준, 음수면 0) */
export function daysBetween(fromIso: string, toIso: string): number {
  const kst = (iso: string) => Math.floor((Date.parse(iso) + 9 * 3_600_000) / DAY);
  const d = kst(toIso) - kst(fromIso);
  return Number.isFinite(d) ? Math.max(0, d) : 0;
}

export function pickAfter({ issue, storyLater, flowLater }: AfterInput, rows = AFTER_ROWS): AfterItem[] {
  const seen = new Set<string>([issue.id]);
  const out: AfterItem[] = [];
  const t0 = Date.parse(issue.published_at);
  const all = [
    ...(storyLater ?? []).map((it) => ({ it, from: "story" as const })),
    ...(flowLater ?? []).map((it) => ({ it, from: "flow" as const })),
  ];
  for (const { it, from } of all) {
    if (!it?.id || seen.has(it.id)) continue;
    const t = Date.parse(it.published_at);
    if (!Number.isFinite(t) || !(t > t0)) continue;
    seen.add(it.id);
    out.push({ id: it.id, title: it.title, published_at: it.published_at, days: daysBetween(issue.published_at, it.published_at), from });
  }
  out.sort((a, b) => b.published_at.localeCompare(a.published_at));
  return out.slice(0, rows);
}

/** "같은 날" / "3일 뒤" / "2달 뒤" / "1년 뒤" */
export function afterLabel(days: number): string {
  if (days <= 0) return "같은 날";
  if (days < 31) return `${days}일 뒤`;
  if (days < 365) return `${Math.round(days / 30)}달 뒤`;
  return `${Math.round(days / 365)}년 뒤`;
}

/** 기사 날짜 옆에 붙이는 "얼마나 지난 기사인지" — 1주 안이면 붙이지 않는다 */
export function ageLabel(publishedIso: string, nowIso: string): string | null {
  const d = daysBetween(publishedIso, nowIso);
  if (d < 7) return null;
  if (d < 31) return `${d}일 전 기사`;
  if (d < 365) return `${Math.round(d / 30)}달 전 기사`;
  return `${Math.round(d / 365)}년 전 기사`;
}
