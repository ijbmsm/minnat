import type { FlowBeat, FlowDay } from "@/types";

/**
 * 흐름 퀴즈 — 사안의 날짜별 흐름에서 문제를 기계적으로 만든다 (AI 호출 없음).
 *
 * 1. 순서 맞히기: 서로 다른 날의 일 3~4개를 섞어 놓고 일어난 순서대로 고르게 한다.
 * 2. 누가 그랬을까: 한 줄의 행동을 보여 주고 주체를 고르게 한다. 보기는 소속이 다른
 *    사람만 넣는다 — 같은 편 두 사람이 보기에 있으면 둘 다 맞는 답일 수 있어서다.
 *
 * 같은 사안이면 늘 같은 문제가 나오도록 사안 slug 로 씨앗을 정한다.
 */

export interface QuizItem {
  id: string;
  date: string;
  who: string;
  text: string;
}

export interface OrderQuestion {
  kind: "order";
  /** 화면에 보이는 순서 (섞인 순서) */
  items: QuizItem[];
  /** 일어난 순서대로의 id */
  answer: string[];
}

export interface WhoQuestion {
  kind: "who";
  item: QuizItem;
  options: string[];
  answer: string;
}

export type QuizQuestion = OrderQuestion | WhoQuestion;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32 — 작고 결정적인 난수 */
export function seeded(seed: string): () => number {
  let a = hash(seed) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: T[], rnd: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 주체가 한 사람·한 곳으로 또렷한 줄만 쓴다 ("A·B", "~ 등" 은 보기로 헷갈린다) */
function clearWho(who: string): boolean {
  const w = who.trim();
  return w.length > 0 && w.length <= 16 && !/[·,]|\s등(\s|$)|외\s?\d/.test(w);
}

/** 그날을 대표하는 줄 — 주체가 있고, 반응이 아니며, 기사가 많은 것 */
function headBeat(day: FlowDay): FlowBeat | null {
  const cands = day.beats.filter((b) => clearWho(b.who) && b.text.trim().length >= 8);
  if (!cands.length) return null;
  return cands.slice().sort((a, b) => {
    const r = Number(!!a.reacts_to) - Number(!!b.reacts_to);
    return r !== 0 ? r : b.articles.length - a.articles.length;
  })[0];
}

function toItem(b: FlowBeat): QuizItem {
  return { id: b.id, date: b.date, who: b.who.trim(), text: b.text.trim() };
}

export function buildOrderQuestion(days: FlowDay[], seed: string): OrderQuestion | null {
  const usable = days.map((d) => ({ d, b: headBeat(d) })).filter((x): x is { d: FlowDay; b: FlowBeat } => !!x.b);
  if (usable.length < 3) return null;
  const n = Math.min(4, usable.length);
  const picked: FlowBeat[] = [];
  for (let k = 0; k < n; k++) {
    const idx = Math.round((k * (usable.length - 1)) / (n - 1));
    const b = usable[idx].b;
    if (!picked.includes(b)) picked.push(b);
  }
  if (picked.length < 3) return null;
  const answer = picked.map((b) => b.id);
  const rnd = seeded(`${seed}:order`);
  let items = shuffle(picked.map(toItem), rnd);
  // 섞었는데 그대로면 한 번 돌린다 — 정답이 보이는 그대로면 문제가 아니다
  if (items.every((it, i) => it.id === answer[i])) items = [...items.slice(1), items[0]];
  return { kind: "order", items, answer };
}

export function buildWhoQuestions(days: FlowDay[], seed: string, exclude: Set<string>, max = 2): WhoQuestion[] {
  const beats = days.flatMap((d) => d.beats).filter((b) => clearWho(b.who) && b.party.trim());
  // 소속별 주체 목록
  const whoParty = new Map<string, string>();
  for (const b of beats) if (!whoParty.has(b.who.trim())) whoParty.set(b.who.trim(), b.party.trim());
  if (whoParty.size < 3) return [];

  const rnd = seeded(`${seed}:who`);
  const pool = beats
    .filter((b) => !exclude.has(b.id) && b.text.trim().length >= 10)
    .sort((a, b) => b.articles.length - a.articles.length);

  const out: WhoQuestion[] = [];
  const usedWho = new Set<string>();
  for (const b of pool) {
    if (out.length >= max) break;
    const who = b.who.trim();
    if (usedWho.has(who)) continue;
    const party = b.party.trim();
    // 소속이 다른 주체만 오답 보기로
    const others = [...whoParty.entries()].filter(([w, p]) => w !== who && p !== party).map(([w]) => w);
    if (others.length < 2) continue;
    const distractors = shuffle(others, rnd).slice(0, 2);
    const names = [who, ...distractors];
    // 문장 안에 보기 이름이 들어 있으면 답이 새거나 헷갈린다
    const core = (w: string) => w.split(/\s+/)[0];
    if (names.some((w) => b.text.includes(core(w)))) continue;
    out.push({ kind: "who", item: toItem(b), options: shuffle(names, rnd), answer: who });
    usedWho.add(who);
  }
  return out;
}

export function buildQuiz(days: FlowDay[], seed: string): QuizQuestion[] {
  const order = buildOrderQuestion(days, seed);
  const who = buildWhoQuestions(days, seed, new Set(order?.answer ?? []), order ? 2 : 3);
  const qs: QuizQuestion[] = [];
  if (order) qs.push(order);
  qs.push(...who);
  // 한 문제짜리 퀴즈는 내지 않는다
  return qs.length >= 2 ? qs : [];
}
