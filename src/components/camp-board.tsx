"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { ViewTabs } from "./view-tabs";
import { CampField } from "./camp-field";
import { CAMP_COLORS } from "@/lib/constants";
import { SCORE_VIEW_LABELS, type ScoreView } from "@/lib/score";
import type { CampBoardData, BoardMonth } from "@/lib/camp-board";

/**
 * 정치 첫 화면 맨 위 — 진영별 처분 비율.
 *
 * 술자리 정치의 얼굴이다. 기소·판결 같은 공식 처분을 사건 단위로 세어 두 진영을 맞세운다
 * (사람×혐의 하나가 한 건, 지금 도달한 단계로 한 번만. 사용자 결정 2026-12-17).
 * 숫자는 서버가 그려 첫 화면에 바로 보이고, 그 뒤로 두 먹물이 비율 자리에서 맞부딪치는
 * 실시간 셰이더(camp-field.tsx)가 흐른다. 막대·달별 차트는 "자세히" 안으로 접었다.
 * 테마와 상관없이 늘 어두운 판이다 (data-theme="dark").
 *
 * variant="full" 은 가장자리까지 첫 화면 높이 가득 채운다 (사용자 요청 2026-12-16).
 * 페이지의 max-w 컨테이너 밖에 두고 쓴다. 글씨는 안쪽에서 페이지 폭(max-w-6xl)에 맞춘다.
 * full 은 폰(768px 미만)에서 위아래로 가른다 — 위 빨강·아래 파랑, 각 진영 글씨는 제 색 자리에
 * (국민의힘 왼쪽 위, 더불어민주당 오른쪽 아래). 사용자 요청 2026-12-16.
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
    // rAF 타임스탬프는 프레임 시작 시각이라 performance.now() 보다 앞설 수 있다.
    // 그러면 k 가 음수가 되고 3제곱 이징이 -655% 같은 값을 그린다. 첫 프레임을 기준으로 잡는다.
    let t0 = -1;
    const dur = 550;
    let raf = 0;
    const tick = (t: number) => {
      if (t0 < 0) t0 = t;
      const k = Math.min(1, Math.max(0, (t - t0) / dur));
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
  if (n === 0) return `${period} 동안 결정이 난 처분 사건이 없어요.`;
  const gap = Math.abs(bluePct - redPct);
  if (gap <= 2) return `${period} 처분 사건은 두 진영이 거의 같아요.`;
  const more = bluePct > redPct ? BLUE.label : RED.label;
  return `${period} 처분 사건은 ${more} 쪽이 ${gap}%p 더 많아요.`;
}

function Side({
  side,
  pct,
  count,
  big,
  align,
}: {
  side: "blue" | "red";
  pct: number;
  count: number;
  big?: boolean;
  /** 기본은 파랑 왼쪽·빨강 오른쪽. 폰의 세로 판에서는 반대로 둔다 */
  align?: "left" | "right";
}) {
  const c = side === "blue" ? BLUE : RED;
  const p = useRolling(pct);
  const right = (align ?? (side === "red" ? "right" : "left")) === "right";
  return (
    <div className={right ? "text-right" : undefined}>
      <p className={`m-0 flex items-center gap-2 text-[12px] font-medium tracking-[0.04em] text-white/75 ${right ? "justify-end" : ""}`}>
        <span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: c.glow, boxShadow: `0 0 10px ${c.glow}` }} />
        {c.label}
      </p>
      <p
        className={`m-0 mt-1 font-[200] leading-[0.95] tracking-[-0.06em] text-white tabular-nums [text-shadow:0_2px_30px_rgba(0,0,0,0.35)] ${
          big ? "text-[84px] sm:text-[112px] md:text-[150px] lg:text-[184px]" : "text-[68px] sm:text-[96px] md:text-[132px]"
        }`}
      >
        {p}
        <span className="ml-1 align-top text-[20px] font-light tracking-normal text-white/60 md:text-[28px]">%</span>
      </p>
      <p className="m-0 mt-1 text-[11px] tabular-nums tracking-[0.02em] text-white/55">
        사건 {count}건
      </p>
    </div>
  );
}

