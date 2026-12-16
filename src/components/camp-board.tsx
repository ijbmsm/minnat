"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { ViewTabs } from "./view-tabs";
import { CAMP_COLORS } from "@/lib/constants";
import { SCORE_VIEW_LABELS, type ScoreView } from "@/lib/score";
import type { CampBoardData, BoardMonth } from "@/lib/camp-board";

/**
 * 정치 첫 화면 맨 위 — 진영별 처분 비율.
 *
 * 술자리 정치의 얼굴이다. 기소·판결·징계 같은 공식 처분만 세어 두 진영을 줄다리기처럼 놓는다.
 * 숫자는 서버가 그려 첫 화면에 바로 보인다 (예전 스코어보드처럼 2.5~5.5초 기다리지 않는다).
 * 움직임은 막대가 가운데에서 당겨지는 한 번과, 탭을 바꿀 때 숫자가 굴러가는 것뿐.
 * 테마와 상관없이 늘 어두운 판이다 (data-theme="dark").
 */

const BLUE = CAMP_COLORS.blue;
const RED = CAMP_COLORS.red;

/** 탭을 바꿀 때만 숫자를 굴린다. 처음 그릴 때는 서버 숫자 그대로 (깜빡임 없음) */
function useRolling(value: number, decimals = 0): string {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      from.current = value;
      setShown(value);
      return;
    }
    const t0 = performance.now();
    const dur = 550;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - k, 3);
      const v = start + (value - start) * eased;
      from.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return shown.toFixed(decimals);
}

