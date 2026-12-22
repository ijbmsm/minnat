"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { buildMatcher, segment, type Matcher } from "@/lib/glossary";
import type { EasyText, GlossaryEntry } from "@/types";
import { echoesTitle, whyAddsNothing } from "@/lib/echo";

/**
 * 용어 풀이 — 밑줄 친 말을 누르면 아래에서 뜻이 올라온다.
 * 정치를 모르는 사람이 "이게 뭔데?" 하고 멈추는 낱말(재가, 인사청문회, 거부권 …)을 그 자리에서 푼다.
 */

interface Ctx {
  matcher: Matcher | null;
  entries: Map<string, GlossaryEntry>;
  open: (term: string) => void;
}

const GlossaryCtx = createContext<Ctx>({ matcher: null, entries: new Map(), open: () => {} });

export function GlossaryProvider({ glossary, children }: { glossary: GlossaryEntry[]; children: React.ReactNode }) {
  const [current, setCurrent] = useState<string | null>(null);
  const value = useMemo<Ctx>(
    () => ({
      matcher: glossary.length > 0 ? buildMatcher(glossary) : null,
      entries: new Map(glossary.map((g) => [g.term, g])),
      open: setCurrent,
    }),
    [glossary],
  );
  const entry = current ? value.entries.get(current) ?? null : null;
  return (
    <GlossaryCtx.Provider value={value}>
      {children}
      <GlossarySheet entry={entry} onClose={() => setCurrent(null)} />
    </GlossaryCtx.Provider>
  );
}

export function useGlossary() {
  return useContext(GlossaryCtx);
}

/**
 * 구역 하나(쉽게 보기, 한눈에, 흐름, 기사 하나)에서 낱말마다 처음 나온 글만 밑줄을 치도록
 * 글 순서대로 "이 글에서 밑줄 칠 낱말" 집합을 정한다.
 */
