"use client";

/**
 * 풀이 글 옆에 붙는 그림 조각들 — 엔진이 계산한 값을 글과 같은 자리에서 보여 준다.
 *
 * 2026-12-16 사이트 주인 피드백: "풀이가 너무 적고, 좋은 사주 플랫폼이라는 느낌이 안 든다".
 * 대운·세운·신살·오행·행운 값은 이미 계산돼 있었지만 따로 떨어진 탭과 접힌 칸 안에 있었다.
 * 여기 조각들은 풀이 카드(라벨별)와 만세력·올해 탭이 같이 쓴다.
 *
 * 색은 사주 화면 토큰(--sj-*)만 쓴다 — 라이트·다크 둘 다 맞게. 행운 색 견본만 실제 색을 칠한다.
 */
import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import { INK, mix } from "@/lib/saju-ink";
import { EL_VAR } from "./saju-visual";
import { STEM_DATA, BRANCH_DATA, type Element, type Stem, type Branch } from "@/lib/saju/constants";
import type { FourPillars } from "@/lib/saju/engine";
import type { AdvancedAnalysis } from "@/lib/saju/advanced";
import { getSipshin } from "@/lib/saju/sipshin";
import { sinsalOf, type SinsalResult } from "@/lib/saju/chart";
import { luckyFor, type LuckyCard } from "@/lib/saju/lucky";
import {
  DAEUN_PLAIN, SIPSHIN_PLAIN, SINSAL_PLAIN, relationSinsal, uniqueSinsal, yearFlow, type YearFlow,
} from "@/lib/saju/plain-flow";
import { kstYear } from "@/lib/saju/time";

const SANS = 'var(--font-sans), "Apple SD Gothic Neo", sans-serif';
const SERIF = 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif';
const MONO = 'var(--font-ibm-plex-mono), "Courier New", monospace';

const OH_ORDER: Element[] = ["목", "화", "토", "금", "수"];
const OH_WORD: Record<Element, string> = { 목: "나무", 화: "불", 토: "흙", 금: "쇠", 수: "물" };

/** 받침 있으면 a, 없으면 b — "흙이" / "나무가" */
function josa(word: string, a: string, b: string): string {
  const c = word.charCodeAt(word.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return a;
  return (c - 0xac00) % 28 ? a : b;
}

// ── 데이터 ──

/** 풀이 카드 옆 그림에 필요한 값 — 원국에서 한 번만 만든다. */
export interface RichData {
  dayStem: Stem;
  elements: { el: Element; count: number }[];
  lucky: LuckyCard | null;
  sinsal: SinsalResult[];
  daeun: FourPillars["daeun"];
  birthYear: number;
  currentYear: number;
  thisYear: YearFlow;
  nextYear: YearFlow;
}

export function buildRichData(fp: FourPillars, advanced: AdvancedAnalysis, elements: { el: Element; count: number }[]): RichData {
  const currentYear = kstYear(); // AI 풀이(세운)와 같은 KST 연도
  return {
    dayStem: fp.day.stem,
    elements,
    lucky: luckyFor(advanced.yongSin.yongsin, advanced.strengths.scores),
    sinsal: sinsalOf(fp),
    daeun: fp.daeun,
    birthYear: fp.trace.sajuYear,
    currentYear,
    thisYear: yearFlow(fp.day.stem, currentYear),
    nextYear: yearFlow(fp.day.stem, currentYear + 1),
  };
}

// ── 작은 공용 조각 ──

function Caption({ children }: { children: ReactNode }) {
  return (
    <p style={{ margin: 0, fontFamily: SANS, fontSize: 12.5, fontWeight: 700, color: INK.ink45, letterSpacing: 0.2 }}>
      {children}
    </p>
  );
}

function Gz({ stem, branch, size }: { stem: string; branch: string; stemEl: Element; branchEl: Element; size: number }) {
  return (
    <span style={{ fontFamily: SERIF, fontSize: size, fontWeight: 500, lineHeight: 1, whiteSpace: "nowrap" }}>
      <span>{stem}</span>
      <span>{branch}</span>
    </span>
  );
}

// ── 1. 행운 카드 ──

function Swatch({ hex, size = 28 }: { hex: string; size?: number }) {
  // 흰색은 라이트에서, 검정은 다크에서 안 보인다 — 테두리를 늘 같이 그린다
  return (
    <span aria-hidden style={{ display: "inline-block", flex: "0 0 auto", width: size, height: size, borderRadius: "50%",
      background: hex, border: `1px solid ${INK.cardLine}`, boxShadow: `inset 0 0 0 2px ${mix(INK.bgRaise, 0x55)}` }} />
  );
}

const DIR_DEG: Record<string, number | null> = { 북쪽: 0, 동쪽: 90, 남쪽: 180, 서쪽: 270, 가운데: null };

/** 방향 나침반 — 바늘이 그 방향을 가리킨다. '가운데'면 바늘 없이 가운데 점. */
function Compass({ dir, size }: { dir: string; size: number }) {
  const deg = DIR_DEG[dir] ?? null;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden style={{ display: "block", flex: "0 0 auto" }}>
      <circle cx="32" cy="32" r="29" fill="none" stroke={INK.cardLine} strokeWidth="1.5" />
      <circle cx="32" cy="32" r="22" fill="none" stroke={INK.hair} strokeWidth="1" />
      {["북", "동", "남", "서"].map((k, i) => {
        const a = (i * 90 - 90) * Math.PI / 180;
        return <text key={k} x={32 + Math.cos(a) * 25.5} y={32 + Math.sin(a) * 25.5 + 3} textAnchor="middle"
          style={{ fontFamily: SANS, fontSize: 7.5, fill: INK.ink45 }}>{k}</text>;
      })}
      {deg === null
        ? <circle cx="32" cy="32" r="6" fill={INK.gold} />
        : <g transform={`rotate(${deg} 32 32)`}>
            <path d="M32 11 L37 33 L32 30 L27 33 Z" fill={INK.gold} />
            <path d="M32 53 L37 31 L32 34 L27 31 Z" fill={INK.ink28} />
          </g>}
      <circle cx="32" cy="32" r="2.2" fill={INK.bgRaise} stroke={INK.gold} strokeWidth="1" />
    </svg>
  );
}

