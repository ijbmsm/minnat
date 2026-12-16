import type { IssueEvent, ScoreResult, IssueCategory, Camp } from "@/types";
import { calculateEventScore, calculateEventScores, type ScoreView } from "./score";
import { CATEGORY_MAP, SCORED_CATEGORIES } from "./constants";

/**
 * 정치 첫 화면 맨 위 "진영별 처분 비율" 판에 들어갈 숫자를 서버에서 미리 만든다.
 * 브라우저로는 숫자만 간다 — 처분 기록 원본은 보내지 않는다.
 */

export const BOARD_VIEWS: ScoreView[] = ["hot", "recent", "midterm", "alltime"];

export interface BoardSide {
  count: number;
  score: number;
}

export interface BoardCategoryRow {
  key: IssueCategory;
  label: string;
  blue: BoardSide;
  red: BoardSide;
}

export interface BoardLatest {
  id: string;
  actor: string | null;
  label: string;
  at: string;
}

export interface BoardView {
  score: ScoreResult;
  /** 분류별 — 두 진영 모두 0인 줄은 뺀다 */
  rows: BoardCategoryRow[];
}

export interface BoardMonth {
  /** "2026-12" */
  month: string;
  blue: number;
  red: number;
  blueCount: number;
  redCount: number;
}

export interface CampBoardData {
  views: Record<ScoreView, BoardView>;
  /** 최근 12달, 오래된 달 → 이번 달 */
  months: BoardMonth[];
  /** 진영별 가장 최근 처분 한 건 */
  latest: Partial<Record<"blue" | "red", BoardLatest>>;
  /** 점수가 붙는 처분 기록 전체 건수(진영 무관) */
  total: number;
}

const refDate = (e: IssueEvent) => e.last_reported_at || e.first_reported_at || e.created_at;

function inView(e: IssueEvent, view: ScoreView, now: number): boolean {
  const days = (now - new Date(e.last_reported_at || e.created_at).getTime()) / 86400000;
  switch (view) {
    case "hot": return days <= 30;
    case "recent": return days <= 365;
    case "midterm": return days <= 1825;
    case "alltime": return true;
  }
}

const isSide = (c: Camp): c is "blue" | "red" => c === "blue" || c === "red";
const round1 = (n: number) => Math.round(n * 10) / 10;

function buildView(events: IssueEvent[], view: ScoreView, now: number): BoardView {
  const score = calculateEventScores(events, view);
  const acc = new Map<IssueCategory, BoardCategoryRow>();
  for (const c of SCORED_CATEGORIES) {
    acc.set(c.key, { key: c.key, label: c.label, blue: { count: 0, score: 0 }, red: { count: 0, score: 0 } });
  }
  for (const e of events) {
    if (!isSide(e.camp) || !inView(e, view, now)) continue;
    const s = calculateEventScore(e, view);
    if (s === 0) continue;
    const row = acc.get(e.category);
    if (!row) continue;
    row[e.camp].count++;
    row[e.camp].score += s;
  }
  const rows = [...acc.values()]
    .filter((r) => r.blue.count + r.red.count > 0)
    .map((r) => ({
      ...r,
      blue: { count: r.blue.count, score: round1(r.blue.score) },
      red: { count: r.red.count, score: round1(r.red.score) },
    }))
    .sort((a, b) => b.blue.score + b.red.score - (a.blue.score + a.red.score));
  return { score, rows };
}

function monthKey(d: Date): string {
  // 한국 시간 기준 달
  const k = new Date(d.getTime() + 9 * 3600_000);
  return `${k.getUTCFullYear()}-${String(k.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function buildCampBoard(events: IssueEvent[], now: number = Date.now()): CampBoardData {
  const views = Object.fromEntries(BOARD_VIEWS.map((v) => [v, buildView(events, v, now)])) as Record<
    ScoreView,
    BoardView
  >;

  // 최근 12달 — 감쇠 없는 "역대" 가중으로 달마다 더한다 (달끼리 비교하려고)
  const months: BoardMonth[] = [];
  const base = new Date(now + 9 * 3600_000);
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() - i, 15));
    months.push({ month: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`, blue: 0, red: 0, blueCount: 0, redCount: 0 });
  }
  const byMonth = new Map(months.map((m) => [m.month, m]));
  for (const e of events) {
    if (!isSide(e.camp)) continue;
    const m = byMonth.get(monthKey(new Date(refDate(e))));
    if (!m) continue;
    const s = calculateEventScore(e, "alltime");
    if (s === 0) continue;
    if (e.camp === "blue") { m.blue += s; m.blueCount++; } else { m.red += s; m.redCount++; }
  }
  for (const m of months) { m.blue = round1(m.blue); m.red = round1(m.red); }

  const latest: CampBoardData["latest"] = {};
  const sorted = [...events].sort((a, b) => new Date(refDate(b)).getTime() - new Date(refDate(a)).getTime());
  for (const side of ["blue", "red"] as const) {
    const e = sorted.find((x) => x.camp === side && calculateEventScore(x, "alltime") > 0);
    if (e) {
      latest[side] = {
        id: e.representative_issue_id,
        actor: e.actor_name,
        label: CATEGORY_MAP[e.category]?.label ?? "처분",
        at: refDate(e),
      };
    }
  }

  const total = events.filter((e) => isSide(e.camp) && calculateEventScore(e, "alltime") > 0).length;
  return { views, months, latest, total };
}