export function useFirsts(texts: string[]): Set<string>[] {
  const { matcher } = useGlossary();
  const key = texts.join("\u0000");
  return useMemo(() => {
    const used = new Set<string>();
    return texts.map((t) => {
      const before = new Set(used);
      for (const s of segment(t, matcher, used)) void s;
      return new Set([...used].filter((x) => !before.has(x)));
    });
    // key 가 texts 를 대신한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, matcher]);
}

/** 글 하나. only 에 든 낱말만 (그 글 안에서 처음 나온 곳에) 밑줄 */
export function GlossText({ text, only }: { text: string; only?: Set<string> }) {
  const { matcher, open } = useGlossary();
  if (!matcher || !text || (only && only.size === 0)) return <>{text}</>;
  // only 밖의 낱말은 이미 쓴 것으로 쳐서 밑줄을 건너뛴다
  const used = new Set<string>();
  if (only) for (const g of matcher.byFirst.values()) for (const c of g) if (!only.has(c.term)) used.add(c.term);
  const segs = segment(text, matcher, used);
  return (
    <>
      {segs.map((s, i) =>
        s.term ? (
          <span
            key={i}
            role="button"
            tabIndex={0}
            aria-label={`${s.text} 뜻 보기`}
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              open(s.term!);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.stopPropagation();
                e.preventDefault();
                open(s.term!);
              }
            }}
            className="cursor-pointer underline decoration-accent/70 decoration-dotted decoration-[1.5px] underline-offset-[5px] transition-colors hover:text-white hover:decoration-accent"
          >
            {s.text}
          </span>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </>
  );
}

/** 서버 화면에서 쓰는 GlossText — Set 은 서버에서 넘길 수 없어 낱말 목록으로 받는다 */
export function GlossTextFirst({ text, only }: { text: string; only: string[] }) {
  const set = useMemo(() => new Set(only), [only]);
  return <GlossText text={text} only={set} />;
}

function GlossarySheet({ entry, onClose }: { entry: GlossaryEntry | null; onClose: () => void }) {
  const close = useCallback(() => onClose(), [onClose]);
  useEffect(() => {
    if (!entry) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [entry, close]);
  if (!entry) return null;
  return (
    <div className="fixed inset-0 z-[120] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={`${entry.term} 뜻`}>
      <button type="button" aria-label="닫기" onClick={close} className="absolute inset-0 bg-black/60" />
      <div className="relative w-full max-w-[520px] rounded-t-2xl border border-line bg-card px-6 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-5 shadow-2xl sm:rounded-2xl sm:pb-6">
        <div aria-hidden className="mx-auto mb-4 h-1 w-10 rounded-full bg-line-strong sm:hidden" />
        <p className="m-0 text-caption font-bold tracking-[0.06em] text-accent">
          낱말 풀이{entry.kind && <span className="ml-1.5 font-normal tracking-normal text-fg-3">{entry.kind}</span>}
        </p>
        <h3 className="m-0 mt-1.5 text-title font-extrabold tracking-[-0.02em] text-white">{entry.term}</h3>
        <p className="m-0 mt-3 text-body font-semibold leading-[1.65] text-fg">{entry.short}</p>
        {entry.detail && (
          <p className="m-0 mt-3 text-body leading-[1.75] text-fg-2">{entry.detail}</p>
        )}
        <button
          type="button"
          onClick={close}
          className="mt-5 w-full rounded-xl border border-line-strong py-3 text-small font-semibold text-fg transition-colors hover:bg-card"
        >
          알겠어요
        </button>
      </div>
    </div>
  );
}

/**
 * 쉽게 보기 — 한 줄로 · 왜 중요해 · 다음엔.
 * tone="article" 은 기사 모달·기사 화면용으로 조금 작다.
 */
export function EasyBlock({ easy, tone = "story", title }: { easy: EasyText; tone?: "story" | "article"; title?: string }) {
  const next = easy.next_kind === "none" ? "" : easy.next;
  // 같은 말은 한 번만 — 첫 줄이 제목을 되풀이하면 빼고, '왜 중요한가'에 새 사실이 없으면 뺀다 (2026-12-20 UX 목록 수정 2)
  const oneLine = title && echoesTitle(easy.one_line, title) ? "" : easy.one_line;
  const why = whyAddsNothing(easy.why, title, easy.one_line) ? "" : easy.why;
  // 첫 화면 점선 밑줄은 두 개까지만 — 밑줄이 줄마다 있으면 학습지처럼 보인다 (2026-12-20 UX 점검)
  const firsts = capFirsts(useFirsts([oneLine, why, next]), 2);
  if (!oneLine && !why && !next) return null;
  const big = tone === "story";
  // 상자·그라데이션·'밑줄 친 말을 누르면' 안내를 뺐다. 검색으로 처음 온 사람에게 챗봇 화면처럼 보였다
  // (사용자 2026-12-20 "스팸 같은 사이트인가"). 머리말도 질문형 대신 이름으로
  return (
    <section aria-label="쉽게 보기" className={big ? "mt-2" : "mt-5"}>
      <p className="m-0 text-caption font-bold text-accent">쉽게 보기</p>
      {oneLine && (
        <p className={`prose-news m-0 mt-2 font-semibold text-white ${big ? "text-lead leading-[1.6]" : "text-body leading-[1.6]"}`}>
          <GlossText text={oneLine} only={firsts[0]} />
        </p>
      )}
      {why && (
        <div className={oneLine ? (big ? "mt-4" : "mt-3") : "mt-2"}>
          <p className="m-0 text-meta font-bold text-fg-2">왜 중요한가</p>
          <p className={`prose-news m-0 mt-1 text-fg-2 ${big ? "text-body leading-[1.75]" : "text-small leading-[1.7]"}`}>
            <GlossText text={why} only={firsts[1]} />
          </p>
        </div>
      )}
      {next && (
        <div className={big ? "mt-4" : "mt-3"}>
          <p className="m-0 text-meta font-bold text-fg-2">
            앞으로
            {easy.next_kind === "procedure" && <span className="ml-1.5 font-normal text-fg-3">이런 일의 보통 순서</span>}
          </p>
          <p className={`prose-news m-0 mt-1 text-fg-2 ${big ? "text-body leading-[1.75]" : "text-small leading-[1.7]"}`}>
            <GlossText text={next} only={firsts[2]} />
          </p>
        </div>
      )}
    </section>
  );
}

/** 앞에서부터 세어 모두 합쳐 n개 낱말만 남긴다 */
export function capFirsts(sets: Set<string>[], n: number): Set<string>[] {
  let left = n;
  return sets.map((set) => {
    const out = new Set<string>();
    for (const t of set) {
      if (left <= 0) break;
      out.add(t);
      left -= 1;
    }
    return out;
  });
}