/**
 * 처방 카드 맨 끝 — 결과의 마무리. 색은 실제 견본으로, 숫자·방향은 크게 (2026-12-22 "왜케 하찮게 생겼냐").
 * 금색 테두리 한 줄과 옅은 금빛 바탕만 쓴다 (왼쪽 색 띠 없음).
 */
export function LuckyCardView({ lucky, m }: { lucky: LuckyCard; m: boolean }) {
  const cell = { display: "flex", flexDirection: "column" as const, alignItems: "center", gap: m ? 8 : 10,
    padding: m ? "14px 6px 12px" : "18px 10px 16px", borderRadius: 12, background: INK.card, border: `1px solid ${INK.hair}`, minWidth: 0 };
  const key = { fontFamily: SANS, fontSize: 12, color: INK.ink45, letterSpacing: 0.2 };
  const big = { fontFamily: SERIF, fontWeight: 700, color: INK.ink, lineHeight: 1.1, wordBreak: "keep-all" as const, textAlign: "center" as const };
  const icon = m ? 44 : 60;
  return (
    <div style={{ marginTop: 22, padding: m ? "18px 14px 16px" : "24px 24px 20px", borderRadius: 16,
      border: `1px solid ${mix(INK.gold, 0.45)}`,
      background: `radial-gradient(120% 90% at 50% 0%, ${mix(INK.gold, 0.10)}, transparent 70%), ${INK.bgRaise}` }}>
      <div style={{ textAlign: "center" }}>
        <p style={{ margin: 0, fontFamily: SANS, fontSize: 12.5, fontWeight: 700, letterSpacing: 1.5, color: INK.gold }}>행운 카드</p>
        <p style={{ margin: "6px 0 0", fontFamily: SERIF, fontSize: m ? 18 : 21, fontWeight: 700, color: INK.ink, lineHeight: 1.4, wordBreak: "keep-all" }}>
          {OH_WORD[lucky.element]} 기운을 곁에 두세요
        </p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: m ? 6 : 10, marginTop: m ? 14 : 18 }}>
        <div style={cell}>
          <span style={key}>색</span>
          <Swatch hex={lucky.colorHex} size={icon} />
          <span style={{ ...big, fontSize: m ? 18 : 22 }}>{lucky.color}</span>
        </div>
        <div style={cell}>
          <span style={key}>숫자</span>
          <span style={{ height: icon, display: "flex", alignItems: "center", fontFamily: SERIF, fontWeight: 700,
            fontSize: m ? 34 : 46, color: INK.gold, letterSpacing: -0.5, lineHeight: 1 }}>
            {lucky.numbers.join("·")}
          </span>
          <span style={{ ...big, fontSize: m ? 13 : 14, fontWeight: 500, color: INK.ink70, fontFamily: SANS }}>
            날짜·번호 고를 때
          </span>
        </div>
        <div style={cell}>
          <span style={key}>방향</span>
          <Compass dir={lucky.direction} size={icon} />
          <span style={{ ...big, fontSize: m ? 18 : 22 }}>{lucky.direction}</span>
        </div>
      </div>
      <p style={{ margin: m ? "14px 2px 0" : "16px 4px 0", fontFamily: SANS, fontSize: m ? 14 : 14.5, lineHeight: 1.7, color: INK.ink70, wordBreak: "keep-all", textAlign: "center" }}>
        {lucky.plainLine}
      </p>
    </div>
  );
}

