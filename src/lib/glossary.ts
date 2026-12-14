/**
 * 쉽게 보기·용어 풀이 (039).
 *
 * 크롤러 easy_explain.py 가 storylines.easy / issues.easy / glossary_terms 를 채운다.
 * 이 파일은 서버·클라이언트 양쪽에서 쓰는 순수 함수만 둔다 (DB 접근은 glossary-data.ts).
 *
 * 용어 밑줄 규칙
 *  - 한 구역(쉽게 보기, 한눈에, 흐름, 기사 하나)에서 처음 나온 곳만 밑줄 — 밑줄이 많으면 오히려 안 읽힌다
 *  - 긴 낱말 먼저 맞춘다 ("인사청문회" 가 "청문회" 보다 먼저)
 *  - 두 글자 이하 낱말은 앞이 한글이 아니고, 뒤가 한글이 아니거나 조사일 때만 ("본회의" 안의 "회의" 같은 오탐을 막는다)
 */
import type { EasyText, GlossaryEntry } from "@/types";

const MAX = { one_line: 160, why: 260, next: 220 } as const;

function str(v: unknown, max: number): string {
  if (typeof v !== "string") return "";
  const t = v.replace(/\s+/g, " ").trim();
  return t.length > max ? "" : t;
}

/** DB 의 easy JSON 을 화면에 쓸 수 있는 꼴로 — 이상하면 null (블록을 아예 안 보인다) */
export function cleanEasy(raw: unknown): EasyText | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const one_line = str(r.one_line, MAX.one_line);
  const why = str(r.why, MAX.why);
  if (!one_line || !why) return null;
  const kind = r.next_kind === "scheduled" || r.next_kind === "procedure" || r.next_kind === "none" ? r.next_kind : undefined;
  const next = kind === "none" ? "" : str(r.next, MAX.next);
  const terms = Array.isArray(r.terms) ? r.terms.filter((t): t is string => typeof t === "string").slice(0, 12) : [];
  return { one_line, why, next, next_kind: kind, terms };
}

export type Segment = { text: string; term?: string };

const HANGUL = /[가-힣]/;
const ALNUM = /[A-Za-z0-9]/;
/** 두 글자 낱말 뒤에 와도 되는 글자 — 조사·서술 어미 첫 글자 */
const SHORT_FOLLOW = new Set("은는이가을를의에로와과도만까부했하한할된됐돼되해으라란나며고서요다".split(""));

export interface Matcher {
  /** 첫 글자 → (표기, 대표 낱말) 목록, 긴 표기 먼저 */
  byFirst: Map<string, { form: string; term: string }[]>;
}

export function buildMatcher(entries: Pick<GlossaryEntry, "term" | "aliases">[]): Matcher {
  const byFirst = new Map<string, { form: string; term: string }[]>();
  const seen = new Set<string>();
  for (const e of entries) {
    for (const form of [e.term, ...(e.aliases ?? [])]) {
      const f = form.trim();
      if (f.length < 2 || seen.has(f)) continue;
      seen.add(f);
      const list = byFirst.get(f[0]) ?? [];
      list.push({ form: f, term: e.term });
      byFirst.set(f[0], list);
    }
  }
  for (const list of byFirst.values()) list.sort((a, b) => b.form.length - a.form.length);
  return { byFirst };
}

function boundaryOk(text: string, start: number, form: string): boolean {
  const before = start > 0 ? text[start - 1] : "";
  const after = text[start + form.length] ?? "";
  if (ALNUM.test(form[0])) {
    return !ALNUM.test(before) && !ALNUM.test(after);
  }
  if (form.length <= 2) {
    if (before && HANGUL.test(before)) return false;
    if (after && HANGUL.test(after) && !SHORT_FOLLOW.has(after)) return false;
  }
  return true;
}

/** text 안에서 나오는 낱말 위치 전부 (겹치지 않게, 앞에서부터) */
export function findTerms(text: string, m: Matcher): { start: number; end: number; term: string }[] {
  const out: { start: number; end: number; term: string }[] = [];
  let i = 0;
  while (i < text.length) {
    const list = m.byFirst.get(text[i]);
    let hit: { form: string; term: string } | undefined;
    if (list) {
      for (const c of list) {
        if (text.startsWith(c.form, i) && boundaryOk(text, i, c.form)) {
          hit = c;
          break;
        }
      }
    }
    if (hit) {
      out.push({ start: i, end: i + hit.form.length, term: hit.term });
      i += hit.form.length;
    } else {
      i += 1;
    }
  }
  return out;
}

/**
 * text 를 밑줄 조각으로 나눈다. used 에 이미 있는 낱말은 밑줄 없이 둔다(구역마다 처음만).
 * used 는 호출하면서 채워진다.
 */
export function segment(text: string, m: Matcher | null, used: Set<string>): Segment[] {
  if (!m || !text) return [{ text }];
  const segs: Segment[] = [];
  let pos = 0;
  for (const h of findTerms(text, m)) {
    if (used.has(h.term)) continue;
    used.add(h.term);
    if (h.start > pos) segs.push({ text: text.slice(pos, h.start) });
    segs.push({ text: text.slice(h.start, h.end), term: h.term });
    pos = h.end;
  }
  if (pos < text.length) segs.push({ text: text.slice(pos) });
  return segs;
}

/** 여러 글에 나오는 낱말만 골라낸다 — 페이지에 넘길 사전을 줄이려고 */
export function termsIn(texts: string[], entries: GlossaryEntry[]): GlossaryEntry[] {
  const m = buildMatcher(entries);
  const found = new Set<string>();
  for (const t of texts) {
    if (!t) continue;
    for (const h of findTerms(t, m)) found.add(h.term);
  }
  return entries.filter((e) => found.has(e.term));
}
