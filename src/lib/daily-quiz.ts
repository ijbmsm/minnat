import type { FlowDay } from "@/types";
import { buildOrderQuestion, buildWhoQuestions, seeded, type QuizQuestion } from "@/lib/story-quiz";

/**
 * 오늘의 정치 퀴즈 — 날마다 바뀌는 5문제. 순수 함수 (IO 없음, AI 호출 없음).
 *
 * 왜: 술자리에는 매일 다시 올 이유가 없었다. 뉴스 매체들이 매일 퍼즐로 재방문을 만든다
 * (워싱턴포스트 On the Record — '누가 한 말일까', 디지데이 2025 "publishers turn to puzzles").
 * 문제는 사안 화면의 흐름 퀴즈(story-quiz.ts)와 같은 규칙으로 사안 흐름에서 기계적으로 뽑는다.
 * 판단을 묻지 않고 언제·누가만 묻는다 (핵심 철학 6: 평가 표현 금지).
 *
 * 같은 날이면 누구에게나 같은 문제가 나온다 — 결과를 친구와 비교할 수 있어야 공유가 된다.
 * 사안 하나에서 한 문제만 낸다 — 다섯 문제가 서로 다른 일을 다뤄야 '오늘의' 퀴즈다.
 */

export const DAILY_QUIZ_SIZE = 5;
/** 이보다 적게 모이면 퀴즈를 내지 않는다 */
export const DAILY_QUIZ_MIN = 3;
/** 순서 맞히기는 손이 많이 간다 — 하루 1문제만 */
const MAX_ORDER = 1;

export interface QuizStory {
  slug: string;
  title: string;
  days: FlowDay[];
}

export interface DailyQuestion {
  q: QuizQuestion;
  story: { slug: string; title: string };
}

/** 언론사 이름처럼 보이는 주체 — '누가 그랬을까'의 답이 신문사면 정치 퀴즈가 아니다 */
const MEDIA_WHO = /(일보|신문|뉴스|방송|타임스|저널|경제|미디어|매일|YTN|KBS|MBC|SBS|JTBC|TV조선|채널A|MBN|연합|사설|칼럼)$|^(YTN|KBS|MBC|SBS|JTBC|MBN)/;

/**
 * 문제로 쓸 줄만 남긴다: 기사 날짜로 기계적으로 만든 '보도' 줄, 언론사가 주체인 줄,
 * 그 줄을 실은 언론사 이름이 주체인 줄은 뺀다 (보기에도 언론사가 섞이지 않게).
 */
export function quizDays(days: FlowDay[]): FlowDay[] {
  return days
    .map((d) => ({
      ...d,
      beats: d.beats.filter((b) => {
        const who = b.who.trim();
        if (b.kind === "보도" || MEDIA_WHO.test(who)) return false;
        return !b.articles.some((a) => a.source_name && a.source_name.trim() === who);
      }),
    }))
    .filter((d) => d.beats.length > 0);
}

/** 한국 시간 날짜 'YYYY-MM-DD' */
export function kstDate(now: Date = new Date()): string {
  return new Date(now.getTime() + 9 * 3600_000).toISOString().slice(0, 10);
}