/** 한국 시간 "12월 15일" — 서버(UTC)와 브라우저가 같은 글자를 그리도록 직접 계산 */
function kstDay(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 9 * 3600_000);
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`;
}

function headline(view: ScoreView, bluePct: number, redPct: number, n: number): string {
  const period = SCORE_VIEW_LABELS[view];
  if (n === 0) return `${period} 동안 점수가 붙은 공식 처분이 없어요.`;
  const gap = Math.abs(bluePct - redPct);
  if (gap <= 2) return `${period} 공식 처분 점수는 두 진영이 거의 같아요.`;
  const more = bluePct > redPct ? BLUE.label : RED.label;
  return `${period} 공식 처분 점수는 ${more} 쪽이 ${gap}%p 더 커요.`;
}

function Side({ side, pct, count, per }: { side: "blue" | "red"; pct: number; count: number; per: number }) {
  const c = side === "blue" ? BLUE : RED;
  const p = useRolling(pct);
  const right = side === "red";
  return (
    <div className={right ? "text-right" : undefined}>
      <p className={`m-0 flex items-center gap-1.5 text-meta font-semibold text-fg-2 ${right ? "justify-end" : ""}`}>
        <span aria-hidden className="h-2 w-2 rounded-full" style={{ backgroundColor: c.glow }} />
        {c.label}
      </p>
      <p
        className="m-0 mt-2 text-[56px] font-extrabold leading-[0.9] tracking-[-0.04em] tabular-nums sm:text-[72px] md:text-[96px]"
        style={{ color: c.glow, textShadow: `0 0 48px ${c.primary}66` }}
      >
        {p}
        <span className="ml-0.5 text-[22px] font-semibold tracking-normal text-fg-3 md:text-[30px]">%</span>
      </p>
      <p className="m-0 mt-2.5 text-caption tabular-nums text-fg-3">
        처분 {count}건 · 건당 {per.toFixed(1)}점
      </p>
    </div>
  );
}

/** 줄다리기 막대. 처음엔 가운데(50%)에서 당겨지고, 탭을 바꾸면 매듭이 옮겨 간다 */
function Rope({ bluePct }: { bluePct: number }) {
  return (
    <div className="relative mt-6 md:mt-8" aria-hidden>
      <div className="flex h-3.5 overflow-hidden rounded-full bg-white/5 md:h-4">
        <span
          className="board-pull h-full"
          style={
            {
              "--pct": `${bluePct}%`,
              flexBasis: `${bluePct}%`,
              background: `linear-gradient(90deg, ${BLUE.primary}, ${BLUE.glow})`,
              boxShadow: `0 0 24px ${BLUE.primary}88`,
              transition: "flex-basis 600ms cubic-bezier(.32,.72,0,1)",
            } as CSSProperties
          }
        />
        <span
          className="h-full flex-1"
          style={{ background: `linear-gradient(90deg, ${RED.glow}, ${RED.primary})`, boxShadow: `0 0 24px ${RED.primary}88` }}
        />
      </div>
      {/* 가운데 50% 눈금 */}
      <span className="absolute -top-2 left-1/2 h-[calc(100%+16px)] w-px -translate-x-1/2 bg-white/35" />
      <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-[10px] tabular-nums text-fg-4">50</span>
      {/* 매듭 */}
      <span
        className="board-knot absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[4px] border-2 border-[#0c0c10] bg-white shadow-[0_0_18px_rgba(255,255,255,0.55)] md:h-6 md:w-6"
        style={
          {
            "--pct": `${bluePct}%`,
            left: `${bluePct}%`,
            transition: "left 600ms cubic-bezier(.32,.72,0,1)",
          } as CSSProperties
        }
      />
    </div>
  );
}

/** 분류별 — 가운데 이름, 왼쪽 민주당·오른쪽 국민의힘 막대 (길이 = 점수) */
function Butterfly({ rows }: { rows: CampBoardData["views"][ScoreView]["rows"] }) {
  if (rows.length === 0) return null;
  const max = Math.max(...rows.flatMap((r) => [r.blue.score, r.red.score]), 1);
  return (
    <div>
      <p className="m-0 mb-3 text-caption font-semibold text-fg-2">어떤 처분이었나</p>
      <ul className="m-0 list-none space-y-2 p-0">
        {rows.map((r) => (
          <li key={r.key} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5 text-caption">
            <div className="flex items-center justify-end gap-2">
              <span className="tabular-nums text-fg-3">{r.blue.count > 0 ? `${r.blue.count}건` : ""}</span>
              <span
                className="h-2 rounded-full transition-[width] duration-500"
                style={{ width: `${(r.blue.score / max) * 100}%`, minWidth: r.blue.count ? 4 : 0, maxWidth: "78%", backgroundColor: BLUE.glow }}
              />
            </div>
            <span className="w-[76px] text-center text-fg-2">{r.label}</span>
            <div className="flex items-center gap-2">
              <span
                className="h-2 rounded-full transition-[width] duration-500"
                style={{ width: `${(r.red.score / max) * 100}%`, minWidth: r.red.count ? 4 : 0, maxWidth: "78%", backgroundColor: RED.glow }}
              />
              <span className="tabular-nums text-fg-3">{r.red.count > 0 ? `${r.red.count}건` : ""}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 최근 12달 — 위로 민주당, 아래로 국민의힘. 높이 = 그 달 처분 점수 */
function Months({ months }: { months: BoardMonth[] }) {
  const max = Math.max(...months.flatMap((m) => [m.blue, m.red]), 1);
  const H = 34;
  const label = (m: string) => `${Number(m.slice(5))}월`;
  return (
    <div>
      <p className="m-0 mb-3 text-caption font-semibold text-fg-2">최근 12달, 달마다</p>
      <div className="grid grid-cols-12 items-center gap-1" role="img" aria-label="최근 12달 진영별 처분 점수">
        {months.map((m) => (
          <div key={m.month} className="flex flex-col items-center" title={`${label(m.month)} · ${BLUE.label} ${m.blueCount}건 · ${RED.label} ${m.redCount}건`}>
            <div className="flex w-full items-end justify-center" style={{ height: H }}>
              <span
                className="w-full max-w-[14px] rounded-t-[3px]"
                style={{ height: m.blue > 0 ? Math.max(2, (m.blue / max) * H) : 0, backgroundColor: BLUE.glow }}
              />
            </div>
            <span className="h-px w-full bg-white/15" />
            <div className="flex w-full items-start justify-center" style={{ height: H }}>
              <span
                className="w-full max-w-[14px] rounded-b-[3px]"
                style={{ height: m.red > 0 ? Math.max(2, (m.red / max) * H) : 0, backgroundColor: RED.glow }}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[10px] tabular-nums text-fg-4">
        <span>{label(months[0].month)}</span>
        <span>{label(months[6].month)}</span>
        <span>이번 달</span>
      </div>
    </div>
  );
}

/** 지금 보고 있는 비율을 공유. 링크 미리보기는 /api/og/board 가 지금 비율로 그린다 */
function ShareRatio({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  async function go() {
    const url = "https://drinkplace.kr/politics";
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: "진영별 처분 비율 — 술자리", text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text} ${url}`);
      setDone(true);
      setTimeout(() => setDone(false), 1800);
    } catch {
      /* 취소·권한 없음 */
    }
  }
  return (
    <button
      type="button"
      onClick={go}
      className="inline-flex h-8 shrink-0 items-center rounded-full border border-white/15 px-3 text-caption font-semibold text-fg-2 transition-colors hover:border-white/30 hover:text-white"
    >
      {done ? "링크 복사됨" : "공유"}
    </button>
  );
}

