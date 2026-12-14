"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { FlowDay } from "@/types";
import { shortDate } from "@/lib/story-flow";

/**
 * 흐름 지도 — 날짜별 흐름 위에 붙는 작은 시간 막대.
 *
 * 줄 목록만 보면 "11월 23일 다음이 12월 9일" 이 바로 붙어 있어 사이에 2주가 비었다는 게 안 보인다.
 * 그래서 실제 날짜 간격대로 막대를 세우고(높이 = 그날 흐름에 들어간 기사 수), 읽는 동안
 * 지금 어느 날을 읽고 있는지 막대에 불을 켠다. 막대를 누르면 그날로 간다.
 *
 * 움직임은 처음 화면에 들어올 때 막대가 한 번 자라는 것뿐이고, 줄임 동작 설정이면 그것도 없다.
 * 서버에서 막대를 다 그린 채로 보내므로 스크립트가 없어도 그대로 보인다.
 */

const DAY_MS = 86_400_000;

function dayNum(date: string): number {
  return Date.parse(`${date}T00:00:00Z`) / DAY_MS;
}

export interface FlowMapDay {
  date: string;
  articles: number;
  beats: number;
}

export function flowMapDays(days: FlowDay[]): FlowMapDay[] {
  return days.map((d) => ({
    date: d.date,
    beats: d.beats.length,
    articles: new Set(d.beats.flatMap((b) => b.articles.map((a) => a.id))).size || d.beats.length,
  }));
}

/** 가장 길게 조용했던 사이 (이틀 넘게 빈 경우만) */
export function longestGap(days: FlowMapDay[]): { from: string; to: string; days: number } | null {
  let best: { from: string; to: string; days: number } | null = null;
  for (let i = 1; i < days.length; i++) {
    const gap = dayNum(days[i].date) - dayNum(days[i - 1].date) - 1;
    if (gap >= 3 && (!best || gap > best.days)) best = { from: days[i - 1].date, to: days[i].date, days: gap };
  }
  return best;
}

function label(date: string): string {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(date);
  return m ? `${+m[1]}월 ${+m[2]}일` : date;
}

interface Props {
  days: FlowDay[];
  /** 지금 읽고 있는 날 */
  active: string | null;
  onJump: (date: string) => void;
}

const H = 34; // 막대 영역 높이(px)

export function FlowMap({ days: raw, active, onJump }: Props) {
  const days = useMemo(() => flowMapDays(raw), [raw]);
  const ref = useRef<HTMLDivElement>(null);
  // "ready" 가 되어야 막대를 0 에서 키운다 — 그 전(서버 그림·스크립트 없음)에는 다 자란 채로 보인다
  const [phase, setPhase] = useState<"static" | "ready" | "in">("static");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) return; // 이미 보이는 중이면 그대로 둔다
    setPhase("ready");
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setPhase("in");
          io.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  if (days.length < 3) return null;

  const start = dayNum(days[0].date);
  const span = Math.max(1, dayNum(days[days.length - 1].date) - start);
  const max = Math.max(...days.map((d) => d.articles));
  const peak = days.reduce((a, b) => (b.articles > a.articles ? b : a));
  // 날이 많고 기간이 짧으면 막대가 겹친다 — 칸 너비를 날 수와 기간 중 작은 쪽으로
  const slot = 100 / (span + 1);
  const barW = Math.max(0.9, Math.min(slot * 0.7, 6));
  const xOf = (date: string) => ((dayNum(date) - start) / span) * (100 - barW);
  const activeDay = days.find((d) => d.date === active) ?? null;

  const pick = (clientX: number) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const pct = ((clientX - r.left) / r.width) * 100;
    let best = days[0];
    let dist = Infinity;
    for (const d of days) {
      const c = xOf(d.date) + barW / 2;
      if (Math.abs(c - pct) < dist) {
        dist = Math.abs(c - pct);
        best = d;
      }
    }
    onJump(best.date);
  };

  const gap = longestGap(days);
  const summary =
    `${label(days[0].date)}부터 ${label(days[days.length - 1].date)}까지 ${days.length}일. ` +
    `가장 많이 보도된 날은 ${label(peak.date)}, 기사 ${peak.articles}건.`;

  return (
    <div className="flow-map">
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-caption tabular-nums">
        <span className="text-fg-3">
          {activeDay ? (
            <>
              <span className="font-semibold text-accent">{label(activeDay.date)}</span> 읽는 중 · 기사 {activeDay.articles}건
            </>
          ) : (
            "막대를 누르면 그날로 갑니다"
          )}
        </span>
        <span className="shrink-0 text-fg-4">높이 = 그날 기사 수</span>
      </div>
      <div
        ref={ref}
        role="img"
        aria-label={summary}
        onClick={(e) => pick(e.clientX)}
        className={`relative cursor-pointer select-none ${phase === "ready" ? "fm-ready" : ""} ${phase === "in" ? "fm-in" : ""}`}
        style={{ height: H }}
      >
        {/* 바닥선 */}
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-px bg-line-strong" />
        {gap && (
          <span
            aria-hidden
            className="absolute bottom-[3px] border-t border-dashed border-fg-4"
            style={{ left: `${xOf(gap.from) + barW}%`, width: `${xOf(gap.to) - xOf(gap.from) - barW}%` }}
          />
        )}
        {days.map((d, i) => {
          const h = Math.max(3, Math.round(Math.sqrt(d.articles / max) * H));
          const on = d.date === active;
          return (
            <span
              key={d.date}
              aria-hidden
              className="fm-bar absolute bottom-0 rounded-t-[2px]"
              style={{
                left: `${xOf(d.date)}%`,
                width: `${barW}%`,
                height: h,
                minWidth: 2,
                backgroundColor: on ? "var(--accent)" : d === peak ? "var(--fg-2)" : "var(--fg-4)",
                transitionDelay: `${Math.min(i * 28, 520)}ms`,
              }}
            />
          );
        })}
      </div>
      <div className="mt-1 flex justify-between text-tiny tabular-nums text-fg-3">
        <span>{shortDate(days[0].date)}</span>
        <span>{shortDate(days[days.length - 1].date)}</span>
      </div>
    </div>
  );
}

/** 지도 아래 한 줄 — 가장 많이 보도된 날과 가장 길게 조용했던 기간 */
export function FlowMapNote({ days: raw }: { days: FlowDay[] }) {
  const days = useMemo(() => flowMapDays(raw), [raw]);
  if (days.length < 3) return null;
  const peak = days.reduce((a, b) => (b.articles > a.articles ? b : a));
  const gap = longestGap(days);
  return (
    <p className="m-0 mt-2 text-meta leading-[1.6] text-fg-3 [text-wrap:pretty]">
      가장 많이 보도된 날은 <span className="text-fg-2">{label(peak.date)}</span>(기사 {peak.articles}건)
      {gap && (
        <>
          , {label(gap.from)}과 {label(gap.to)} 사이 <span className="text-fg-2">{gap.days}일</span>은 새 소식이 없었어요
        </>
      )}
      .
    </p>
  );
}
