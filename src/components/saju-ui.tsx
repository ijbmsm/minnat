/**
 * 사주 화면 공용 디자인 세트 — 기준은 종합 풀이 결과 화면(saju-page.tsx 일주 칸, saju-flow.tsx 중요한 날 칸).
 *
 * 2026-12-23 사용자: "디자인 관련된 것들은 그냥 컴포넌트로 정리할 건 정리하고 어느 정도 통일이 되어 있어야 하는데
 * 자꾸 이렇게 매번 바꾸면 어카냐?" — 화면마다 칸·제목·칩을 새로 그리다 2027 정밀 풀이가 "쇠맛"(회색 위 회색,
 * 알약 칩, 분홍 그라데이션)이 났다. 사주 화면의 바깥 틀은 여기 있는 것만 쓴다 (docs/saju-style.md §4).
 *
 * - SajuAccent: 강조색 하나 = 이 사람 일간 오행 색 (--sj-accent). 종합 풀이와 같은 규칙.
 * - SajuCard: 흰 칸 + 얇은 선 + 모서리 14. 칸 안에 칸을 또 두르지 않는다.
 * - SajuSectionHead: 작은 강조색 머리글 + 명조 제목.
 * - SajuKicker: 칸 안 머리글 (강조색 또는 회색).
 * - SajuKeywords: "주관 · 자기 페이스 · 뚝심" 처럼 가운뎃점으로 잇는 글자 줄. 알약 칩 대신.
 * - SajuStat: 칸 안의 작은 숫자 칸 (옅은 회색 바탕, 선 없음). "10년 안 가장 높은 해 / 2027년쯤".
 * - SajuRule: 칸 안 구분선.
 * 금지(검사: __tests__/saju-design-guard.test.ts): 그라데이션 칸, 왼쪽 색 테두리, 화면마다 새로 만든 card 스타일, 알약 칩.
 */
import type { CSSProperties, ReactNode } from "react";
import { INK } from "@/lib/saju-ink";
import { STEM_DATA, type Element, type Stem } from "@/lib/saju/constants";

/**
 * 오행 → 색 변수. saju-visual 의 EL_VAR 와 같은 값이지만 거기서 가져오지 않는다 —
 * saju-visual 은 "use client" 라 서버 화면(2027 샘플)에서 가져오면 값 대신 참조가 와서 강조색이 안 먹었다.
 */
export const EL_COLOR: Record<Element, string> = {
  목: "var(--sj-el-wood)", 화: "var(--sj-el-fire)", 토: "var(--sj-el-earth)", 금: "var(--sj-el-metal)", 수: "var(--sj-el-water)",
};

export const SAJU_SERIF = 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif';
export const SAJU_SANS = 'var(--font-sans), "Apple SD Gothic Neo", sans-serif';

/** 칸 — saju-page 일주 칸과 같은 값 (모서리 14, bg-raise, cardLine). 폰은 22/20, PC 는 30/34 안쪽 여백 */
export const SAJU_CARD: CSSProperties = {
  background: INK.bgRaise,
  border: `1px solid ${INK.cardLine}`,
  borderRadius: 14,
  padding: "clamp(20px, 3vw, 30px) clamp(18px, 3vw, 34px)",
  boxSizing: "border-box",
  minWidth: 0,
};

/** 칸 안 작은 숫자 칸 — 종합 풀이 인생 주가 아래 두 칸과 같은 모양 */
export const SAJU_STAT: CSSProperties = { background: INK.panel, borderRadius: 10, padding: "12px 14px", minWidth: 0 };

/** 일간 오행 색을 이 아래 화면의 강조색으로 정한다. stem 이 없으면 사이트 기본(금색, 라이트는 빨강) */
export function SajuAccent({ stem, children, style }: { stem?: Stem | null; children: ReactNode; style?: CSSProperties }) {
  const accent = stem ? EL_COLOR[STEM_DATA[stem].element] : undefined;
  return <div style={{ ...(accent ? { ["--sj-accent" as string]: accent } : {}), ...style } as CSSProperties}>{children}</div>;
}

export function SajuCard({ children, style, as = "div", id, ariaLabel }: {
  children: ReactNode; style?: CSSProperties; as?: "div" | "section" | "header" | "article"; id?: string; ariaLabel?: string;
}) {
  const Tag = as;
  return <Tag id={id} aria-label={ariaLabel} style={{ ...SAJU_CARD, ...style }}>{children}</Tag>;
}

export function SajuKicker({ children, muted = false, style }: { children: ReactNode; muted?: boolean; style?: CSSProperties }) {
  return (
    <p style={{ margin: 0, fontFamily: SAJU_SANS, fontSize: 13, fontWeight: 700, color: muted ? INK.ink45 : INK.accent, ...style }}>{children}</p>
  );
}

export function SajuSectionHead({ id, kicker, title, sub }: { id?: string; kicker: string; title: string; sub?: string }) {
  return (
    <div id={id} style={{ marginBottom: 14, scrollMarginTop: 72 }}>
      <SajuKicker>{kicker}</SajuKicker>
      <h2 style={{ margin: "4px 0 0", fontFamily: SAJU_SERIF, fontSize: 22, fontWeight: 700, lineHeight: 1.35, color: INK.ink, wordBreak: "keep-all" }}>{title}</h2>
      {sub && <p style={{ margin: "6px 0 0", fontFamily: SAJU_SANS, fontSize: 13.5, color: INK.ink45, lineHeight: 1.6, wordBreak: "keep-all" }}>{sub}</p>}
    </div>
  );
}

/** 가운뎃점으로 잇는 글자 줄. strong 인 항목만 강조색 */
export function SajuKeywords({ items, style }: { items: { text: ReactNode; strong?: boolean }[]; style?: CSSProperties }) {
  return (
    <p style={{ margin: 0, fontFamily: SAJU_SANS, fontSize: 14, fontWeight: 700, lineHeight: 1.6, color: INK.ink70, wordBreak: "keep-all", ...style }}>
      {items.map((it, i) => (
        <span key={i}>
          {i > 0 && <span aria-hidden style={{ color: INK.ink28, fontWeight: 400 }}> · </span>}
          <span style={{ color: it.strong ? INK.accent : undefined }}>{it.text}</span>
        </span>
      ))}
    </p>
  );
}

export function SajuStat({ label, value, style }: { label: ReactNode; value: ReactNode; style?: CSSProperties }) {
  return (
    <div style={{ ...SAJU_STAT, ...style }}>
      <div style={{ fontFamily: SAJU_SANS, fontSize: 12.5, color: INK.ink45, lineHeight: 1.4 }}>{label}</div>
      <div style={{ marginTop: 2, fontFamily: SAJU_SANS, fontSize: 15, fontWeight: 700, color: INK.ink, lineHeight: 1.4, wordBreak: "keep-all" }}>{value}</div>
    </div>
  );
}

export function SajuRule({ style }: { style?: CSSProperties }) {
  return <hr style={{ border: 0, borderTop: `1px solid ${INK.hair}`, margin: "16px 0", ...style }} />;
}