export function CampBoard({ data }: { data: CampBoardData }) {
  const [view, setView] = useState<ScoreView>("recent");
  const { score, rows } = data.views[view];
  const n = score.blueCount + score.redCount;

  return (
    <section
      data-theme="dark"
      aria-labelledby="camp-board-title"
      className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[#0c0c10] px-5 pb-6 pt-6 text-fg md:px-10 md:pb-9 md:pt-8"
    >
      {/* 양쪽에서 번지는 진영 빛 — 비율이 클수록 진하게 */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 transition-opacity duration-700"
        style={{
          background: `radial-gradient(60% 90% at 0% 30%, ${BLUE.primary}${Math.round(20 + score.bluePct * 0.5).toString(16).padStart(2, "0")}, transparent 70%), radial-gradient(60% 90% at 100% 30%, ${RED.primary}${Math.round(20 + score.redPct * 0.5).toString(16).padStart(2, "0")}, transparent 70%)`,
          opacity: 0.55,
        }}
      />

      <div className="relative">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.18em] text-fg-3">공식 처분 스코어보드</p>
            <h2 id="camp-board-title" className="m-0 mt-1 text-[20px] font-extrabold tracking-[-0.02em] text-white md:text-[24px]">
              진영별 처분 비율
            </h2>
          </div>
          <ViewTabs current={view} onChange={setView} />
        </div>

        <p className="m-0 mt-3 text-small font-medium text-fg-2" aria-live="polite">
          {headline(view, score.bluePct, score.redPct, n)}
        </p>

        <div className="mt-5 flex items-end justify-between gap-4 md:mt-7">
          <Side side="blue" pct={score.bluePct} count={score.blueCount} per={score.bluePerCapita} />
          <span aria-hidden className="mb-9 hidden text-[11px] font-semibold tracking-[0.3em] text-fg-4 sm:block">VS</span>
          <Side side="red" pct={score.redPct} count={score.redCount} per={score.redPerCapita} />
        </div>

        <Rope bluePct={n > 0 ? score.bluePct : 50} />

        {n > 0 && n < 10 && (
          <p className="m-0 mt-8 text-caption text-fg-3">
            이 기간 처분은 {n}건뿐이라, 한 건만 늘어도 비율이 크게 움직여요. 1년·5년 탭도 같이 보세요.
          </p>
        )}

        <div className={`grid grid-cols-1 gap-7 md:grid-cols-2 md:gap-10 ${n > 0 && n < 10 ? "mt-6" : "mt-10"}`}>
          <Butterfly rows={rows} />
          <Months months={data.months} />
        </div>

        <div className="mt-7 flex flex-col gap-3 border-t border-white/10 pt-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-1 text-caption text-fg-3 sm:flex-row sm:gap-4">
            {(["blue", "red"] as const).map((side) => {
              const l = data.latest[side];
              if (!l) return null;
              const c = side === "blue" ? BLUE : RED;
              return (
                <Link key={side} href={`/issues/${l.id}`} className="group inline-flex items-center gap-1.5 hover:text-white">
                  <span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: c.glow }} />
                  <span>최근 처분</span>
                  <span className="font-semibold text-fg-2 group-hover:underline">{l.actor ?? c.label}</span>
                  <span>{l.label} · {kstDay(l.at)}</span>
                </Link>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-caption">
            <span className="text-fg-4">기소·판결·징계 등 공식 처분 {data.total}건 기준</span>
            <ShareRatio
              text={`${SCORE_VIEW_LABELS[view]} 공식 처분 점수 ${BLUE.label} ${score.bluePct}% · ${RED.label} ${score.redPct}%`}
            />
            <Link href="/about#formula" className="shrink-0 text-fg-2 transition-colors hover:text-white">
              점수는 어떻게 매기나요? →
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
