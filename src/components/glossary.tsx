"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { buildMatcher, segment, type Matcher } from "@/lib/glossary";
import type { EasyText, GlossaryEntry } from "@/types";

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
            className="cursor-pointer underline decoration-[#d3a24a]/70 decoration-dotted decoration-[1.5px] underline-offset-[5px] transition-colors hover:text-white hover:decoration-[#d3a24a]"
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
      <div className="relative w-full max-w-[520px] rounded-t-2xl border border-[#26262b] bg-[#111113] px-6 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-5 shadow-2xl sm:rounded-2xl sm:pb-6">
        <div aria-hidden className="mx-auto mb-4 h-1 w-10 rounded-full bg-[#2c2c31] sm:hidden" />
        <p className="m-0 text-[12px] font-bold tracking-[0.06em] text-[#d3a24a]">
          낱말 풀이{entry.kind && <span className="ml-1.5 font-normal tracking-normal text-[#6f6f6f]">{entry.kind}</span>}
        </p>
        <h3 className="m-0 mt-1.5 text-[22px] font-extrabold tracking-[-0.02em] text-white">{entry.term}</h3>
        <p className="m-0 mt-3 text-[16.5px] font-semibold leading-[1.65] text-[#e8e8e8] [text-wrap:pretty]">{entry.short}</p>
        {entry.detail && (
          <p className="m-0 mt-3 text-[15px] leading-[1.75] text-[#b9b9b9] [text-wrap:pretty]">{entry.detail}</p>
        )}
        <button
          type="button"
          onClick={close}
          className="mt-5 w-full rounded-xl border border-[#2c2c31] py-3 text-[14px] font-semibold text-[#d6d6d6] transition-colors hover:bg-white/[0.04]"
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
export function EasyBlock({ easy, tone = "story" }: { easy: EasyText; tone?: "story" | "article" }) {
  const next = easy.next_kind === "none" ? "" : easy.next;
  const firsts = useFirsts([easy.one_line, easy.why, next]);
  const big = tone === "story";
  const { matcher } = useGlossary();
  return (
    <section
      aria-label="쉽게 보기"
      className={`rounded-2xl border border-[#3a2f1a] bg-[linear-gradient(180deg,rgba(211,162,74,0.08),rgba(211,162,74,0.02))] ${big ? "mt-7 px-5 py-5" : "mt-5 px-4 py-4"}`}
    >
      <p className="m-0 text-[12px] font-bold tracking-[0.06em] text-[#d3a24a]">쉽게 보기</p>
      <p className={`m-0 mt-2 font-semibold text-white [text-wrap:pretty] ${big ? "text-[18px] leading-[1.6]" : "text-[16px] leading-[1.6]"}`}>
        <GlossText text={easy.one_line} only={firsts[0]} />
      </p>
      <div className={big ? "mt-4" : "mt-3"}>
        <p className="m-0 text-[12.5px] font-bold text-[#b08a45]">왜 중요해?</p>
        <p className={`m-0 mt-1 text-[#d0d0d0] [text-wrap:pretty] ${big ? "text-[15.5px] leading-[1.75]" : "text-[14.5px] leading-[1.7]"}`}>
          <GlossText text={easy.why} only={firsts[1]} />
        </p>
      </div>
      {next && (
        <div className={big ? "mt-4" : "mt-3"}>
          <p className="m-0 text-[12.5px] font-bold text-[#b08a45]">
            다음엔?
            {easy.next_kind === "procedure" && <span className="ml-1.5 font-normal text-[#7a6a4a]">이런 일의 보통 순서</span>}
          </p>
          <p className={`m-0 mt-1 text-[#d0d0d0] [text-wrap:pretty] ${big ? "text-[15.5px] leading-[1.75]" : "text-[14.5px] leading-[1.7]"}`}>
            <GlossText text={next} only={firsts[2]} />
          </p>
        </div>
      )}
      {matcher && firsts.some((s) => s.size > 0) && (
        <p className="m-0 mt-4 text-[12px] text-[#7a6a4a]">밑줄 친 말을 누르면 뜻이 나와요</p>
      )}
    </section>
  );
}