/** 단계별 — 가운데 단계, 왼쪽 민주당·오른쪽 국민의힘 막대 (길이 = 사건 수) */
function Butterfly({ rows }: { rows: CampBoardData["views"][ScoreView]["rows"] }) {
  if (rows.length === 0) return null;
  const max = Math.max(...rows.flatMap((r) => [r.blue, r.red]), 1);
  return (
    <div>
      <p className="m-0 mb-3 text-caption font-semibold text-fg-2">어느 단계까지 갔나</p>
      <ul className="m-0 list-none space-y-2 p-0">
        {rows.map((r) => (
          <li key={r.key} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5 text-caption">
            <div className="flex items-center justify-end gap-2">
              <span className="tabular-nums text-fg-3">{r.blue > 0 ? `${r.blue}건` : ""}</span>
              <span
                className="h-2 rounded-full transition-[width] duration-500"
                style={{ width: `${(r.blue / max) * 100}%`, minWidth: r.blue ? 4 : 0, maxWidth: "78%", backgroundColor: BLUE.glow }}
              />
            </div>
            <span className="w-[76px] text-center text-fg-2">{r.label}</span>
            <div className="flex items-center gap-2">
              <span
                className="h-2 rounded-full transition-[width] duration-500"
                style={{ width: `${(r.red / max) * 100}%`, minWidth: r.red ? 4 : 0, maxWidth: "78%", backgroundColor: RED.glow }}
              />
              <span className="tabular-nums text-fg-3">{r.red > 0 ? `${r.red}건` : ""}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 최근 12달 — 위로 민주당, 아래로 국민의힘. 높이 = 그 달 결정이 난 사건 수 */
function Months({ months }: { months: BoardMonth[] }) {
  const max = Math.max(...months.flatMap((m) => [m.blue, m.red]), 1);
  const H = 34;
  const label = (m: string) => `${Number(m.slice(5))}월`;
  return (
    <div>
      <p className="m-0 mb-3 text-caption font-semibold text-fg-2">최근 12달, 달마다</p>
      <div className="grid grid-cols-12 items-center gap-1" role="img" aria-label="최근 12달 진영별 처분 사건 수">
        {months.map((m) => (
          <div key={m.month} className="flex flex-col items-center" title={`${label(m.month)} · ${BLUE.label} ${m.blue}건 · ${RED.label} ${m.red}건`}>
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

export function CampBoard({
  data,
  variant = "card",
  chromeTop = 56,
}: {
  data: CampBoardData;
  variant?: "card" | "full";
  /** full 일 때 위에 고정된 메뉴 높이(px). 첫 화면 높이에서 이만큼 뺀다 */
  chromeTop?: number;
}) {
  const full = variant === "full";
  // 글씨 폭 — 카드면 카드 안쪽 여백, 전체 화면이면 페이지 본문 폭에 맞춘다
  const inner = full ? "mx-auto w-full max-w-6xl px-4 md:px-8" : "";
  const [view, setView] = useState<ScoreView>("recent");
  const v = data.views[view];
  const { rows } = v;
  const n = v.blue + v.red;
  const split = n > 0 ? v.bluePct / 100 : 0.5;
  const at = split * 100;
  // 폰의 세로 판 — 셰이더와 같은 식으로 경계를 가운데 쪽으로 누른다. 위에서부터 잰 경계 자리(%)
  const atV = (1 - Math.min(0.72, Math.max(0.28, 0.5 + (split - 0.5) * 0.7))) * 100;

  return (
    <section
      data-theme="dark"
      aria-labelledby="camp-board-title"
      className={
        full
          ? "relative overflow-hidden bg-[#0a0a0e] text-fg"
          : "relative overflow-hidden rounded-[28px] border border-white/10 bg-[#0a0a0e] text-fg"
      }
    >
      {/* 맨 위 — 두 먹물이 비율 자리에서 맞부딪치는 화면. 숫자는 그 위에 얇게 얹는다 */}
      <div
        className={
          full
            // 폰에서는 판을 화면 절반쯤으로 — 첫 화면 전체를 판이 차지해 사안 목록이 두 번째 화면부터 나왔다
            // (2026-12-20 UX 점검, UX 기준 '고칠 순서' 1번). PC는 사용자 요청(12-16)대로 첫 화면 가득
            // 폰에서는 높이를 '최소'로만 준다. 고정 높이면 큰 숫자 둘과 한 줄 요약이 판보다 길 때
            // 요약 문장이 판 밖으로 흘러 아래 '읽는 법' 줄과 겹쳤다 (2026-12-21 사용자 제보)
            ? "relative flex min-h-[max(340px,52svh)] touch-pan-y select-none flex-col md:block md:h-[var(--board-h)] md:min-h-[520px]"
            : "relative h-[400px] touch-pan-y select-none sm:h-[440px] md:h-[500px]"
        }
        style={full ? ({ "--board-h": `calc(100svh - ${chromeTop}px)` } as CSSProperties) : undefined}
      >
        {/* WebGL 이 없거나 셰이더가 뜨기 전에 보이는 바탕 — 같은 자리에서 나뉜 그라데이션 */}
        <div
          aria-hidden
          className={full ? "absolute inset-0 hidden md:block" : "absolute inset-0"}
          style={{
            background: `linear-gradient(90deg, #0a0a0e 0%, ${BLUE.primary}55 ${Math.max(0, at - 22)}%, ${BLUE.glow}cc ${Math.max(0, at - 2)}%, #ffffffdd ${at}%, ${RED.glow}cc ${Math.min(100, at + 2)}%, ${RED.primary}55 ${Math.min(100, at + 22)}%, #0a0a0e 100%)`,
          }}
        />
        {full && (
          <div
            aria-hidden
            className="absolute inset-0 md:hidden"
            style={{
              background: `linear-gradient(180deg, #0a0a0e 0%, ${RED.primary}55 ${Math.max(0, atV - 22)}%, ${RED.glow}cc ${Math.max(0, atV - 1.5)}%, #ffffffdd ${atV}%, ${BLUE.glow}cc ${Math.min(100, atV + 1.5)}%, ${BLUE.primary}55 ${Math.min(100, atV + 22)}%, #0a0a0e 100%)`,
            }}
          />
        )}
        <CampField
          split={split}
          vertical={full}
          colors={{ blue: BLUE.primary, blueHi: "#4f8dff", red: RED.primary, redHi: "#ff5a4a" }}
          className="absolute inset-0 h-full w-full"
        />
        {/* 글씨가 읽히도록 위·아래만 살짝 어둡게 */}
        <div
          aria-hidden
          className={
            full
              ? // 폰의 세로 판은 아래가 파랑 자리라 덜 어둡게 덮는다
                "pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(6,6,10,0.45)_0%,transparent_16%,transparent_72%,rgba(10,10,14,0.45)_93%,#0a0a0e_100%)] md:bg-[linear-gradient(180deg,rgba(6,6,10,0.5)_0%,transparent_22%,transparent_58%,rgba(10,10,14,0.75)_88%,#0a0a0e_100%)]"
              : "pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(6,6,10,0.55)_0%,transparent_28%,transparent_55%,rgba(6,6,10,0.7)_100%)]"
          }
        />

        <div
          className={
            full
              ? `pointer-events-none relative flex flex-1 flex-col justify-between py-6 md:absolute md:inset-0 md:py-10 ${inner}`
              : "pointer-events-none absolute inset-0 flex flex-col justify-between p-5 md:p-9"
          }
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="m-0 text-[11px] font-semibold tracking-[0.04em] text-white/60">공식 처분 기준</p>
              <h2 id="camp-board-title" className="m-0 mt-1.5 text-[18px] font-semibold tracking-[-0.01em] text-white md:text-[20px]">
                진영별 처분 비율
              </h2>
            </div>
            <div className="pointer-events-auto rounded-xl bg-black/25 backdrop-blur-md">
              <ViewTabs current={view} onChange={setView} />
            </div>
          </div>

          {/* 폰의 세로 판 — 국민의힘은 위쪽 빨강 자리, 왼쪽에 */}
          {full && (
            <div className="mt-5 flex-1 md:hidden">
              <Side side="red" align="left" pct={v.redPct} count={v.red} big />
            </div>
          )}

          <div>
            <div className={full ? "hidden items-end justify-between gap-4 md:flex" : "flex items-end justify-between gap-4"}>
              <Side side="blue" pct={v.bluePct} count={v.blue} big={full} />
              <Side side="red" pct={v.redPct} count={v.red} big={full} />
            </div>
            {/* 폰의 세로 판 — 더불어민주당은 아래쪽 파랑 자리, 오른쪽에 */}
            {full && (
              <div className="flex justify-end md:hidden">
                <Side side="blue" align="right" pct={v.bluePct} count={v.blue} big />
              </div>
            )}
            <p className="m-0 mt-4 text-center text-[12px] text-white/70 md:text-[13px]" aria-live="polite">
              {headline(view, v.bluePct, v.redPct, n)}
            </p>
          </div>
        </div>
      </div>

      <div className={full ? `${inner} pb-6 pt-2 md:pb-10` : "px-5 pb-6 pt-5 md:px-9 md:pb-8"}>
        <p className={full ? "m-0 hidden text-caption text-fg-3 md:block" : "m-0 text-caption text-fg-3"}>
          기소·판결 같은 공식 처분을 사건 단위로 셉니다. 같은 사건은 단계가 바뀌어도 한 번만 세고, 무죄로 끝나면 뺍니다. 두 빛이 만나는 자리가{" "}
          {full ? (
            <>
              <span className="md:hidden">위로</span>
              <span className="hidden md:inline">오른쪽으로</span>
            </>
          ) : (
            "오른쪽으로"
          )}{" "}
          갈수록 {BLUE.label} 쪽 사건이 많아요.
          {n > 0 && n < 20 && ` 이 기간 사건은 ${n}건뿐이라 한 건만 늘어도 크게 움직여요.`}
          {view !== "alltime" && data.undated > 0 && ` 결정 날짜를 확인 못 한 ${data.undated}건은 역대에만 넣었어요.`}
        </p>

        <details className={full ? "group mt-0 pt-2 md:mt-4 md:border-t md:border-white/10 md:pt-4" : "group mt-4 border-t border-white/10 pt-4"}>
          <summary className="flex cursor-pointer list-none items-center justify-between text-caption font-semibold text-fg-2 hover:text-white [&::-webkit-details-marker]:hidden">
            <span>{full && <span className="md:hidden">읽는 법 · </span>}어느 단계까지 갔나 · 달마다 보기</span>
            <span aria-hidden className="text-[16px] font-light text-fg-3 transition-transform group-open:rotate-45">+</span>
          </summary>
          {full && (
            <p className="m-0 mt-4 text-caption text-fg-3 md:hidden">
              기소·판결 같은 공식 처분을 사건 단위로 셉니다. 같은 사건은 단계가 바뀌어도 한 번만 세고, 무죄로 끝나면 뺍니다. 두 빛이 만나는 자리가 위로 갈수록 {BLUE.label} 쪽 사건이 많아요.
              {n > 0 && n < 20 && ` 이 기간 사건은 ${n}건뿐이라 한 건만 늘어도 크게 움직여요.`}
            </p>
          )}
          <div className="mt-5 grid grid-cols-1 gap-7 md:grid-cols-2 md:gap-10">
            <Butterfly rows={rows} />
            <Months months={data.months} />
          </div>
        </details>

        <div className="mt-4 flex flex-col gap-3 border-t border-white/10 pt-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-1 text-caption text-fg-3 sm:flex-row sm:gap-4">
            {(["blue", "red"] as const).map((side) => {
              const l = data.latest[side];
              if (!l) return null;
              const c = side === "blue" ? BLUE : RED;
              return (
                <Link key={side} href={`/issues/${l.id}`} className="group inline-flex items-center gap-1.5 hover:text-white">
                  <span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: c.glow }} />
                  <span>최근 결정</span>
                  <span className="font-semibold text-fg-2 group-hover:underline">{l.actor ?? c.label}</span>
                  <span>{l.label} · {kstDay(l.at)}</span>
                </Link>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-caption">
            <span className="text-fg-4">처분 사건 {data.total}건 기준</span>
            <ShareRatio
              text={`${SCORE_VIEW_LABELS[view]} 처분 사건 ${BLUE.label} ${v.bluePct}% · ${RED.label} ${v.redPct}%`}
            />
            <Link href="/about#formula" className="shrink-0 text-fg-2 transition-colors hover:text-white">
              어떻게 세나요? →
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
