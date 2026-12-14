"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { FlowBeat, StoryArticle } from "@/types";
import { EVIDENCE_GRADE } from "@/lib/constants";
import { splitParagraphs } from "@/lib/paragraphs";
import { dayLabel, partyColor } from "@/lib/story-flow";
import { EasyBlock, GlossText, useFirsts } from "./glossary";

export interface ModalTarget {
  article: StoryArticle;
  /** 이 기사가 근거인 흐름 줄. 흐름 밖 기사면 null */
  beat: FlowBeat | null;
  /** 같은 줄을 보도한 다른 기사 */
  siblings: StoryArticle[];
  /** 읽는 순서 전체 중 몇 번째인가 (0-based) */
  index: number;
  total: number;
}

interface Props {
  target: ModalTarget | null;
  onClose: () => void;
  onStep: (delta: -1 | 1) => void;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * 기사 상세 모달.
 *
 * 접었다 펴는 대신 모달을 쓰는 이유: 펼침은 기사를 "장에 딸린 목록"으로 만들지만,
 * 읽는 사람이 실제로 하고 싶은 건 한 건을 끝까지 보는 것이다. 다만 모달이 흐름을
 * 끊으면 안 되므로 (1) 어느 장의 몇 번째인지 항상 띄우고 (2) 모달 안에서 앞뒤
 * 기사로 바로 넘어갈 수 있게 한다. 사안 전체를 모달만으로 완주할 수 있다.
 */
export function StoryArticleModal({ target, onClose, onStep }: Props) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const open = target !== null;
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const reduce = useReducedMotion();

  // 열릴 때 포커스를 가져오고, 닫을 때 원래 자리로 돌려준다
  useEffect(() => {
    if (!open) return;
    restoreRef.current = document.activeElement as HTMLElement | null;
    // 패널이 그려진 다음 프레임에 포커스 — 애니메이션 중 스크롤 점프 방지
    const id = requestAnimationFrame(() => panelRef.current?.focus());
    return () => {
      cancelAnimationFrame(id);
      restoreRef.current?.focus?.();
    };
  }, [open]);

  // 배경 스크롤 잠금 — 스크롤바 폭만큼 보정해 레이아웃이 튀지 않게
  useEffect(() => {
    if (!open) return;
    const { body, documentElement } = document;
    const gap = window.innerWidth - documentElement.clientWidth;
    const prevOverflow = body.style.overflow;
    const prevPad = body.style.paddingRight;
    body.style.overflow = "hidden";
    if (gap > 0) body.style.paddingRight = `${gap}px`;
    return () => {
      body.style.overflow = prevOverflow;
      body.style.paddingRight = prevPad;
    };
  }, [open]);

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key === "ArrowLeft") {
        onStep(-1);
        return;
      }
      if (e.key === "ArrowRight") {
        onStep(1);
        return;
      }
      if (e.key !== "Tab") return;

      // 포커스 가두기
      const panel = panelRef.current;
      if (!panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null,
      );
      if (items.length === 0) {
        e.preventDefault();
        panel.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === panel)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    },
    [onClose, onStep],
  );

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {target && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-6">
          {/* 배경 */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.18 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#050505]/80 backdrop-blur-sm"
          />

          {/* 패널 — 모바일은 아래에서 올라오는 시트, 데스크톱은 가운데 다이얼로그 */}
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={target.article.title}
            tabIndex={-1}
            onKeyDown={onKeyDown}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.99 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.99 }}
            transition={{ duration: reduce ? 0 : 0.22, ease: [0.32, 0.72, 0, 1] }}
            className="relative flex max-h-[92vh] w-full max-w-[600px] flex-col overflow-hidden rounded-t-2xl border border-[#242428] bg-[#0e0e10] outline-none sm:max-h-[86vh] sm:rounded-2xl"
          >
            <ModalBody target={target} onClose={onClose} onStep={onStep} />
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/**
 * 기사 한 건. 읽는 순서: 어느 언론이 언제 → 제목 → 요약 → 원문.
 *
 * 기사 전문은 싣지 않는다. 언론사 기사의 저작권은 언론사에 있고, 포털처럼 전재 계약이
 * 없으면 전문 게재는 허락 없는 복제가 된다. 대신 요약이 요약이라는 것을 밝히고,
 * 원문 버튼을 가장 크게 둔다 — 출처를 작은 회색 글자로 두지 않는다.
 */
