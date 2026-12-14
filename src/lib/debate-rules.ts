/**
 * 쟁점 토론의 순수 규칙 — 서버·클라이언트 둘 다 쓴다.
 *
 * 선거 기간 결과 숨김 (공직선거법 제108조 제1항):
 *   선거일 전 6일부터 투표 마감 시각까지 선거에 관한 여론조사(모의투표·인기투표 포함) 결과를 공표할 수 없다.
 *   토론 질문은 선거·정당·후보를 묻지 않게 만들지만(크롤러 storyline_debate.py), 정치 사안 위에 붙는 투표라
 *   선거로 읽힐 여지를 없애려고 그 기간에는 모든 토론의 결과를 숨긴다. 투표·댓글은 그대로 받는다.
 *
 * 선거일은 NEXT_PUBLIC_ELECTION_DATES (쉼표로 YYYY-MM-DD) 로 덮어쓸 수 있다. 재보궐·지방선거가 잡히면 추가한다.
 */

/** 제23대 국회의원 선거 (2028-04-12, 법정 선거일) */
const DEFAULT_ELECTION_DATES = ["2028-04-12"];
/** 투표 마감 — 오후 6시 (KST) */
const POLLS_CLOSE_HOUR_KST = 18;
const BLACKOUT_DAYS = 6;

export type DebateSide = "a" | "b";

export interface DebateArgument {
  text: string;
  issue_ids: string[];
}

export interface DebateSideDto {
  label: string;
  position: string;
  arguments: DebateArgument[];
}

export interface DebateConclusion {
  /** 무엇이 언제 확정됐는지 사실 한 문장 */
  text: string;
  issue_ids: string[];
  concludedAt: string | null;
}

export interface Debate {
  id: string;
  question: string;
  background: string;
  side_a: DebateSideDto;
  side_b: DebateSideDto;
  /** 결론이 났으면 투표를 닫고 결과를 모두에게 보여 준다 (037) */
  conclusion: DebateConclusion | null;
}

export interface DebateVotesResponse {
  available: boolean;
  /** 선거 기간이라 결과를 숨겼다 */
  hidden: boolean;
  total: number;
  a: number;
  b: number;
  mine: DebateSide | null;
}

export interface DebateCommentDto {
  id: string;
  side: DebateSide | "none";
  maskedName: string;
  body: string;
  createdAt: string;
  mine: boolean;
}

export interface DebateCommentsResponse {
  available: boolean;
  loggedIn: boolean;
  items: DebateCommentDto[];
}

export const DEBATE_NOTE =
  "독자 참여 투표입니다. 표본을 뽑은 여론조사가 아니라서 독자 전체나 국민 의견을 대표하지 않습니다.";

export function electionDates(env: string | undefined = process.env.NEXT_PUBLIC_ELECTION_DATES): string[] {
  const list = (env ?? "").split(",").map((s) => s.trim()).filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s));
  return list.length > 0 ? list : DEFAULT_ELECTION_DATES;
}

/** now 가 어느 선거의 결과 공표 금지 기간 안인가 */
export function inElectionBlackout(now: Date = new Date(), dates: string[] = electionDates()): boolean {
  const t = now.getTime();
  for (const d of dates) {
    // 선거일 KST 18:00 = UTC 09:00
    const close = Date.parse(`${d}T${String(POLLS_CLOSE_HOUR_KST - 9).padStart(2, "0")}:00:00Z`);
    if (Number.isNaN(close)) continue;
    // 선거일 전 6일 0시 (KST) = 선거일 0시 KST − 6일
    const start = Date.parse(`${d}T00:00:00+09:00`) - BLACKOUT_DAYS * 86_400_000;
    if (t >= start && t <= close) return true;
  }
  return false;
}

/** 0–100 정수 퍼센트 둘. 합이 100이 되게 a 쪽을 반올림하고 b 는 나머지 */
export function splitPercent(a: number, b: number): [number, number] {
  const total = a + b;
  if (total <= 0) return [0, 0];
  const pa = Math.round((a / total) * 100);
  return [pa, 100 - pa];
}

/** DB jsonb 를 화면용으로 다듬는다 — 빈 논거·이상한 값은 버린다 */
export function normalizeSide(raw: unknown): DebateSideDto | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as { label?: unknown; position?: unknown; arguments?: unknown };
  const label = typeof r.label === "string" ? r.label.trim() : "";
  const position = typeof r.position === "string" ? r.position.trim() : "";
  const args = Array.isArray(r.arguments) ? r.arguments : [];
  const clean: DebateArgument[] = [];
  for (const a of args) {
    if (!a || typeof a !== "object") continue;
    const text = typeof (a as { text?: unknown }).text === "string" ? (a as { text: string }).text.trim() : "";
    const ids = (a as { issue_ids?: unknown }).issue_ids;
    if (!text) continue;
    clean.push({ text, issue_ids: Array.isArray(ids) ? ids.filter((x): x is string => typeof x === "string") : [] });
  }
  if (!label || clean.length === 0) return null;
  return { label, position, arguments: clean };
}