/** 한눈에 보기 맨 아래 — 한 줄짜리. */
export function LuckyRow({ lucky }: { lucky: LuckyCard }) {
  return (
    <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 10,
      border: `1px solid ${INK.hair}` }}>
      <Swatch hex={lucky.colorHex} size={26} />
      <div style={{ minWidth: 0 }}>
        <p style={{ margin: 0, fontFamily: SANS, fontSize: 12.5, fontWeight: 700, color: INK.ink45 }}>나에게 맞는 색·숫자·방향</p>
        <p style={{ margin: "2px 0 0", fontFamily: SANS, fontSize: 15, color: INK.ink, wordBreak: "keep-all" }}>
          {lucky.color} · {lucky.numbers.join(", ")} · {lucky.direction}
        </p>
      </div>
    </div>
  );
}

// ── 2. 오행 막대 ──

/** 다섯 기운 비율 — 한 줄 막대 + 범례. 오행 탭과 오행 풀이 카드가 같이 쓴다. */
export function OhaengStackBar({ elements, m, height = 12, nameOf, showCount = false }: {
  elements: { el: Element; count: number }[]; m: boolean; height?: number;
  /** 범례 이름 — 영어·일본어 화면은 바꿔 넣는다. 기본은 목·화·토·금·수 */
  nameOf?: (el: Element) => string;
  /** 비율 대신 글자 개수를 보인다 (만세력) */
  showCount?: boolean;
}) {
  const total = elements.reduce((s, e) => s + e.count, 0);
  const pct = (el: Element) => {
    const e = elements.find(x => x.el === el);
    return total > 0 && e ? (e.count / total) * 100 : 0;
  };
  const countOf = (el: Element) => elements.find(x => x.el === el)?.count ?? 0;
  return (
    <div>
      <div role="img" aria-label={OH_ORDER.map(el => `${el} ${Math.round(pct(el))}%`).join(", ")}
        style={{ display: "flex", height, borderRadius: height / 2, overflow: "hidden", border: `1px solid ${INK.cardLine}` }}>
        {OH_ORDER.map(el => <div key={el} style={{ width: `${pct(el)}%`, background: EL_VAR[el], opacity: 0.85 }} />)}
      </div>
      <div style={{ display: "flex", marginTop: 10 }}>
        {OH_ORDER.map(el => (
          <div key={el} style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 5 }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: EL_VAR[el], display: "inline-block" }} />
              <span style={{ fontFamily: SANS, fontSize: m ? 13 : 14, fontWeight: 600, color: INK.ink }}>{nameOf ? nameOf(el) : el}</span>
              {!m && <span style={{ fontSize: 11, color: INK.ink45, fontFamily: MONO }}>{showCount ? countOf(el) : `${Math.round(pct(el))}%`}</span>}
            </div>
            {m && <div style={{ fontSize: 11, color: INK.ink45, fontFamily: MONO, marginLeft: 12 }}>{showCount ? countOf(el) : `${Math.round(pct(el))}%`}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}

/** 오행 풀이 카드 안 — 막대 + 제일 많은/없는 기운 한 줄. */
function OhaengEvidence({ data, m }: { data: RichData; m: boolean }) {
  const total = data.elements.reduce((s, e) => s + e.count, 0);
  if (total === 0) return null;
  const top = data.elements.reduce((a, b) => (b.count > a.count ? b : a));
  const zero = data.elements.filter(e => e.count === 0).map(e => e.el);
  return (
    <div style={{ marginBottom: 18, padding: m ? "14px 14px" : "16px 18px", borderRadius: 10, border: `1px solid ${INK.hair}`, background: INK.card }}>
      <Caption>내 여덟 글자 속 다섯 기운</Caption>
      <div style={{ marginTop: 12 }}><OhaengStackBar elements={data.elements} m={m} height={10} /></div>
      <p style={{ margin: "10px 0 0", fontFamily: SANS, fontSize: 13.5, lineHeight: 1.6, color: INK.ink70, wordBreak: "keep-all" }}>
        <b style={{ color: INK.ink, fontWeight: 700 }}>{top.el}({OH_WORD[top.el]})</b>{josa(OH_WORD[top.el], "이", "가")} 가장 많아요
        {zero.length > 0 && <>, {zero.map(el => `${el}(${OH_WORD[el]})`).join("·")}{josa(OH_WORD[zero[zero.length - 1]], "은", "는")} 원래 글자에는 없어요</>}.
      </p>
    </div>
  );
}

// ── 올해·내년 타일 ──

export function YearTile({ flow, label, m }: { flow: YearFlow; label: string; m: boolean }) {
  return (
    <div style={{ marginBottom: 18, display: "flex", alignItems: "center", gap: m ? 14 : 18,
      padding: m ? "14px 14px" : "16px 18px", borderRadius: 10, border: `1px solid ${INK.hair}`, background: INK.card }}>
      <div style={{ flex: "0 0 auto", textAlign: "center", minWidth: m ? 64 : 76 }}>
        <div style={{ fontFamily: MONO, fontSize: 12, color: INK.ink45 }}>{flow.year} · {label}</div>
        <div style={{ marginTop: 6 }}>
          <Gz stem={flow.stem} branch={flow.branch} stemEl={flow.stemElement} branchEl={flow.branchElement} size={m ? 32 : 36} />
        </div>
      </div>
      <div style={{ width: 1, alignSelf: "stretch", background: INK.hair }} />
      <div style={{ minWidth: 0 }}>
        <p style={{ margin: 0, fontFamily: SANS, fontSize: m ? 15.5 : 16, fontWeight: 700, color: INK.ink, lineHeight: 1.45, wordBreak: "keep-all" }}>
          {flow.phrase}
        </p>
        <p style={{ margin: "6px 0 0", fontFamily: SANS, fontSize: 13, lineHeight: 1.55, color: INK.ink70, wordBreak: "keep-all" }}>
          들어오는 기운 · {SIPSHIN_PLAIN[flow.sipshinStem]}
        </p>
        <p style={{ margin: "4px 0 0", fontFamily: SANS, fontSize: 12, color: INK.ink45 }}>
          나를 기준으로 {flow.sipshinStem} · {flow.sipshinBranch}
        </p>
      </div>
    </div>
  );
}

// ── 신살 ──

/** 관계 풀이 카드 안 — 사람·매력과 닿는 신살만 칩으로. */
function RelationSinsal({ data, m }: { data: RichData; m: boolean }) {
  const items = relationSinsal(data.sinsal);
  if (items.length === 0) return null;
  return (
    <div style={{ marginTop: 18 }}>
      <Caption>내 사주에 있는 관계 신호</Caption>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
        {items.map(s => (
          <div key={s.name} style={{ display: "flex", alignItems: m ? "flex-start" : "center", gap: 10, flexDirection: m ? "column" : "row" }}>
            <span style={{ flex: "0 0 auto", fontFamily: SANS, fontSize: 13.5, fontWeight: 700, color: INK.ink, minWidth: 56 }}>
              {s.name}
            </span>
            <span style={{ fontFamily: SANS, fontSize: 14, lineHeight: 1.55, color: INK.ink70, wordBreak: "keep-all" }}>{s.line}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 만세력 탭 — 신살 전부를 카드로, 한 줄씩. */
export function SinsalCards({ sinsal, m }: { sinsal: SinsalResult[]; m: boolean }) {
  const items = uniqueSinsal(sinsal).filter(s => SINSAL_PLAIN[s.name]);
  if (items.length === 0) return null;
  return (
    <div>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <Caption>내 사주에 있는 신살 · {items.length}개</Caption>
        <span style={{ fontFamily: SANS, fontSize: 12, color: INK.ink45 }}>신살: 글자 조합에서 나오는 성향 표시예요</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: m ? "1fr 1fr" : "repeat(auto-fill, minmax(200px, 1fr))", gap: 8, marginTop: 10 }}>
        {items.map(s => {
          const where = sinsal.filter(x => x.name === s.name).flatMap(x => x.branches);
          return (
            <div key={s.name} style={{ padding: m ? "12px 12px" : "14px 16px", borderRadius: 10, border: `1px solid ${INK.cardLine}`, background: INK.card }}>
              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 6 }}>
                <span style={{ fontFamily: SANS, fontSize: 15, fontWeight: 700, color: INK.ink }}>{s.name}</span>
                <span style={{ fontFamily: SERIF, fontSize: 13, color: INK.ink45 }}>{[...new Set(where)].join("·")}</span>
              </div>
              <p style={{ margin: "6px 0 0", fontFamily: SANS, fontSize: 13.5, lineHeight: 1.55, color: INK.ink70, wordBreak: "keep-all" }}>
                {SINSAL_PLAIN[s.name]}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── 3. 대운 띠 ──

/**
 * 10년 단위 흐름을 가로로. 지금 칸이 보이게 스크롤을 맞춘다.
 * 넘기는 법: 터치 스와이프, 가로 트랙패드, 마우스 휠(띠 위에서 세로 휠 → 가로),
 * 마우스 드래그, 양옆 화살표 버튼. 끝에 닿으면 휠은 다시 페이지를 내린다.
 */
export function DaeunStrip({ data, m }: { data: RichData; m: boolean }) {
  const scroller = useRef<HTMLDivElement>(null);
  const nowRef = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ left: false, right: false });
  const age = data.currentYear - data.birthYear;
  const w = m ? 104 : 118;

  const syncEdge = useCallback(() => {
    const s = scroller.current;
    if (!s) return;
    const left = s.scrollLeft > 2;
    const right = s.scrollLeft + s.clientWidth < s.scrollWidth - 2;
    setEdge(e => (e.left === left && e.right === right ? e : { left, right }));
  }, []);

  useEffect(() => {
    const s = scroller.current, n = nowRef.current;
    if (s && n) s.scrollLeft = Math.max(0, n.offsetLeft - s.offsetLeft - 24);
    syncEdge();
    if (!s) return;
    // 세로 휠을 가로로. React onWheel 은 passive 라 preventDefault 가 안 먹어서 직접 단다.
    const onWheel = (ev: WheelEvent) => {
      if (Math.abs(ev.deltaX) >= Math.abs(ev.deltaY)) return; // 가로 트랙패드는 그대로
      const max = s.scrollWidth - s.clientWidth;
      if (max <= 0) return;
      const next = s.scrollLeft + ev.deltaY;
      if ((ev.deltaY < 0 && s.scrollLeft <= 0) || (ev.deltaY > 0 && s.scrollLeft >= max - 1)) return; // 끝이면 페이지 스크롤
      ev.preventDefault();
      s.scrollLeft = Math.min(max, Math.max(0, next));
    };
    s.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("resize", syncEdge);
    return () => { s.removeEventListener("wheel", onWheel); window.removeEventListener("resize", syncEdge); };
  }, [syncEdge]);

  // 마우스 드래그로 넘기기 (터치는 브라우저 기본 스와이프에 맡긴다)
  const drag = useRef<{ x: number; left: number; id: number } | null>(null);
  const onPointerDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const s = scroller.current;
    if (!s) return;
    drag.current = { x: e.clientX, left: s.scrollLeft, id: e.pointerId };
    s.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current, s = scroller.current;
    if (!d || !s || d.id !== e.pointerId) return;
    s.scrollLeft = d.left - (e.clientX - d.x);
  };
  const endDrag = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current, s = scroller.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (s?.hasPointerCapture(e.pointerId)) s.releasePointerCapture(e.pointerId);
  };

  const page = (dir: 1 | -1) => {
    const s = scroller.current;
    if (!s) return;
    const step = Math.max(w + 8, Math.floor(s.clientWidth / (w + 8)) * (w + 8) - (w + 8));
    s.scrollBy({ left: dir * step, behavior: "smooth" });
  };

  if (data.daeun.length === 0) return null;
  const arrow = (dir: 1 | -1, on: boolean) => (
    <button type="button" onClick={() => page(dir)} disabled={!on}
      aria-label={dir < 0 ? "이전 대운 보기" : "다음 대운 보기"}
      style={{ width: 30, height: 30, borderRadius: 15, border: `1px solid ${INK.hair}`, background: INK.card,
        color: on ? INK.ink70 : INK.ink28, fontFamily: SANS, fontSize: 15, lineHeight: 1, cursor: on ? "pointer" : "default",
        display: "inline-flex", alignItems: "center", justifyContent: "center", padding: 0 }}>
      {dir < 0 ? "‹" : "›"}
    </button>
  );
  return (
    <div style={{ marginBottom: 18 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <Caption>10년마다 바뀌는 큰 흐름 · 대운</Caption>
        {(edge.left || edge.right) && (
          <span style={{ display: "inline-flex", gap: 6 }}>
            {arrow(-1, edge.left)}
            {arrow(1, edge.right)}
          </span>
        )}
      </div>
      <div ref={scroller} onScroll={syncEdge}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag}
        style={{ display: "flex", gap: 8, marginTop: 10, overflowX: "auto", scrollbarWidth: "none", paddingBottom: 4,
          WebkitOverflowScrolling: "touch", touchAction: "pan-x pan-y", overscrollBehaviorX: "contain",
          cursor: edge.left || edge.right ? "grab" : undefined, userSelect: "none" }}>
        {data.daeun.map(d => {
          const cur = age >= d.startAge && age < d.startAge + 10;
          const past = age >= d.startAge + 10;
          const ss = getSipshin(data.dayStem, d.pillar.stem);
          const stemEl = stemElement(d.pillar.stem);
          return (
            <div key={d.startAge} ref={cur ? nowRef : undefined}
              style={{ flex: `0 0 ${w}px`, boxSizing: "border-box", padding: "12px 10px 12px", borderRadius: 10,
                border: `1px solid ${cur ? INK.ink28 : INK.hair}`,
                background: cur ? INK.panel : INK.card, opacity: past ? 0.5 : 1, textAlign: "center" }}>
              <div style={{ fontFamily: SANS, fontSize: 13, fontWeight: 700, color: cur ? INK.ink : INK.ink70 }}>
                {d.startAge}~{d.startAge + 9}세
              </div>
              <div style={{ fontFamily: MONO, fontSize: 11, color: INK.ink45, marginTop: 2 }}>
                {d.startYear}~{String(d.startYear + 9).slice(2)}
              </div>
              <div style={{ margin: "8px 0 6px" }}>
                <Gz stem={d.pillar.stem} branch={d.pillar.branch} stemEl={stemEl} branchEl={branchElement(d.pillar.branch)} size={m ? 24 : 26} />
              </div>
              <div style={{ fontFamily: SANS, fontSize: 12.5, lineHeight: 1.45, color: INK.ink70, wordBreak: "keep-all", minHeight: 36 }}>
                {DAEUN_PLAIN[ss]}
              </div>
              {cur && (
                <span style={{ display: "inline-block", marginTop: 6, fontFamily: SANS, fontSize: 11.5, fontWeight: 700, color: INK.gold }}>지금</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function stemElement(s: Stem): Element { return STEM_DATA[s].element; }
function branchElement(b: Branch): Element { return BRANCH_DATA[b].element; }

// ── 라벨별 붙이기 ──

/**
 * 풀이 카드 라벨에 맞는 근거 그림. 모르는 라벨이면 아무것도 없다.
 * top: 제목 아래·본문 위 / bottom: 본문 아래.
 */
export function sectionExtras(label: string | undefined, data: RichData | null, m: boolean): { top: ReactNode; bottom: ReactNode; lucky: boolean } {
  const none = { top: null, bottom: null, lucky: false };
  if (!data || !label) return none;
  switch (label.trim()) {
    case "오행":     return { ...none, top: <OhaengEvidence data={data} m={m} /> };
    case "올해":     return { ...none, top: <YearTile flow={data.thisYear} label="올해" m={m} /> };
    case "내년":     return { ...none, top: <YearTile flow={data.nextYear} label="내년" m={m} /> };
    case "관계":     return { ...none, bottom: <RelationSinsal data={data} m={m} /> };
    case "인생 흐름": return { ...none, top: <DaeunStrip data={data} m={m} /> };
    case "처방":     return data.lucky ? { top: null, bottom: <LuckyCardView lucky={data.lucky} m={m} />, lucky: true } : none;
    default:         return none;
  }
}
