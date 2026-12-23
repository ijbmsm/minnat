"use client";

import type { CSSProperties, ReactNode } from "react";
import { STEM_DATA, BRANCH_DATA, type Stem, type Branch, type Element } from "@/lib/saju/constants";
import { INK } from "@/lib/saju-ink";
import { animalPath } from "@/lib/saju/animals";

/**
 * 사주 화면의 그림 조각들. 기둥 타일은 오행 색(--sj-el-*)을 따르고,
 * 풀이 종류 그림은 금니화 한 화풍의 정적 webp 를 쓴다.
 */

const SERIF = "var(--font-noto-serif-kr), serif";

export const EL_VAR: Record<Element, string> = {
  목: "var(--sj-el-wood)",
  화: "var(--sj-el-fire)",
  토: "var(--sj-el-earth)",
  금: "var(--sj-el-metal)",
  수: "var(--sj-el-water)",
};

export function elSoft(el: Element, pct = 14): string {
  return `color-mix(in srgb, ${EL_VAR[el]} ${pct}%, transparent)`;
}

// ── 열두 동물 — 지지(일지)를 그림으로. 파일 목록은 lib/saju/animals ──

export function animalSrc(branch: Branch): string {
  return animalPath(branch);
}

/** 동물 그림만 (글자 옆 작은 아이콘) */
export function AnimalIcon({ branch, size = 18, style }: { branch: Branch; size?: number; style?: CSSProperties }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- 1~4KB 정적 SVG, 최적화할 것이 없다
    <img
      src={animalSrc(branch)}
      alt=""
      aria-hidden
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      style={{ display: "inline-block", verticalAlign: "middle", flexShrink: 0, ...style }}
    />
  );
}

/** 오행 색 동그라미 안의 동물 — 일주를 한눈에 */
export function AnimalBadge({ branch, size = 64, style }: { branch: Branch; size?: number; style?: CSSProperties }) {
  return (
    <span
      role="img"
      aria-label={BRANCH_DATA[branch].animal}
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        // 2026-12-22: 오행 색 동그라미 → 중립 회색. 색이 한 화면에 너무 많았다
        background: INK.panel,
        boxShadow: `inset 0 0 0 1px ${INK.cardLine}`,
        ...style,
      }}
    >
      <AnimalIcon branch={branch} size={Math.round(size * 0.62)} />
    </span>
  );
}

// ── 원국 한 기둥 — 천간(위)·지지(아래)를 오행 색 칸으로 ──

export function PillarTile({
  label,
  stem,
  branch,
  highlight = false,
  size = "md",
  delay = 0,
}: {
  label: string;
  stem?: Stem | null;
  branch?: Branch | null;
  highlight?: boolean;
  size?: "sm" | "md";
  /** 채워질 때 나타나는 순서(초) */
  delay?: number;
}) {
  const sm = size === "sm";
  const cell = (ch: string | null, el: Element | null, sub: string | null, top: boolean) => {
    const filled = !!ch && !!el;
    return (
      <span
        key={`${ch ?? "q"}-${top}`}
        className={filled ? "sj-tile-in" : undefined}
        style={{
          animationDelay: filled ? `${delay + (top ? 0 : 0.08)}s` : undefined,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 1,
          height: sm ? 40 : 58,
          borderRadius: sm ? 8 : 10,
          // 2026-12-22: 칸마다 오행 색을 칠하던 것을 먹 글자로. 오행은 아래 작은 글자로만 알린다
          background: filled ? INK.panel : "transparent",
          border: filled
            ? `1px solid ${INK.cardLine}`
            : `1px dashed ${INK.cardLine}`,
          color: filled ? INK.ink : INK.ink28,
          fontFamily: SERIF,
          lineHeight: 1,
        }}
      >
        <span style={{ fontSize: sm ? 18 : 26, fontWeight: 600 }}>{ch ?? "?"}</span>
        {!sm && sub && (
          <span style={{ fontSize: 10.5, fontFamily: "var(--font-sans, sans-serif)", color: INK.ink45, letterSpacing: 0 }}>
            {sub}
          </span>
        )}
      </span>
    );
  };
  const s = stem ? STEM_DATA[stem] : null;
  const b = branch ? BRANCH_DATA[branch] : null;
  return (
    <span
      style={{
        display: "flex",
        flexDirection: "column",
        gap: sm ? 4 : 5,
        padding: sm ? 4 : 5,
        borderRadius: sm ? 11 : 12,
        background: "transparent",
        boxShadow: highlight ? `inset 0 0 0 1px ${INK.ink28}` : "none",
        minWidth: 0,
      }}
    >
      <span
        style={{
          textAlign: "center",
          fontSize: sm ? 10.5 : 11.5,
          fontFamily: "var(--font-sans, sans-serif)",
          fontWeight: highlight ? 700 : 500,
          color: highlight ? INK.ink : INK.ink45,
          paddingTop: 2,
        }}
      >
        {label}
      </span>
      {cell(stem ?? null, s?.element ?? null, s ? `${s.hanja} · ${s.element}` : null, true)}
      {cell(branch ?? null, b?.element ?? null, b ? `${b.hanja} · ${b.animal}` : null, false)}
    </span>
  );
}

