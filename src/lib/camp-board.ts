import type { ScoreView } from "./score";

/**
 * 정치 첫 화면 맨 위 "진영별 처분 비율" 판에 들어갈 숫자를 서버에서 미리 만든다.
 * 브라우저로는 숫자만 간다.
 *
 * 2026-12-17 사용자 결정: 사건 단위(v2-case)로 센다.
 * - 사건 = 사람 × 혐의 하나. 기소·1심·2심·확정이 따로 세지지 않고, 지금 도달한 단계 하나로 센다.
 * - 무죄·불기소·탄핵 기각으로 끝난 사건, 처분이 아닌 기록은 DB 채점(rescore)에서 이미 빠져 있다.
 * - 보도량·감쇠 점수는 쓰지 않는다. 기간 탭은 "그 사건의 마지막 결정이 그 기간 안에 있었나"로 거른다.
 * 숫자는 DB 뷰 board_cases(화면이 쓰는 채점판의 포함된 사건)에서 온다.
 */

export const BOARD_VIEWS: ScoreView[] = ["hot", "recent", "midterm", "alltime"];

const VIEW_DAYS: Record<ScoreView, number> = { hot: 30, recent: 365, midterm: 1825, alltime: Infinity };

/** board_cases 뷰 한 줄 */
export interface BoardCase {
  case_id: string;
  camp: "blue" | "red";
  state: string;
  tier: number | null;
  pardoned: boolean;
  /** 지금 상태를 만든 결정의 날짜 */
  decided_on: string | null;
  /** report | seed | placeholder — placeholder 는 날짜를 믿을 수 없어 "역대"에만 넣는다 */
  date_quality: string | null;
  person_name: string;
  charge_label: string;
  issue_id: string | null;
}

export type StageKey = "final" | "guilty_2nd" | "guilty_1st" | "indicted";

export const STAGES: { key: StageKey; tier: number; label: string }[] = [
  { key: "final", tier: 4, label: "확정·탄핵 인용" },
  { key: "guilty_2nd", tier: 3, label: "2심 유죄" },
  { key: "guilty_1st", tier: 2, label: "1심 유죄" },
  { key: "indicted", tier: 1, label: "기소" },
];

const STATE_LABEL: Record<string, string> = {
  indicted: "기소",
  suspended_indictment: "기소",
  guilty_1st: "1심 유죄",
  guilty_2nd: "2심 유죄",
  confirmed: "유죄 확정",
  pardoned: "확정 후 사면",
  impeachment_upheld: "탄핵 인용",
};

export interface BoardStageRow {
  key: StageKey;
  label: string;
  blue: number;
  red: number;
}

export interface BoardView {
  blue: number;
  red: number;
  /** 두 진영 합이 100이 되게 반올림 */
  bluePct: number;
  redPct: number;
  /** 단계별 — 두 진영 모두 0인 줄은 뺀다. 높은 단계부터 */
  rows: BoardStageRow[];
}

export interface BoardMonth {
  /** "2026-12" */
  month: string;
  blue: number;
  red: number;
}

export interface BoardLatest {
  id: string;
  actor: string;
  label: string;
  at: string;
}

export interface CampBoardData {
  views: Record<ScoreView, BoardView>;
  /** 최근 12달, 오래된 달 → 이번 달. 그 달에 마지막 결정이 난 사건 수 */
  months: BoardMonth[];
  /** 진영별 가장 최근에 결정이 난 사건 하나 */
  latest: Partial<Record<"blue" | "red", BoardLatest>>;
  /** 세는 사건 전체 수(역대) */
  total: number;
  /** 날짜를 믿을 수 없어 기간 탭에서 빠지는 사건 수 */
  undated: number;
}

const DAY = 86_400_000;

function dated(c: BoardCase): number | null {
  if (!c.decided_on || c.date_quality === "placeholder") return null;
  // 'YYYY-MM-DD' 를 한국 날짜로 본다
  const t = Date.parse(`${c.decided_on}T00:00:00+09:00`);
  return Number.isFinite(t) ? t : null;
}

function inView(c: BoardCase, view: ScoreView, now: number): boolean {
  if (view === "alltime") return true;
  const t = dated(c);
  if (t === null) return false;
  return (now - t) / DAY <= VIEW_DAYS[view];
}

function stageOf(c: BoardCase): StageKey | null {
  const t = c.tier ?? 0;
  if (t >= 4) return "final";
  if (t === 3) return "guilty_2nd";
  if (t === 2) return "guilty_1st";
  if (t === 1) return "indicted";
  return null;
}