export function shuffleBySeed<T>(arr: readonly T[], seed: string): T[] {
  const rnd = seeded(seed);
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 그날 문제로 쓸 사안 순서 — 서버가 이 순서대로 흐름을 읽는다 */
export function storyOrder<T extends { slug: string }>(stories: readonly T[], date: string): T[] {
  return shuffleBySeed(stories, `daily:${date}`);
}

/**
 * 사안 목록(이미 storyOrder 순서) → 그날 문제. 앞에서부터 사안마다 한 문제.
 * 순서 문제는 첫 사안에서 시도하고, 안 되면 다음 사안에서 다시 시도한다.
 */
export function pickDailyQuiz(stories: readonly QuizStory[], date: string): DailyQuestion[] {
  const out: DailyQuestion[] = [];
  let orders = 0;
  for (const s of stories) {
    if (out.length >= DAILY_QUIZ_SIZE) break;
    const seed = `daily:${date}:${s.slug}`;
    const story = { slug: s.slug, title: s.title };
    const days = quizDays(s.days);
    // 순서 문제는 두 번째 자리에 둔다 — 첫 문제는 가볍게 탭 한 번으로 시작
    if (orders < MAX_ORDER && out.length >= 1) {
      const o = buildOrderQuestion(days, seed);
      if (o) {
        out.push({ q: o, story });
        orders++;
        continue;
      }
    }
    const [w] = buildWhoQuestions(days, seed, new Set(), 1);
    if (w) out.push({ q: w, story });
  }
  return out.length >= DAILY_QUIZ_MIN ? out : [];
}

// ---------- 기록 (브라우저 localStorage, 로그인과 무관) ----------

export interface DailyPlay {
  /** 문제마다 맞았는지 */
  marks: boolean[];
}

export interface DailyQuizState {
  v: 1;
  plays: Record<string, DailyPlay>;
}

export const DAILY_QUIZ_KEY = "mn_daily_quiz";

export function emptyState(): DailyQuizState {
  return { v: 1, plays: {} };
}

/** 저장된 JSON 을 믿지 않고 모양을 검사해서 읽는다 */
export function parseState(raw: string | null): DailyQuizState {
  if (!raw) return emptyState();
  try {
    const o = JSON.parse(raw) as Partial<DailyQuizState>;
    if (!o || o.v !== 1 || !o.plays || typeof o.plays !== "object") return emptyState();
    const plays: Record<string, DailyPlay> = {};
    for (const [k, p] of Object.entries(o.plays)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) continue;
      const marks = (p as DailyPlay | undefined)?.marks;
      if (Array.isArray(marks) && marks.length > 0 && marks.length <= 10 && marks.every((m) => typeof m === "boolean")) {
        plays[k] = { marks };
      }
    }
    return { v: 1, plays };
  } catch {
    return emptyState();
  }
}

/** 오래된 기록은 버린다 — localStorage 가 끝없이 커지지 않게 (최근 120일) */
export function recordPlay(state: DailyQuizState, date: string, marks: boolean[]): DailyQuizState {
  const plays = { ...state.plays, [date]: { marks } };
  const keys = Object.keys(plays).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - 120))) delete plays[k];
  return { v: 1, plays };
}

function prevDate(date: string): string {
  const t = new Date(`${date}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() - 1);
  return t.toISOString().slice(0, 10);
}

/**
 * 연속 참여 일수 — 오늘 풀었으면 오늘부터, 아직이면 어제부터 거꾸로 센다
 * (오늘 아직 안 풀었다고 어제까지의 기록이 0 으로 보이면 안 된다).
 */
export function streak(state: DailyQuizState, today: string): number {
  let d = state.plays[today] ? today : prevDate(today);
  let n = 0;
  while (state.plays[d]) {
    n++;
    d = prevDate(d);
  }
  return n;
}

export function bestStreak(state: DailyQuizState): number {
  const keys = Object.keys(state.plays).sort();
  let best = 0;
  let run = 0;
  let last = "";
  for (const k of keys) {
    run = last && prevDate(k) === last ? run + 1 : 1;
    best = Math.max(best, run);
    last = k;
  }
  return best;
}

function dateLabel(date: string): string {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(date);
  return m ? `${+m[1]}월 ${+m[2]}일` : date;
}

/** 공유 문구 — 결과만 담고 문제·정답은 담지 않는다 (받은 사람이 직접 풀게) */
export function shareText(date: string, marks: boolean[], days: number): string {
  const score = marks.filter(Boolean).length;
  const grid = marks.map((m) => (m ? "🟩" : "🟥")).join("");
  const run = days >= 2 ? ` · ${days}일 연속` : "";
  return `술자리 오늘의 정치 퀴즈 ${dateLabel(date)}\n${grid} ${score}/${marks.length}${run}`;
}