function ModalBody({ target, onClose, onStep }: { target: ModalTarget } & Omit<Props, "target">) {
  const { article, beat, siblings, index, total } = target;
  const grade = EVIDENCE_GRADE[article.grade];
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [article.id]);

  const paragraphs = splitParagraphs(article.body);
  const firsts = useFirsts(paragraphs);
  const others = siblings.filter((a) => a.source_url);

  return (
    <>
      <div aria-hidden className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-[#2c2c31] sm:hidden" />

      {/* 흐름 위치 — 이 기사가 흐름의 어느 줄 근거인지 */}
      <div className="flex shrink-0 items-start gap-2.5 border-b border-[#1c1c1f] px-5 py-3 sm:px-6">
        <div className="min-w-0 flex-1">
          {beat ? (
            <>
              <p className="m-0 text-[12px] font-semibold tabular-nums text-[#d3a24a]">
                {dayLabel(beat.date)} 흐름
              </p>
              <p className="m-0 mt-0.5 flex items-start gap-2 text-[13.5px] leading-[1.5] text-[#a8a8a8]">
                <span aria-hidden className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: partyColor(beat.party) }} />
                <span className="line-clamp-2">
                  {beat.who && <span className="font-semibold text-[#d6d6d6]">{beat.who} </span>}
                  {beat.text}
                </span>
              </p>
            </>
          ) : (
            <p className="m-0 pt-1 text-[13px] text-[#8a8a8a]">이 사안의 다른 기사</p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="닫기"
          className="-mr-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#8a8a8a] transition-colors hover:bg-white/[0.06] hover:text-white"
        >
          <svg width="15" height="15" viewBox="0 0 15 15" fill="none" aria-hidden>
            <path d="M3 3l9 9M12 3l-9 9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 pt-5 sm:px-6">
        {/* 누가 언제 — 기사를 읽기 전에 먼저 알아야 하는 것 */}
        <p className="m-0 text-[13.5px] text-[#9a9a9a]">
          <span className="font-semibold text-[#e0e0e0]">{article.source_name}</span>
          <span className="mx-1.5 text-[#4a4a4f]">·</span>
          <span className="tabular-nums">{dayLabel(article.published_at, true)}</span>
        </p>

        <h2 className="m-0 mt-2 text-[21px] font-bold leading-[1.45] tracking-[-0.015em] text-white [text-wrap:pretty]">
          {article.title}
        </h2>

        {/* 쉽게 보기 — 정치를 몰라도 이 기사가 무슨 말인지 */}
        {article.easy && <EasyBlock easy={article.easy} tone="article" />}

        {paragraphs.length > 0 && (
          <div className="mt-5">
            <p className="m-0 text-[11.5px] font-semibold text-[#6f6f6f]">
              요약 <span className="font-normal text-[#4f4f4f]">· 원문을 자동으로 줄인 글</span>
            </p>
            <div className="mt-2 flex flex-col gap-3 border-l-2 border-[#26262a] pl-3.5">
              {paragraphs.map((p, i) => (
                <p key={i} className="m-0 text-[16px] leading-[1.85] text-[#cfcfcf] [text-wrap:pretty]">
                  <GlossText text={p} only={firsts[i]} />
                </p>
              ))}
            </div>
          </div>
        )}

        {/* 원문 — 가장 크게. 기사 전문은 언론사에서 */}
        {article.source_url && (
          <a
            href={article.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 flex items-center justify-center gap-1.5 rounded-xl bg-[#f2f2f2] px-4 py-3.5 text-[15px] font-semibold text-[#0a0a0a] transition-colors hover:bg-white"
          >
            {article.source_name}에서 원문 읽기 <span aria-hidden>↗</span>
          </a>
        )}

        {/* 같은 날 같은 일을 다룬 다른 보도 — 한 언론만 보지 않게 */}
        {others.length > 0 && (
          <div className="mt-6">
            <p className="m-0 text-[12px] font-semibold text-[#6f6f6f]">같은 내용 다른 보도 {others.length}건</p>
            <ul className="m-0 mt-2 flex list-none flex-col p-0">
              {others.map((a) => (
                <li key={a.id}>
                  <a
                    href={a.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-baseline gap-2 rounded-lg px-1 py-2 text-[14px] transition-colors hover:bg-white/[0.035]"
                  >
                    <span className="shrink-0 font-semibold text-[#c8c8c8]">{a.source_name}</span>
                    <span className="min-w-0 flex-1 truncate text-[#8a8a8a]">{a.title}</span>
                    <span aria-hidden className="shrink-0 text-[#4a4a4f]">↗</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* 근거 등급 — 작게. 색만 두면 뜻이 안 전해지므로 설명을 붙인다.
            큰 이슈(정치 아님) 기사는 등급을 매기지 않는다 (source_kind "보도") */}
        {article.source_kind !== "보도" && <div className="mt-6 flex items-start gap-2 border-t border-[#1c1c1f] pt-4 text-[12.5px] leading-[1.6] text-[#7d7d7d]">
          <span aria-hidden className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: grade.ink }} />
          <span>
            <span className="font-semibold" style={{ color: grade.ink }}>{grade.label}</span> · {grade.note}
            {article.cross_verified && article.cross_verified.length > 0 && (
              <> · 교차검증 {article.cross_verified.join(", ")}</>
            )}
          </span>
        </div>}

        {article.issue_id && (
          <Link
            href={`/issues/${article.issue_id}`}
            className="mt-3 inline-block text-[13px] text-[#8a8a8a] underline-offset-2 transition-colors hover:text-white hover:underline"
          >
            수집된 기록 자세히 보기
          </Link>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2 border-t border-[#1c1c1f] bg-[#0b0b0d] px-3 py-2.5 sm:px-4">
        <StepButton dir={-1} disabled={index === 0} onStep={onStep} />
        <span className="flex-1 text-center text-[12px] tabular-nums text-[#6f6f6f]">
          {index + 1} / {total}
        </span>
        <StepButton dir={1} disabled={index === total - 1} onStep={onStep} />
      </div>
    </>
  );
}

function StepButton({
  dir,
  disabled,
  onStep,
}: {
  dir: -1 | 1;
  disabled: boolean;
  onStep: (d: -1 | 1) => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onStep(dir)}
      aria-label={dir === -1 ? "이전 기사" : "다음 기사"}
      className="rounded-lg px-3.5 py-2 text-[13px] text-[#b9b9b9] transition-colors enabled:hover:bg-white/[0.06] enabled:hover:text-white disabled:cursor-not-allowed disabled:text-[#3a3a3a]"
    >
      {dir === -1 ? "← 이전" : "다음 →"}
    </button>
  );
}