// ── 원국 표 한 장 — 만세력·영어/일본어 풀이가 같이 쓴다 (docs/saju-style.md §4 "사주 기둥") ──

export interface PillarCol {
  key: string;
  /** 머리 글씨 (시주·일주…) */
  label: string;
  stem: Stem | null;
  branch: Branch | null;
  /** 일주 — 옅은 금색 바탕 */
  isSelf?: boolean;
  /** 천간 위 작은 글씨 (보통 천간 십신) */
  top?: string;
  /** 천간 아래 작은 글씨 (이름·오행) */
  stemSub?: string;
  /** 지지 아래 작은 글씨 (이름·동물) */
  branchSub?: string;
  /** 맨 아래 작은 글씨 (보통 지지 십신) */
  bottom?: string;
}

export interface PillarExtraRow {
  label: string;
  cells: ReactNode[];
}

/**
 * 시·일·월·년 네 칸. 한자는 오행 색 글자, 일주 칸만 옅은 강조색 바탕(--sj-accent, 없으면 금색). 칸 색칠·왼쪽 색 테두리는 쓰지 않는다.
 * gutter 를 주면 왼쪽에 줄 이름(십신·천간…)이 붙는다.
 */
export function PillarColumns({ cols, extraRows = [], gutter, serif = SERIF, ariaLabel }: {
  cols: PillarCol[];
  extraRows?: PillarExtraRow[];
  /** 왼쪽 줄 이름 칸 너비(px). 없으면 줄 이름 없이 네 칸만 */
  gutter?: number;
  serif?: string;
  ariaLabel?: string;
}) {
  const grid: CSSProperties = { display: "grid", gridTemplateColumns: `${gutter ? `${gutter}px ` : ""}repeat(${cols.length}, 1fr)` };
  const self = (c: PillarCol): CSSProperties => ({ background: c.isSelf ? "color-mix(in srgb, var(--sj-accent, var(--sj-gold)) 6%, transparent)" : "transparent" });
  const small: CSSProperties = { fontFamily: "var(--font-sans, sans-serif)", fontSize: 12, color: INK.ink70, lineHeight: 1.4, wordBreak: "keep-all" };
  const big = (el: Element | null): CSSProperties => ({ fontFamily: serif, fontSize: 30, fontWeight: 600, lineHeight: 1.15, color: el ? EL_VAR[el] : INK.ink28 });
  const gut = (t: string) => gutter ? <div style={{ ...small, color: INK.ink45, fontWeight: 600, padding: "8px 4px", alignSelf: "center" }}>{t}</div> : null;
  const line = `1px solid ${INK.hair}`;
  return (
    <div role="table" aria-label={ariaLabel} style={{ borderTop: line, borderBottom: line }}>
      <div role="row" style={{ ...grid, borderBottom: line }}>
        {gutter ? <div /> : null}
        {cols.map(c => (
          <div role="columnheader" key={c.key} style={{ ...self(c), ...small, textAlign: "center", padding: "8px 2px", color: c.isSelf ? INK.ink : INK.ink45, fontWeight: c.isSelf ? 700 : 500 }}>{c.label}</div>
        ))}
      </div>
      <div role="row" style={grid}>
        {gut("천간")}
        {cols.map(c => {
          const s = c.stem ? STEM_DATA[c.stem] : null;
          return (
            <div role="cell" key={c.key} style={{ ...self(c), textAlign: "center", padding: "10px 2px 6px" }}>
              <div style={{ ...small, color: INK.ink45, minHeight: 17 }}>{c.top ?? ""}</div>
              <div style={big(s?.element ?? null)}>{s ? s.hanja : "?"}</div>
              {c.stemSub && <div style={small}>{c.stemSub}</div>}
            </div>
          );
        })}
      </div>
      <div role="row" style={grid}>
        {gut("지지")}
        {cols.map(c => {
          const b = c.branch ? BRANCH_DATA[c.branch] : null;
          return (
            <div role="cell" key={c.key} style={{ ...self(c), textAlign: "center", padding: "6px 2px 10px" }}>
              <div style={big(b?.element ?? null)}>{b ? b.hanja : "?"}</div>
              {c.branchSub && <div style={small}>{c.branchSub}</div>}
              <div style={{ ...small, color: INK.ink45, minHeight: 17, marginTop: 2 }}>{c.bottom ?? ""}</div>
            </div>
          );
        })}
      </div>
      {extraRows.map(r => (
        <div role="row" key={r.label} style={{ ...grid, borderTop: line }}>
          {gut(r.label)}
          {r.cells.map((cell, i) => (
            <div role="cell" key={cols[i]?.key ?? i} style={{ ...(cols[i] ? self(cols[i]) : {}), ...small, textAlign: "center", padding: "8px 2px" }}>{cell}</div>
          ))}
        </div>
      ))}
    </div>
  );
}