export function splitPct(blue: number, red: number): { bluePct: number; redPct: number } {
  const n = blue + red;
  if (n === 0) return { bluePct: 50, redPct: 50 };
  const bluePct = Math.round((blue / n) * 100);
  return { bluePct, redPct: 100 - bluePct };
}

function buildView(cases: BoardCase[], view: ScoreView, now: number): BoardView {
  const rows = new Map<StageKey, BoardStageRow>(STAGES.map((s) => [s.key, { key: s.key, label: s.label, blue: 0, red: 0 }]));
  let blue = 0;
  let red = 0;
  for (const c of cases) {
    if (!inView(c, view, now)) continue;
    const st = stageOf(c);
    if (!st) continue;
    rows.get(st)![c.camp]++;
    if (c.camp === "blue") blue++;
    else red++;
  }
  return {
    blue,
    red,
    ...splitPct(blue, red),
    rows: [...rows.values()].filter((r) => r.blue + r.red > 0),
  };
}

function monthKey(t: number): string {
  const k = new Date(t + 9 * 3600_000);
  return `${k.getUTCFullYear()}-${String(k.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function buildCampBoard(input: BoardCase[], now: number = Date.now()): CampBoardData {
  const cases = input.filter((c) => (c.camp === "blue" || c.camp === "red") && stageOf(c));

  const views = Object.fromEntries(BOARD_VIEWS.map((v) => [v, buildView(cases, v, now)])) as Record<ScoreView, BoardView>;

  const months: BoardMonth[] = [];
  const base = new Date(now + 9 * 3600_000);
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() - i, 15));
    months.push({ month: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`, blue: 0, red: 0 });
  }
  const byMonth = new Map(months.map((m) => [m.month, m]));
  for (const c of cases) {
    const t = dated(c);
    if (t === null) continue;
    const m = byMonth.get(monthKey(t));
    if (m) m[c.camp]++;
  }

  const latest: CampBoardData["latest"] = {};
  const sorted = cases
    .map((c) => ({ c, t: dated(c) }))
    .filter((x): x is { c: BoardCase; t: number } => x.t !== null && !!x.c.issue_id && x.t <= now)
    .sort((a, b) => b.t - a.t);
  for (const side of ["blue", "red"] as const) {
    const hit = sorted.find((x) => x.c.camp === side);
    if (hit) {
      latest[side] = {
        id: hit.c.issue_id!,
        actor: hit.c.person_name,
        label: `${hit.c.charge_label} ${STATE_LABEL[hit.c.state] ?? ""}`.trim(),
        at: new Date(hit.t).toISOString(),
      };
    }
  }

  return {
    views,
    months,
    latest,
    total: cases.length,
    undated: cases.filter((c) => dated(c) === null).length,
  };
}

/** 사건이 이만큼 적으면 % 차이 대신 건수로 말한다 (판 아래 안내의 '한 건만 늘어도 크게 움직여요'와 같은 기준) */
export const FEW_CASES = 20;

/**
 * 판 아래 한 줄 요약. 사건이 적거나 한쪽이 0건이면 "100%p 더 많아요" 같은 말이 과장으로 읽혀서
 * 건수 그대로 말한다 (2026-12-21, 최근 30일 0건 대 2건이 "100%p"로 나왔다).
 */
export function boardHeadline(
  period: string,
  blue: number,
  red: number,
  labels: { blue: string; red: string },
): string {
  const n = blue + red;
  if (n === 0) return `${period} 동안 결정이 난 처분 사건이 없어요.`;
  if (blue === 0 || red === 0) {
    const only = blue > 0 ? labels.blue : labels.red;
    return `${period} 처분 사건은 ${only} 쪽만 ${n}건이에요.`;
  }
  if (n < FEW_CASES) {
    if (blue === red) return `${period} 처분 사건은 두 진영이 ${blue}건씩 같아요.`;
    const [hi, lo] = blue > red ? [[labels.blue, blue], [labels.red, red]] : [[labels.red, red], [labels.blue, blue]];
    return `${period} 처분 사건은 ${hi[0]} ${hi[1]}건, ${lo[0]} ${lo[1]}건이에요.`;
  }
  const { bluePct, redPct } = splitPct(blue, red);
  const gap = Math.abs(bluePct - redPct);
  if (gap <= 2) return `${period} 처분 사건은 두 진영이 거의 같아요.`;
  const more = bluePct > redPct ? labels.blue : labels.red;
  return `${period} 처분 사건은 ${more} 쪽이 ${gap}%p 더 많아요.`;
}