// ── 풀이 종류별 그림 ──

export type SajuArtKind = "full" | "today" | "love" | "career" | "compat";

/**
 * 금니화(남색 비단에 금선) 한 화풍으로 그린 그림. public/saju/art/{kind}-{480,960}.webp.
 * 직업·궁합 그림의 프롬프트는 art-src/prompts/ 에 있다. 실행 중에 만들지 않고 정적 파일만 쓴다.
 */
const ART: Record<SajuArtKind, { alt: string }> = {
  full: { alt: "북두칠성 아래 소나무와 학" },
  today: { alt: "다섯 봉우리 사이로 뜨는 해 — 일월오봉도" },
  love: { alt: "붉은 실로 이어진 원앙 한 쌍" },
  career: { alt: "폭포를 거슬러 뛰어오르는 잉어" },
  compat: { alt: "가지가 하나로 이어진 두 나무와 새 한 쌍 — 연리지" },
};
const ART_W = 960;
const ART_H = 644;

export function SajuArt({
  kind,
  sizes = "(max-width: 760px) 50vw, 360px",
  eager = false,
  position = "50% 72%",
  style,
}: {
  kind: SajuArtKind;
  sizes?: string;
  eager?: boolean;
  /** object-position — 그림의 주제가 아래쪽에 있어 기본은 아래로 조금 내린다 */
  position?: string;
  style?: CSSProperties;
}) {
  const a = ART[kind];
  const base = `/saju/art/${kind}`;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- 미리 줄여 둔 정적 webp. 이미지 최적화 서버를 거칠 필요가 없다
    <img
      src={`${base}-960.webp`}
      srcSet={`${base}-480.webp 480w, ${base}-960.webp 960w`}
      sizes={sizes}
      width={ART_W}
      height={ART_H}
      alt={a.alt}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      style={{
        display: "block",
        width: "100%",
        height: "100%",
        objectFit: "cover",
        objectPosition: position,
        background: "#121522",
        ...style,
      }}
    />
  );
}
