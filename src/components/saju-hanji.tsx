/**
 * 사주 화면 새 디자인 세트 — "한지" (2026-12-23 사용자 확정: 전통 + 유료 느낌).
 * 먹색 표지, 한지 바탕, 인주 도장, 괘선 표, 편마다 다른 그림, 수묵 삽화. docs/saju-style.md §4-2.
 *
 * - 값은 HANJI 하나. 화면에서 색·글꼴을 따로 적지 않는다.
 * - 그림은 public/saju/sumuk (만드는 법: scripts/ilju-art/lab*.py, animal-prompts.md). SVG 선으로 긋지 않는다.
 * - 숫자·그림은 전부 엔진 계산값(buildHanjiData). AI 글에서 뽑지 않는다.
 * - 훅을 쓰지 않는다 — 서버 화면과 클라이언트 화면이 같이 쓴다.
 * - 이 화면은 사이트 테마와 상관없이 한지색이다. 바깥 태그에 data-theme="light" 를 단다(안에 든 옛 부품이 밝은 값으로 그려지게).
 */
import type { CSSProperties, ReactNode } from "react";
import { analyzeChart, currentDaeun, type ChartFacts, type DaeunFact } from "@/lib/saju/chart";
import { flowInputFromChart, monthFlow, yearPillarOf, yearAheadOf, halfYearOf, sexFromDaeun, type FlowPoint } from "@/lib/saju/flow";
import { lifeStock, STOCK_VERDICT, type LifeStock } from "@/lib/saju/stock";
import { chartTraitsOf, type ChartTraits } from "@/lib/saju/chart-traits";
import { roastLines } from "@/lib/saju/roast";
import { luckyFor, type LuckyCard } from "@/lib/saju/lucky";
import { cycleNo, iljuCard } from "@/lib/saju/ilju";
import { kstDate } from "@/lib/saju/time";
import { relationSinsal } from "@/lib/saju/plain-flow";
import { lowLabel } from "@/lib/saju/verdict";
import type { FourPillars } from "@/lib/saju/engine";
import { STEM_DATA, BRANCH_DATA, ELEMENTS, GENERATES, type Element, type Sipshin, type Stem, type Branch } from "@/lib/saju/constants";

/* ── 값 ── */

export const HANJI = {
  paper: "#F3EEE3", paperDeep: "#EAE3D4", paperLight: "#FAF7F0",
  rule: "#CFC5AF", ruleStrong: "#2A2622",
  ink: "#1F1B17", ink2: "#4A433B", ink3: "#857B6D", ink4: "#B3A996",
  night: "#14110E", onNight: "#EFE8D8", onNight2: "rgba(239,232,216,0.62)",
  seal: "#B3261E", gold: "#B8975A", onSeal: "#FFF8EC",
  pageMax: 720, gutter: 22, sectionPad: 44,
  serif: 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif',
  brush: '"Shilla Culture", var(--font-noto-serif-kr), serif',
  sans: 'var(--font-sans), "Apple SD Gothic Neo", sans-serif',
} as const;
const T = HANJI;

/** 수묵 그림 폴더 */
export const SUMUK = "/saju/sumuk";
/** 한지 결 바탕 */
export const HANJI_PAPER = `${T.paper} url(${SUMUK}/paper.jpg) 0 0 / 560px 560px`;

/** 오방색 — 종이 위에서 쓰는 값. hanja 는 그림 속 글자 */
export const HANJI_EL: Record<Element, { ink: string; hanja: string; plain: string; file: string }> = {
  목: { ink: "#2E6E5E", hanja: "木", plain: "나무", file: "wood" },
  화: { ink: "#B5372B", hanja: "火", plain: "불", file: "fire" },
  토: { ink: "#B4822A", hanja: "土", plain: "흙", file: "earth" },
  금: { ink: "#8C8474", hanja: "金", plain: "쇠", file: "metal" },
  수: { ink: "#27303D", hanja: "水", plain: "물", file: "water" },
};
const EL = HANJI_EL;

export const HANJI_NUMERAL = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一", "十二"];
const ANIMAL_FILE: Record<Branch, string> = { 자: "rat", 축: "ox", 인: "tiger", 묘: "rabbit", 진: "dragon", 사: "snake", 오: "horse", 미: "sheep", 신: "monkey", 유: "rooster", 술: "dog", 해: "pig" };
const STEM_FILE: Record<Stem, string> = { 갑: "gap", 을: "eul", 병: "byeong", 정: "jeong", 무: "mu", 기: "gi", 경: "gyeong", 신: "sin", 임: "im", 계: "gye" };
/** 처방 칸 소품 — 채워 줄 오행마다 하나 (물은 찻잔) */
const CURE_FILE: Record<Element, string> = { 목: "cure-wood", 화: "cure-fire", 토: "cure-earth", 금: "cure-metal", 수: "tea" };
/** 편마다 곁들이는 소품 (기질은 그 사람 일간 그림이라 여기 없다) */
const SPOT: Record<string, string> = { 총평: "brush", 관계: "ducks", "일과 돈": "coins", 올해: "plum", 내년: "sunrise", "인생 흐름": "boat" };
const TONE_NAME: Record<string, string> = { 대길: "아주 좋음", 길: "좋음", 평: "보통", 주의: "조심" };
const TONE_IMG: Record<string, string> = { 대길: "disc-fire", 길: "disc-water", 평: "enso", 주의: "stroke-red" };
const GROUPS: { name: string; hanja: string; plain: string; of: Sipshin[] }[] = [
  { name: "재성", hanja: "財", plain: "재물", of: ["편재", "정재"] },
  { name: "관성", hanja: "官", plain: "자리", of: ["편관", "정관"] },
  { name: "식상", hanja: "食", plain: "표현", of: ["식신", "상관"] },
];
/** 괘선 색 — 표 안 세로 칸막이 */
const HAIR_RULE = `1px solid ${T.rule}`;
/** 표지의 금박 세로선 (키워드 세로쓰기 옆) */
const GOLD_HAIR = "1px solid rgba(184,151,90,0.45)";

export const hanjiHanja = (stem: Stem, branch: Branch) => `${STEM_DATA[stem].hanja}${BRANCH_DATA[branch].hanja}`;
/** 일간 오행 색으로 물들인 띠 동물 그림 */
export const tintedAnimal = (stem: Stem, branch: Branch) => `${SUMUK}/tint/${EL[STEM_DATA[stem].element].file}-${ANIMAL_FILE[branch]}.webp`;
/** 작은 띠 그림 (표 안 20~48px) */
export const smallAnimal = (branch: Branch) => `${SUMUK}/s/${ANIMAL_FILE[branch]}.webp`;

/* ── 계산 ── */

export interface HanjiData {
  fp: FourPillars;
  chart: ChartFacts;
  traits: ChartTraits;
  roast: [string, string, string];
  stock: LifeStock;
  /** 올해·내년 열두 달 */
  months: FlowPoint[];
  nextMonths: FlowPoint[];
  lucky: LuckyCard | null;
  dayEl: Element;
  /** (내 오행 + 나를 돕는 오행) 비율 — 신강·신약 자리 */
  bodyRatio: number;
  birthYear: number;
  now: { year: number; month: number };
  currentDaeunStart?: number;
}

/** 한 사람 화면에 필요한 계산값 한 벌. 성별을 모르는 공유 화면은 대운 방향에서 거꾸로 읽는다(인생 주가와 같은 규칙) */
export function buildHanjiData(fp: FourPillars, sexIn: "male" | "female" | null, applyHapHwa = false): HanjiData {
  const sex = sexIn ?? sexFromDaeun(fp) ?? "male";
  const chart = analyzeChart(fp, { applyHapHwa });
  const inp = flowInputFromChart(chart, sex);
  const now = kstDate();
  const birthYear = fp.trace.birthYear ?? fp.trace.sajuYear;
  const ratios = chart.advanced.strengths.ratios;
  const dayEl = STEM_DATA[fp.day.stem].element;
  const helper = ELEMENTS.find((e) => GENERATES[e] === dayEl) as Element;
  return {
    fp, chart, dayEl, birthYear,
    traits: chartTraitsOf(fp, { applyHapHwa }),
    roast: roastLines(fp.day.stem, ratios, chart.advanced.bodyStrength),
    stock: lifeStock(inp, birthYear, now.year),
    months: monthFlow(inp, now.year),
    nextMonths: monthFlow(inp, now.year + 1),
    lucky: luckyFor(chart.advanced.yongSin.yongsin, chart.advanced.strengths.scores),
    bodyRatio: ratios[dayEl] + ratios[helper],
    now: { year: now.year, month: now.month },
    currentDaeunStart: currentDaeun(chart.daeun, now.year)?.startYear,
  };
}

/* ── 글자 — 여덟 단계 (docs/saju-hanji-spec.md §1). 화면에서 새 크기를 만들지 않는다 ── */

export const HANJI_TITLE_SIZE = "clamp(22px, 5.8vw, 25px)";
export const HANJI_TYPE = {
  /** 편 제목 — AI 제목, 계산 편의 한 줄 결론 */
  title: { fontFamily: T.serif, fontSize: HANJI_TITLE_SIZE, fontWeight: 700, lineHeight: 1.42, letterSpacing: "-0.01em", color: T.ink, wordBreak: "keep-all" },
  /** 큰 값 — 색·숫자·방향 값 */
  value: { fontFamily: T.serif, fontSize: 22, fontWeight: 700, lineHeight: 1.3, color: T.ink },
  /** 편 머리 */
  head: { fontFamily: T.serif, fontSize: 18, fontWeight: 700, color: T.ink },
  /** 강조 한 줄 — 해볼 것, 이름–설명 줄의 이름 */
  strong: { fontFamily: T.serif, fontSize: 16, fontWeight: 600, lineHeight: 1.65, color: T.ink, wordBreak: "keep-all" },
  /** 본문 */
  body: { fontFamily: T.sans, fontSize: 16.5, lineHeight: 1.85, color: T.ink2, wordBreak: "keep-all", overflowWrap: "anywhere" },
  /** 설명 — 그림·표 곁 */
  desc: { fontFamily: T.sans, fontSize: 14.5, lineHeight: 1.6, color: T.ink2, wordBreak: "keep-all" },
  /** 보조 — 안내, 접힌 근거, 도움말 */
  sub: { fontFamily: T.sans, fontSize: 13.5, lineHeight: 1.65, color: T.ink3, wordBreak: "keep-all" },
  /** 꼬리 — 표 머리, 단위, 날짜 */
  tail: { fontFamily: T.sans, fontSize: 12, color: T.ink3 },
} as const satisfies Record<string, CSSProperties>;
const Y = HANJI_TYPE;

/* ── 틀 ── */

/** 버튼 — 주 버튼은 먹색 면(한 화면에 하나), 나머지는 먹색 선. 돈 내는 버튼만 인주색 면("pay") */
export function hanjiButton(kind: boolean | "pay"): CSSProperties {
  const face = kind === "pay" ? T.seal : kind ? T.ink : "transparent";
  return {
    minHeight: 52, padding: "0 20px", borderRadius: 2, cursor: "pointer", whiteSpace: "nowrap",
    fontFamily: T.serif, fontSize: 16, fontWeight: 600, letterSpacing: "0.03em",
    background: face, color: kind === "pay" ? T.onSeal : kind ? T.paperLight : T.ink, border: `1px solid ${kind === "pay" ? T.seal : T.ink}`,
  };
}

/** 편 사이 — 가운데 짧은 붓 자국 하나. 가로지르는 선 대신 이것만 둔다 */
export function HanjiDivider() {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`${SUMUK}/stroke-short.png`} alt="" aria-hidden style={{ display: "block", width: 88, height: 12, margin: "0 auto 44px", opacity: 0.55 }} />
  );
}

/** 편 머리 — 번호는 붉은 도장 네모(눈이 멈추는 자리), 옆에 편 이름. mark 가 번호가 아니면(命式 같은 말) 붉은 글씨 */
export function HanjiChapter({ mark, title, id }: { mark: string; title: string; id?: string }) {
  const numeral = HANJI_NUMERAL.includes(mark);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      {numeral ? (
        <span aria-hidden style={{ minWidth: 38, height: 38, padding: "0 7px", boxSizing: "border-box", display: "grid", placeItems: "center", background: T.seal, color: T.onSeal, fontFamily: T.serif, fontSize: 22, fontWeight: 900, lineHeight: 1, borderRadius: 3, transform: "rotate(-2deg)", boxShadow: "inset 0 0 0 1.5px rgba(255,248,236,0.45)" }}>{mark}</span>
      ) : (
        <span style={{ fontFamily: T.serif, fontSize: 16, color: T.seal, letterSpacing: "0.15em" }}>{mark}</span>
      )}
      <span id={id} style={{ fontFamily: T.serif, fontSize: 18, fontWeight: 700, color: T.ink }}>{title}</span>
    </div>
  );
}

/** 도장 — 인주색 네모에 글자, 인주가 덜 묻은 결 */
export function HanjiSeal({ text, size }: { text: string; size: number }) {
  return (
    <span aria-hidden style={{
      flex: "none", width: size, height: size, background: `${T.seal} url(${SUMUK}/seal-grain.png) center / 100% 100%`, color: "#F6E9DA", borderRadius: 3,
      display: "grid", placeItems: "center", fontFamily: T.brush, fontSize: size * 0.36, lineHeight: 1, writingMode: "vertical-rl",
      transform: "rotate(-3deg)", boxShadow: "inset 0 0 0 2px rgba(246,233,218,0.5)",
    }}>{text}</span>
  );
}

/** 옛 화면의 색 변수를 한지 값으로 덮는다. 한지 화면 맨 바깥 태그에 얹는다 */
export const HANJI_VARS = {
  "--sj-bg": T.paper, "--sj-bg-raise": T.paperLight, "--sj-card": "transparent", "--sj-card-line": T.rule,
  "--sj-hair": "rgba(31,27,23,0.13)", "--sj-ink-rgb": "31 27 23", "--sj-gold": T.seal,
} as CSSProperties;

/** .hj-tab 묶음의 첫 칸 위 붓 자국은 감춘다 */
export const HANJI_TAB_CSS = `.hj-tab > .hj-panel:first-child > .hj-div, .hj-tab > div > .hj-panel:first-child > .hj-div, .hj-tab > div > div:first-child > .hj-panel:first-child > .hj-div { display: none !important; }`;

/** 한 구획 — 위에 붓 자국, 좌우 여백 */
export function HanjiSection({ id, children, first = false, bleed = false, style }: { id?: string; children: ReactNode; first?: boolean; bleed?: boolean; style?: CSSProperties }) {
  return (
    <section id={id} style={{ padding: bleed ? `0 0 ${T.sectionPad}px` : `0 ${T.gutter}px ${T.sectionPad}px`, paddingTop: first ? T.sectionPad : 0, scrollMarginTop: 96, ...style }}>
      {!first && <HanjiDivider />}
      {children}
    </section>
  );
}

/* ── 계산 편·입력 화면 부품 (docs/saju-hanji-spec.md §3) ── */

/** 계산 편의 한 줄 결론 — 표·그림 앞에 "그래서 무슨 뜻인지" 먼저 */
export function HanjiLead({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <>
      <h3 style={{ ...Y.title, margin: "18px 0 0" }}>{children}</h3>
      {sub && <p style={{ ...Y.desc, margin: "10px 0 0" }}>{sub}</p>}
    </>
  );
}

/** 이름 – 설명 줄. 선 없이 여백으로만 */
export function HanjiRows({ items, nameWidth = 92 }: { items: { key?: string; name: ReactNode; tail?: ReactNode; desc: ReactNode }[]; nameWidth?: number }) {
  return (
    <div>
      {items.map((x, i) => (
        <div key={x.key ?? i} style={{ padding: "9px 0", display: "grid", gridTemplateColumns: `${nameWidth}px 1fr`, gap: 10, alignItems: "baseline" }}>
          <span style={{ ...Y.strong, fontWeight: 700 }}>{x.name}{x.tail && <span style={{ ...Y.tail, marginLeft: 6, fontWeight: 400 }}>{x.tail}</span>}</span>
          <span style={Y.desc}>{x.desc}</span>
        </div>
      ))}
    </div>
  );
}

/** 괘선 표 틀 — 위아래 겹선. 안쪽 칸은 hanjiCell 로 */
export function HanjiTable({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <div style={{ borderTop: `3px double ${T.ruleStrong}`, borderBottom: `3px double ${T.ruleStrong}`, ...style }}>{children}</div>;
}
/** 괘선 표의 한 칸 — 첫 칸이 아니면 왼쪽 가는 선, 일주 칸은 밝은 한지색 */
export function hanjiCell(opts: { first?: boolean; self?: boolean; top?: boolean } = {}): CSSProperties {
  return {
    borderLeft: opts.first ? "none" : `1px solid ${T.rule}`, borderTop: opts.top ? `1px solid ${T.rule}` : "none",
    background: opts.self ? T.paperLight : undefined, textAlign: "center", padding: "10px 4px", minWidth: 0,
  };
}

/** 가는 먹 막대 — 둥근 진행 막대 대신 */
export function HanjiMeter({ value, color = T.ink, label }: { value: number; color?: string; label?: ReactNode }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div style={{ display: "grid", gridTemplateColumns: label === undefined ? "1fr" : "1fr auto", gap: 10, alignItems: "center" }}>
      <span aria-hidden style={{ display: "block", height: 4, background: "rgba(31,27,23,0.10)" }}>
        <span style={{ display: "block", width: `${pct}%`, height: "100%", background: color }} />
      </span>
      {label !== undefined && <span style={{ ...Y.tail, color: T.ink2, fontVariantNumeric: "tabular-nums" }}>{label}</span>}
    </div>
  );
}

/** 붉은 선 꼬리표 — 해볼 것·지금·올해 */
export function HanjiTag({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <span style={{ display: "inline-block", fontFamily: T.serif, fontSize: 12, color: T.seal, border: `1px solid ${T.seal}`, padding: "2px 6px", lineHeight: 1.4, whiteSpace: "nowrap", ...style }}>{children}</span>;
}

/**
 * 값 표시 — 무료는 먹색 선 "무료", 값이 있으면 붉은 선 "1,000원" (2026-12-24 "무료인 건 무료, 가격 있는 건 제대로 표시").
 * 풀이·도구 이름 바로 곁에 둔다. 붉은색은 돈 내는 것에만.
 */
export function HanjiPrice({ price, style, label }: { price: number | null; style?: CSSProperties;
  /** 값 대신 보여 줄 말 — "묶음 1,000원", "열려 있어요" 처럼 값만으로는 오해할 때 */
  label?: string }) {
  const paid = price !== null;
  return (
    <span style={{ display: "inline-block", fontFamily: T.sans, fontSize: 12, fontWeight: 700, lineHeight: 1.4, padding: "2px 7px", whiteSpace: "nowrap", verticalAlign: "middle",
      color: paid ? T.seal : T.ink2, border: `1px solid ${paid ? T.seal : T.ink3}`, fontVariantNumeric: "tabular-nums", ...style }}>
      {label ?? (paid ? `${price.toLocaleString("ko-KR")}원` : "무료")}
    </span>
  );
}

/** 편 안의 덩어리 — 테두리·바탕 없이 내용만 (격자 안에서 줄어들 수 있게 minWidth 만) */
export const HANJI_BLOCK: CSSProperties = { minWidth: 0 };
/** 칸 안 작은 상자 — 테두리 없이 바탕만 밝게 */
export const HANJI_BOX: CSSProperties = { background: T.paperLight, padding: "18px 16px", minWidth: 0 };
/** 한 화면에 하나뿐인 테두리 칸 — 처방 칸과 같은 겹테두리 */
export const HANJI_FRAME: CSSProperties = {
  background: T.paperLight, border: `1px solid ${T.ruleStrong}`, padding: "28px 22px 26px", margin: 5,
  boxShadow: `0 0 0 4px ${T.paperLight}, 0 0 0 5px ${T.rule}, 0 14px 34px rgba(31,27,23,0.12)`,
};

/** 접기 한 줄 — 테두리 있는 버튼 대신 보조 글자 */
export function hanjiFold(): CSSProperties {
  return { ...Y.sub, display: "flex", alignItems: "center", gap: 6, minHeight: 44, padding: 0, background: "transparent", border: "none", cursor: "pointer", textAlign: "left" };
}

/** 안내 한 줄 */
export function HanjiNote({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <p style={{ ...Y.sub, margin: 0, ...style }}>{children}</p>;
}

/** 입력칸 모양 — 밝은 한지색 + 가는 선 + 아래만 먹선. <input> <select> 에 그대로 얹는다 */
export function hanjiField(): CSSProperties {
  return {
    width: "100%", minHeight: 52, boxSizing: "border-box", padding: "0 14px", borderRadius: 2, outline: "none",
    background: T.paperLight, border: `1px solid ${T.rule}`, borderBottom: `1px solid ${T.ruleStrong}`,
    fontFamily: T.serif, fontSize: 18, color: T.ink,
  };
}
/** 입력칸 이름 */
export function hanjiFieldLabel(): CSSProperties {
  return { ...Y.sub, display: "block", marginBottom: 6, color: T.ink2, fontWeight: 600 };
}

/** 고르는 버튼 — 네모, 고르면 먹색 면 */
export function hanjiChoice(active: boolean): CSSProperties {
  return {
    minHeight: 44, padding: "0 14px", borderRadius: 2, cursor: "pointer", whiteSpace: "nowrap",
    fontFamily: T.sans, fontSize: 14.5, fontWeight: active ? 700 : 500,
    background: active ? T.ink : "transparent", color: active ? T.paperLight : T.ink2, border: `1px solid ${active ? T.ink : T.rule}`,
  };
}

/** 아래에서 올라오는 종이의 바탕 — 뜻 풀이 창, 공유 창 틀 */
export function hanjiSheet(): CSSProperties {
  return { background: HANJI_PAPER, color: T.ink, borderTop: `3px double ${T.ruleStrong}`, borderRadius: 0, boxShadow: "0 -14px 34px rgba(31,27,23,0.18)" };
}

/* ── 화면 틀 — 사주 화면은 전부 이 틀 하나 (2026-12-24) ── */

/**
 * 먹색 머리(화면 끝까지) + 한지 기둥. 서버 화면에서도 쓴다 (훅 없음).
 * 사이트 테마와 상관없이 한지색이다: data-theme="light" + HANJI_VARS 로 안에 든 옛 부품도 밝게 그린다.
 * 머리 글은 사이트 머리줄(max-w-6xl, 좌우 16)과 같은 세로선에서 시작한다. wide 면 기둥도 그 폭(1152), 아니면 읽는 폭(720).
 * 클라이언트 화면에서 옛 공용 부품(GoldButton·Panel·입력칸)을 한지 모양으로 그리려면 바깥을 <HanjiCtx.Provider value> 로 감싼다.
 */
export function HanjiPage({ title, kicker, sub, wide = false, as = "main", fill = true, children }: {
  title: ReactNode; kicker?: ReactNode; sub?: ReactNode; wide?: boolean; as?: "main" | "div";
  /** 화면 높이를 가득 채울지 — 아래에 다른 구획이 이어지면 false */
  fill?: boolean; children: ReactNode;
}) {
  const Tag = as;
  return (
    <Tag data-theme="light" style={{ ...HANJI_VARS, minHeight: fill ? "100dvh" : undefined, background: T.paperDeep, color: T.ink, paddingTop: 56 }}>
      <style>{HANJI_TAB_CSS}</style>
      <div style={{ background: T.night, color: T.onNight }}>
        <div style={{ maxWidth: 1152, margin: "0 auto", boxSizing: "border-box", padding: "30px 16px 34px" }} className="max-[760px]:!px-[22px]">
          {kicker && <p style={{ margin: "0 0 8px", fontFamily: T.serif, fontSize: 13.5, letterSpacing: "0.12em", color: T.gold }}>{kicker}</p>}
          <h1 style={{ margin: 0, fontFamily: T.brush, fontSize: "clamp(38px, 9vw, 52px)", fontWeight: 400, lineHeight: 1.15, letterSpacing: 1, color: T.onNight }}>{title}</h1>
          {sub && <p style={{ ...HANJI_TYPE.desc, color: T.onNight2, margin: "10px 0 0" }}>{sub}</p>}
        </div>
      </div>
      <div style={{ maxWidth: wide ? 1152 : T.pageMax, margin: "0 auto", boxSizing: "border-box", background: HANJI_PAPER, boxShadow: "0 0 60px rgba(31,27,23,0.10)", minHeight: fill ? "70dvh" : undefined, padding: "36px 22px 64px" }}
        className="min-[761px]:!px-10">
        {children}
      </div>
    </Tag>
  );
}

/** 틀 아래에 이어 붙이는 한지 구획 (안내 글·검색용 설명). 머리 없이 종이 기둥만 */
export function HanjiPaper({ wide = false, children }: { wide?: boolean; children: ReactNode }) {
  return (
    <div data-theme="light" style={{ ...HANJI_VARS, background: T.paperDeep, color: T.ink }}>
      <div style={{ maxWidth: wide ? 1152 : T.pageMax, margin: "0 auto", boxSizing: "border-box", background: HANJI_PAPER, boxShadow: "0 0 60px rgba(31,27,23,0.10)", padding: "8px 22px 72px" }}
        className="min-[761px]:!px-10">
        {children}
      </div>
    </div>
  );
}

/* ── 표지 ── */

export function HanjiCover({ data, kicker = "綜合四柱", meta, headline, sub, action }: {
  data: HanjiData;
  kicker?: string;
  /** 오른쪽 위 작은 글 (생일·성별, 또는 "공유받은 사주") */
  meta?: ReactNode;
  /** 큰 한 줄. 없으면 원국에서 나온 한 줄 */
  headline?: string | null;
  sub?: ReactNode;
  action?: ReactNode;
}) {
  const { fp, traits } = data;
  const no = cycleNo(fp.day.stem, fp.day.branch);
  return (
    <HanjiCoverBase art={no} kicker={kicker} kickerSub={`六十甲子 第${hanjaCount(no)}`} meta={meta}
      hanja={hanjiHanja(fp.day.stem, fp.day.branch)} name={`${fp.day.stem}${fp.day.branch}일주`} nick={iljuCard(fp.day.stem, fp.day.branch).nickname}
      keywords={traits.keywords} headline={headline || traits.line} sub={sub} action={action} />
  );
}

/**
 * 표지의 틀 — 수묵 그림 위 금박 겹선, 큰 한자, 세로 키워드, 큰 한 줄. 종합 풀이(일주)와 2027 새해 운세(그해 간지)가 같이 쓴다.
 * 2026-12-25: 새해 운세 표지를 종합과 같은 모양으로 만들면서 떼어 냈다 — 표지 모양을 화면마다 따로 그리지 않는다.
 */
export function HanjiCoverBase({ art, kicker, kickerSub, meta, hanja, name, nick, keywords, headline, sub, action }: {
  /** 수묵 그림 번호 (예순 갑자 1~60, /saju/art/ink) */
  art: number;
  kicker: string; kickerSub?: string; meta?: ReactNode;
  /** 큰 한자 두 글자와 그 한글 읽기, 곁의 금박 글 */
  hanja: string; name: string; nick?: string;
  keywords: string[]; headline: string; sub?: ReactNode; action?: ReactNode;
}) {
  return (
    <header style={{ position: "relative", background: T.night, color: T.onNight, overflow: "hidden" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/saju/art/ink/${art}-story.jpg`} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.92 }} />
      {/* saju-ui: 그림 — 표지 그림 위로 글자가 읽히게 아래를 어둡게 */}
      <div aria-hidden style={{ position: "absolute", inset: 0, background: "linear-gradient(to bottom, rgba(20,17,14,0.10) 0%, rgba(20,17,14,0.45) 48%, rgba(20,17,14,0.95) 100%)" }} />
      <div aria-hidden style={{ position: "absolute", inset: 12, border: "1px solid rgba(184,151,90,0.55)", pointerEvents: "none" }} />
      <div aria-hidden style={{ position: "absolute", inset: 16, border: "1px solid rgba(184,151,90,0.22)", pointerEvents: "none" }} />

      <div style={{ position: "relative", padding: "clamp(30px, 5vw, 38px) clamp(28px, 5vw, 38px) clamp(32px, 5vw, 40px)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
          <div>
            <p style={{ margin: 0, fontFamily: T.serif, fontSize: 13.5, letterSpacing: "0.32em", color: T.gold }}>{kicker}</p>
            {/* 작은 금박 글씨 — 종합은 예순 일주 가운데 몇째인지 */}
            {kickerSub && <p style={{ margin: "6px 0 0", fontFamily: T.serif, fontSize: 12, letterSpacing: "0.28em", color: "rgba(184,151,90,0.6)" }}>{kickerSub}</p>}
          </div>
          <div style={{ fontFamily: T.sans, fontSize: 12, color: T.onNight2, textAlign: "right", lineHeight: 1.6 }}>{meta}</div>
        </div>

        {/* 큰 한자 왼쪽, 키워드는 오른쪽에 세로로 (도장 대신 — 같은 두 글자를 세 번 쓰던 것) */}
        <div style={{ marginTop: "clamp(60px, 13vw, 92px)", display: "flex", alignItems: "stretch", justifyContent: "space-between", gap: 16 }}>
          <div>
            <p style={{ margin: 0, fontFamily: T.serif, fontSize: "clamp(92px, 26vw, 124px)", fontWeight: 700, lineHeight: 0.92, letterSpacing: "-0.02em", textShadow: "0 2px 28px rgba(0,0,0,0.55)" }}>
              {hanja}
            </p>
            <p style={{ margin: "16px 0 0", display: "flex", alignItems: "baseline", gap: 12, fontFamily: T.serif }}>
              <span style={{ fontSize: 18, letterSpacing: "0.42em", color: T.onNight }}>{name}</span>
              {nick && <span style={{ fontSize: 16, letterSpacing: "0.12em", color: T.gold }}>{nick}</span>}
            </p>
          </div>
          <div aria-label={keywords.join(", ")} style={{ display: "flex", gap: 9, paddingLeft: 12, borderLeft: GOLD_HAIR }}>
            {keywords.map((k) => (
              <span key={k} style={{ writingMode: "vertical-rl", fontFamily: T.serif, fontSize: 13.5, letterSpacing: "0.22em", color: T.onNight2, whiteSpace: "nowrap" }}>{k}</span>
            ))}
          </div>
        </div>

        {/* saju-ui: 그림 — 금박 선이 오른쪽으로 사라진다 */}
        <div aria-hidden style={{ margin: "30px 0 24px", height: 1, background: `linear-gradient(to right, ${T.gold}, rgba(184,151,90,0))` }} />
        <h1 style={{ margin: 0, fontFamily: T.serif, fontSize: "clamp(23px, 6vw, 28px)", fontWeight: 600, lineHeight: 1.5, letterSpacing: "-0.01em", wordBreak: "keep-all" }}>{headline}</h1>
        {sub && <p style={{ margin: "10px 0 0", fontFamily: T.sans, fontSize: 14.5, lineHeight: 1.7, color: T.onNight2, wordBreak: "keep-all" }}>{sub}</p>}
        {action && <div style={{ marginTop: 22 }}>{action}</div>}
      </div>
    </header>
  );
}

/** 1~60 을 한자 숫자로 — 二十三 */
function hanjaCount(n: number): string {
  const D = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
  const t = Math.floor(n / 10), o = n % 10;
  return `${t === 0 ? "" : t === 1 ? "十" : `${D[t]}十`}${D[o]}`;
}

/* ── 명식 ── */

/** 만세력 책처럼 괘선으로 그린 여덟 글자 표. onTap 을 주면 글자를 눌러 뜻을 본다 */
export function HanjiPillars({ data, onTap }: { data: HanjiData; onTap?: (palace: "시" | "일" | "월" | "년", part: "stem" | "branch") => void }) {
  const { fp, chart } = data;
  const cols = [
    { name: "시" as const, hanja: "時", p: fp.hour }, { name: "일" as const, hanja: "日", p: fp.day },
    { name: "월" as const, hanja: "月", p: fp.month }, { name: "년" as const, hanja: "年", p: fp.year },
  ];
  const glyph = (name: "시" | "일" | "월" | "년", part: "stem" | "branch", ch: string, ko: string, el: Element) => {
    const body = (
      <>
        <span style={{ display: "block", fontFamily: T.serif, fontSize: "clamp(32px, 9vw, 38px)", fontWeight: 700, lineHeight: 1.15, color: EL[el].ink }}>{ch}</span>
        <span style={{ display: "block", fontFamily: T.sans, fontSize: 12, color: T.ink2 }}>{ko} <span style={{ color: T.ink4 }}>{EL[el].plain}</span></span>
      </>
    );
    return onTap
      ? <button type="button" onClick={() => onTap(name, part)} aria-label={`${ko} 뜻 보기`} style={{ display: "block", width: "100%", marginTop: 4, padding: 0, border: "none", background: "transparent", cursor: "pointer" }}>{body}</button>
      : <div style={{ marginTop: 4 }}>{body}</div>;
  };
  return (
    <div style={{ borderTop: `3px double ${T.ruleStrong}`, borderBottom: `3px double ${T.ruleStrong}`, display: "grid", gridTemplateColumns: "repeat(4, 1fr)" }}>
      {cols.map(({ name, hanja, p }, i) => {
        const isDay = name === "일";
        const fact = chart.pillars.find((x) => x.palace === name);
        return (
          <div key={name} style={{ borderLeft: i ? HAIR_RULE : "none", background: isDay ? T.paperLight : undefined, textAlign: "center", padding: "12px 0 16px", position: "relative" }}>
            <div style={{ fontFamily: T.serif, fontSize: 13.5, color: isDay ? T.seal : T.ink3 }}>{hanja}<span style={{ marginLeft: 4, fontFamily: T.sans, fontSize: 12 }}>{name}주</span></div>
            {p ? (
              <>
                <div style={{ marginTop: 8, fontFamily: T.sans, fontSize: 12, color: T.ink3 }}>{fact?.sipshinStem ?? "나"}</div>
                {glyph(name, "stem", STEM_DATA[p.stem].hanja, p.stem, STEM_DATA[p.stem].element)}
                <div aria-hidden style={{ height: 10 }} />
                {glyph(name, "branch", BRANCH_DATA[p.branch].hanja, p.branch, BRANCH_DATA[p.branch].element)}
                <div style={{ marginTop: 6, fontFamily: T.sans, fontSize: 12, color: T.ink3 }}>{fact?.sipshinBranch}</div>
              </>
            ) : <div style={{ padding: "60px 0", fontFamily: T.sans, fontSize: 13.5, color: T.ink4 }}>시간 모름</div>}
            {isDay && <span aria-hidden style={{ position: "absolute", top: -3, left: "50%", width: 26, marginLeft: -13, height: 3, background: T.seal }} />}
          </div>
        );
      })}
    </div>
  );
}

/** 일주 동물 — 일간 오행 색으로 물들인 수묵 그림 */
export function HanjiIljuAnimal({ data }: { data: HanjiData }) {
  const { fp, dayEl } = data;
  return (
    <div style={{ marginTop: 10, display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.05fr)", alignItems: "center", gap: 4 }}>
      <div>
        <p style={{ margin: 0, fontFamily: T.serif, fontSize: 13.5, color: T.seal, letterSpacing: "0.2em" }}>{BRANCH_DATA[fp.day.branch].hanja}日</p>
        <p style={{ margin: "8px 0 0", fontFamily: T.serif, fontSize: HANJI_TITLE_SIZE, fontWeight: 700, lineHeight: 1.4, wordBreak: "keep-all" }}>{EL[dayEl].plain} 기운으로<br />태어난 {BRANCH_DATA[fp.day.branch].animal}의 날</p>
        <p style={{ margin: "10px 0 0", fontFamily: T.sans, fontSize: 14.5, lineHeight: 1.7, color: T.ink2, wordBreak: "keep-all" }}>표 가운데 붉은 줄이 나를 나타내는 기둥이에요. 위 글자가 나, 아래 글자가 내가 딛고 선 자리예요.</p>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={tintedAnimal(fp.day.stem, fp.day.branch)} alt={`${BRANCH_DATA[fp.day.branch].animal} 수묵 그림`} style={{ width: "112%", maxWidth: "none", marginRight: "-12%", aspectRatio: "1 / 1" }} />
    </div>
  );
}

/* ── 인생 주가 ── */

export function HanjiStock({ data }: { data: HanjiData }) {
  const { stock, now } = data;
  const v = STOCK_VERDICT[stock.verdict];
  const diff = stock.change;
  const toPeak = stock.nextPeak.year - now.year;
  const P: CSSProperties = { fontFamily: T.sans, fontSize: 14.5, lineHeight: 1.75, color: T.ink2, wordBreak: "keep-all" };
  return (
    <>
      <div style={{ padding: `0 ${T.gutter}px` }}>
        <HanjiChapter mark="人生株價" title="인생 주가" />
        {/* 이 숫자가 무엇인지부터 — 처음 보는 사람은 "33점" 이 좋은지 나쁜지 모른다 */}
        <p style={{ ...P, margin: "14px 0 0" }}>
          해마다 내 운이 얼마나 좋은지 100점 만점으로 매긴 점수예요. 주식처럼 오르내려서 인생 주가라고 불러요.
        </p>
        <div style={{ marginTop: 22, display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
            <span style={{ fontFamily: T.serif, fontSize: "clamp(60px, 17vw, 76px)", fontWeight: 700, lineHeight: 0.9, fontVariantNumeric: "tabular-nums" }}>{stock.now.score}</span>
            <span style={{ fontFamily: T.serif, fontSize: 18 }}>점</span>
          </div>
          <p style={{ margin: 0, fontFamily: T.sans, fontSize: 13.5, lineHeight: 1.6, color: T.ink3, textAlign: "right" }}>
            {now.year}년 · {stock.now.age}세<br />50점이 보통이에요
          </p>
        </div>
        <p style={{ margin: "12px 0 0", fontFamily: T.serif, fontSize: 16, fontWeight: 700, lineHeight: 1.6, wordBreak: "keep-all" }}>
          {diff === 0 ? "작년과 같아요." : `작년보다 ${Math.abs(diff)}점 ${diff < 0 ? "내려갔어요" : "올랐어요"}.`} <span style={{ color: T.seal }}>{v.label}</span>이에요.
        </p>
      </div>
      <HanjiRidge points={stock.points.filter((p) => p.year >= now.year - 3 && p.year <= now.year + 7)} nowYear={now.year} peakYear={stock.nextPeak.year} />
      <div style={{ padding: `0 ${T.gutter}px` }}>
        <p style={{ margin: "8px 0 0", fontFamily: T.sans, fontSize: 13.5, lineHeight: 1.7, color: T.ink3, wordBreak: "keep-all" }}>
          산이 높을수록 운이 좋은 해예요. 붉은 해가 지금이고, 붉은 깃발이 앞으로 10년 가운데 점수가 가장 높은 해예요.
        </p>
        <div style={{ marginTop: 18, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          {[
            { k: "앞으로 10년 중 가장 높은 해", v: `${stock.nextPeak.year}년쯤`, n: toPeak > 0 ? `${toPeak}년 뒤, ${stock.nextPeak.score}점까지 올라요.` : `${stock.nextPeak.score}점이에요.` },
            { k: "평생 가장 좋은 때", v: `${stock.high.age}세 무렵`, n: `${stock.high.score}점까지 올라요.` },
          ].map((x) => (
            <div key={x.k}>
              <div style={{ fontFamily: T.sans, fontSize: 12, color: T.ink3 }}>{x.k}</div>
              <div style={{ marginTop: 3, fontFamily: T.serif, fontSize: 22, fontWeight: 700 }}>{x.v}</div>
              <div style={{ marginTop: 2, fontFamily: T.sans, fontSize: 13.5, lineHeight: 1.6, color: T.ink2, wordBreak: "keep-all" }}>{x.n}</div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

/**
 * 운 점수 흐름을 산 능선으로 — 앞산이 실제 점수, 뒤의 옅은 산 두 겹은 깊이만 준다.
 * 붓 느낌은 SVG 필터(가장자리 흔들기 + 먹이 덜 묻은 결)로 낸다. 지금 = 붉은 해, 앞으로는 안개처럼 옅다.
 */
export function HanjiRidge({ points, nowYear, peakYear, peakText = "가장 높은 해", label, ariaLabel = "앞뒤 10년 운 점수 흐름" }: {
  points: { year: number; score: number }[];
  /** "지금" 을 찍을 칸. null 이면 해를 그리지 않고 산 전체를 진하게 그린다 (한 해 열두 달처럼 지금이 없는 그림) */
  nowYear: number | null; peakYear: number;
  /** 깃발 옆 글자 */
  peakText?: string;
  /** 아래 눈금 글자. 주면 칸마다 다 적는다 (열두 달). 안 주면 연도를 하나 걸러 적는다 */
  label?: (p: { year: number; score: number }) => string;
  ariaLabel?: string;
}) {
  const W = 680, H = 300, padX = 34, top = 78, base = 236;
  if (points.length < 2) return null;
  const lo = Math.min(...points.map((p) => p.score)), hi = Math.max(...points.map((p) => p.score));
  const X = (i: number) => padX + (i * (W - padX * 2)) / (points.length - 1);
  const Y = (v: number) => top + (1 - (v - lo) / Math.max(1, hi - lo)) * (base - top - 46);
  const pts = points.map((p, i) => [X(i), Y(p.score)] as [number, number]);
  // 부드러운 곡선 (Catmull-Rom → 베지어)
  const curve = (q: [number, number][]) => q.map((p, i) => {
    if (i === 0) return `M${p[0]},${p[1]}`;
    const p0 = q[i - 2] ?? q[i - 1], p1 = q[i - 1], p3 = q[i + 1] ?? p;
    return `C${p1[0] + (p[0] - p0[0]) / 6},${p1[1] + (p[1] - p0[1]) / 6} ${p[0] - (p3[0] - p1[0]) / 6},${p[1] - (p3[1] - p1[1]) / 6} ${p[0]},${p[1]}`;
  }).join(" ");
  const area = (q: [number, number][]) => `${curve(q)} L${q[q.length - 1][0] + 40},${H} L${q[0][0] - 40},${H} Z`;
  const wide = (q: [number, number][]): [number, number][] => [[-30, q[0][1] + 8], ...q, [W + 30, q[q.length - 1][1] + 10]];
  const front = wide(pts);
  const mid = wide(pts.map(([x, y], i) => [x - 26, y * 0.55 + 62 + Math.sin(i * 1.9) * 12] as [number, number]));
  const far = wide(pts.map(([x, y], i) => [x + 34, y * 0.32 + 70 + Math.cos(i * 1.3) * 9] as [number, number]));
  const hasNow = nowYear !== null;
  const ni = Math.max(0, points.findIndex((p) => p.year === nowYear)), pi = points.findIndex((p) => p.year === peakYear);
  const nowX = pts[ni][0], cut = hasNow ? (nowX / W) * 100 : 100;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} style={{ display: "block", width: "100%", height: "auto", marginTop: 6 }}>
      <defs>
        <filter id="hj-brush" x="-5%" y="-10%" width="110%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.016 0.045" numOctaves="3" seed="4" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="13" result="d" />
          <feTurbulence type="fractalNoise" baseFrequency="0.035 0.9" numOctaves="2" seed="9" result="g" />
          <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.5 0 0 0 0.12" result="ga" />
          <feComposite in="d" in2="ga" operator="in" />
        </filter>
        <filter id="hj-wash" x="-5%" y="-10%" width="110%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.012 0.03" numOctaves="3" seed="11" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="18" />
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        <linearGradient id="hj-front" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={T.ink} stopOpacity="0.92" /><stop offset="0.34" stopColor={T.ink} stopOpacity="0.5" /><stop offset="0.78" stopColor={T.ink} stopOpacity="0" />
        </linearGradient>
        <linearGradient id="hj-back" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={T.ink} stopOpacity="1" /><stop offset="0.7" stopColor={T.ink} stopOpacity="0" />
        </linearGradient>
        <linearGradient id="hj-time" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" /><stop offset={`${cut}%`} stopColor="#fff" /><stop offset={`${cut + 5}%`} stopColor="#777" /><stop offset="100%" stopColor="#4a4a4a" />
        </linearGradient>
        <mask id="hj-mask"><rect width={W} height={H} fill="url(#hj-time)" /></mask>
      </defs>

      <path d={area(far)} fill="url(#hj-back)" opacity="0.13" filter="url(#hj-wash)" />
      <path d={area(mid)} fill="url(#hj-back)" opacity="0.24" filter="url(#hj-wash)" />
      <g mask="url(#hj-mask)">
        <path d={area(front)} fill="url(#hj-front)" filter="url(#hj-brush)" />
        <path d={curve(front)} fill="none" stroke={T.ink} strokeWidth="3.2" strokeLinecap="round" filter="url(#hj-brush)" opacity="0.9" />
      </g>

      {/* 지금 — 붉은 해 */}
      {hasNow && <image href={`${SUMUK}/disc-fire.png`} x={nowX - 21} y={pts[ni][1] - 58} width="42" height="42" style={{ filter: "saturate(1.3) brightness(0.9)" }} />}
      {hasNow && <text x={nowX} y={pts[ni][1] - 66} textAnchor="middle" fontSize="19" fill={T.seal} style={{ fontFamily: T.serif, fontWeight: 700 }}>지금</text>}
      {/* 가장 높은 해 — 깃대 */}
      {pi >= 0 && (!hasNow || pi !== ni) && (
        <g>
          <line x1={pts[pi][0]} y1={pts[pi][1] - 6} x2={pts[pi][0]} y2={pts[pi][1] - 46} stroke={T.ink} strokeWidth="1.2" />
          <rect x={pts[pi][0]} y={pts[pi][1] - 46} width="24" height="24" fill={T.seal} />
          <text x={pts[pi][0] + 12} y={pts[pi][1] - 28} textAnchor="middle" fontSize="16" fill="#F6E9DA" style={{ fontFamily: T.serif, fontWeight: 700 }}>頂</text>
          <text x={pts[pi][0] + (pts[pi][0] > W - 150 ? -8 : 31)} y={pts[pi][1] - 28} textAnchor={pts[pi][0] > W - 150 ? "end" : "start"} fontSize="18" fill={T.ink} style={{ fontFamily: T.serif, fontWeight: 700 }}>{peakText}</text>
        </g>
      )}
      {points.map((p, i) => (label || p.year === nowYear || (i % 2 === 0 && Math.abs(i - ni) > 1)) && (
        <text key={p.year} x={pts[i][0]} y={H - 10} textAnchor="middle" fontSize="18" fill={p.year === nowYear || (label && p.year === peakYear) ? T.ink : T.ink3} style={{ fontFamily: T.serif, fontWeight: p.year === nowYear || (label && p.year === peakYear) ? 700 : 400 }}>{label ? label(p) : p.year}</text>
      ))}
    </svg>
  );
}

/* ── 팩폭 ── */

export function HanjiRoast({ data }: { data: HanjiData }) {
  return (
    <>
      <HanjiChapter mark="直言" title="팩폭 세 줄" />
      <ol style={{ margin: "20px 0 0", padding: 0, listStyle: "none" }}>
        {data.roast.map((line, i) => (
          <li key={i} style={{ display: "grid", gridTemplateColumns: "40px 1fr", alignItems: "baseline", padding: "11px 0" }}>
            <span style={{ fontFamily: T.serif, fontSize: 22, color: T.seal }}>{HANJI_NUMERAL[i]}</span>
            <span style={{ fontFamily: T.serif, fontSize: 18, fontWeight: 600, lineHeight: 1.55, wordBreak: "keep-all" }}>{line}</span>
          </li>
        ))}
      </ol>
    </>
  );
}

/* ── 편마다 다른 그림 ── */

/** 편 이름에 맞는 그림 — 없으면 null. 전부 계산값이다 */
export function hanjiVisual(label: string | undefined, data: HanjiData): ReactNode {
  const { chart } = data;
  switch (label) {
    case "기질": return <Balance ratio={data.bodyRatio} body={chart.advanced.bodyStrength} geok={chart.advanced.geokGuk.name} />;
    case "오행": return <FiveCycle counts={chart.elements} />;
    case "관계": return <SinsalList items={relationSinsal(chart.sinsal, 3)} />;
    case "일과 돈": return <GroupColumns counts={chart.tenGodCounts} total={chart.elementTotal - 1} />;
    case "올해": return <Almanac months={data.months} year={data.now.year} nowMonth={data.now.month} />;
    case "내년": return <YearTurn from={data.now.year} months={data.nextMonths} />;
    // 2026-12-24: 올해·내년을 합친 편 — 해 하나와 상·하반기만 그린다 (달 표는 흐름 탭과 새해 운세에 있다). 11·12월이면 다음 해
    case "한 해": { const y = yearAheadOf(data.now.year, data.now.month); return <YearAhead year={y} months={y === data.now.year ? data.months : data.nextMonths} />; }
    case "인생 흐름": return <DaeunScroll daeun={chart.daeun} birthYear={data.birthYear} nowYear={data.now.year} currentStart={data.currentDaeunStart} />;
    default: return null;
  }
}

/** 편 제목 옆 수묵 소품 주소 — 기질은 그 사람 일간 그림. 없으면 null */
export function hanjiSpot(label: string | undefined, data: HanjiData): string | null {
  if (label === "기질") return `${SUMUK}/art-stem-${STEM_FILE[data.fp.day.stem]}.webp`;
  const f = label ? SPOT[label] : undefined;
  return f ? `${SUMUK}/art-${f}.webp` : null;
}

/**
 * 기질 — 붓으로 그은 저울대 위에 인주 점 하나.
 * "내 기운이 센 편" 같은 말은 무슨 뜻인지 안 와닿는다(2026-12-23 사용자) — 사람이 어떻게 움직이는지로 말한다.
 * 뜻은 plain-terms 의 신강·신약·중화 풀이와 같다. 용어는 오른쪽에 작게만.
 */
const BODY_COPY: Record<"strong" | "neutral" | "weak", { head: string; line: string; term: string }> = {
  strong: { head: "내 뜻대로 밀고 가는 힘이 세요", line: "한번 정하면 끝까지 가는 대신, 혼자 정해 버리기 쉬워요.", term: "신강" },
  weak: { head: "주변에 맞춰 움직이는 쪽이에요", line: "분위기를 잘 읽는 대신, 곁에 누가 있느냐에 많이 흔들려요.", term: "신약" },
  neutral: { head: "밀 때와 맞출 때가 고르게 섞여 있어요", line: "어느 한쪽으로 기울지 않아서 상황에 따라 바꿔 쓰기 좋아요.", term: "중화" },
};
function Balance({ ratio, body, geok }: { ratio: number; body: "strong" | "neutral" | "weak"; geok: string }) {
  const pos = Math.min(94, Math.max(6, ratio * 100));
  const c = BODY_COPY[body];
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
        <span style={{ fontFamily: T.serif, fontSize: 18, fontWeight: 700, wordBreak: "keep-all" }}>{c.head}</span>
        <span style={{ flex: "none", fontFamily: T.sans, fontSize: 12, color: T.ink3 }}>{c.term} · {geok}</span>
      </div>
      <p style={{ margin: "4px 0 0", fontFamily: T.sans, fontSize: 14.5, lineHeight: 1.65, color: T.ink2, wordBreak: "keep-all" }}>{c.line}</p>
      <div style={{ position: "relative", marginTop: 16, height: 34 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${SUMUK}/stroke-long.png`} alt="" style={{ position: "absolute", left: 0, top: 9, width: "100%", height: 16, opacity: 0.8 }} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${SUMUK}/disc-fire.png`} alt="" style={{ position: "absolute", left: `${pos}%`, top: -2, width: 38, height: 38, marginLeft: -19, filter: "saturate(1.25) brightness(0.92)" }} />
      </div>
      <div style={{ marginTop: 6, display: "flex", justifyContent: "space-between", fontFamily: T.sans, fontSize: 13.5, color: T.ink3 }}>
        <span>맞추는 쪽</span><span>중간</span><span>밀고 가는 쪽</span>
      </div>
    </div>
  );
}

/** 오행 — 다섯 기운이 서로 낳는 순서로 둘러앉은 담채 원. 원 크기 = 글자 수, 없는 기운은 빈 붓 원 */
function FiveCycle({ counts }: { counts: Record<Element, number> }) {
  const max = Math.max(1, ...ELEMENTS.map((e) => counts[e]));
  const pt = (i: number) => { const a = (-90 + i * 72) * (Math.PI / 180); return { left: 50 + 34 * Math.cos(a), top: 50 + 34 * Math.sin(a) }; };
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 1fr)", gap: 14, alignItems: "center" }}>
      <div role="img" aria-label="오행 분포" style={{ position: "relative", aspectRatio: "1 / 1" }}>
        {ELEMENTS.map((e, i) => {
          const n = counts[e], size = n ? 24 + (n / max) * 22 : 24, { left, top } = pt(i);
          return (
            <div key={e} style={{ position: "absolute", left: `${left}%`, top: `${top}%`, width: `${size}%`, aspectRatio: "1 / 1", transform: "translate(-50%, -50%)", display: "grid", placeItems: "center", background: `url(${SUMUK}/${n ? `disc-${EL[e].file}` : "enso"}.png) center / ${n ? "122%" : "100%"} no-repeat` }}>
              <span style={{ fontFamily: T.serif, fontWeight: 700, fontSize: `clamp(15px, ${n ? 4.2 + n * 0.5 : 3.6}vw, ${n ? 22 + n * 3 : 18}px)`, color: n ? "#F7F1E3" : T.ink3, textShadow: n ? "0 1px 2px rgba(0,0,0,0.25)" : undefined }}>{EL[e].hanja}</span>
            </div>
          );
        })}
      </div>
      <div>
        {ELEMENTS.map((e) => {
          const n = counts[e];
          return (
            <div key={e} style={{ display: "grid", gridTemplateColumns: "20px 38px 1fr auto", alignItems: "center", gap: 6, padding: "7px 0" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${SUMUK}/${n ? `disc-${EL[e].file}` : "enso"}.png`} alt="" width={20} height={20} />
              <span style={{ fontFamily: T.sans, fontSize: 14.5, fontWeight: n === max ? 700 : 400, color: n ? T.ink : T.ink3 }}>{EL[e].plain}</span>
              <span style={{ height: 9, width: `${(n / max) * 100}%`, background: n ? `url(${SUMUK}/stroke-short.png) left center / 100% 100% no-repeat` : undefined, opacity: 0.8 }} />
              <span style={{ fontFamily: T.serif, fontSize: 13.5, color: n ? T.ink : T.seal, fontWeight: n ? 400 : 700 }}>{n ? `${n}글자` : "없음"}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SinsalList({ items }: { items: { name: string; line: string }[] }) {
  if (!items.length) return null;
  return (
    <div>
      {/* 이름만 늘어놓으면 "내게 있다는 건지 그냥 설명인지" 알 수 없다 — 내 사주에 있다고 먼저 밝히고, 낱말 대신 한 문장으로 푼다 (2026-12-24 사용자 의견) */}
      <p style={{ margin: "0 0 4px", fontFamily: T.sans, fontSize: 13.5, color: T.ink3 }}>내 여덟 글자에 들어 있는 기운이에요</p>
      {items.map((s) => (
        <div key={s.name} style={{ padding: "8px 0", display: "grid", gridTemplateColumns: "76px 1fr", gap: 8, alignItems: "baseline" }}>
          <span style={{ fontFamily: T.serif, fontSize: 16, fontWeight: 700 }}>{s.name}</span>
          <span style={{ fontFamily: T.sans, fontSize: 14.5, lineHeight: 1.6, color: T.ink2, wordBreak: "keep-all" }}>{s.line}</span>
        </div>
      ))}
    </div>
  );
}

/** 일과 돈 — 세 기둥. 가장 많은 것만 붉은 담채 원 */
function GroupColumns({ counts, total }: { counts: Partial<Record<Sipshin, number>>; total: number }) {
  const rows = GROUPS.map((g) => ({ ...g, n: g.of.reduce((a, k) => a + (counts[k] ?? 0), 0) }));
  const max = Math.max(...rows.map((r) => r.n));
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)" }}>
      {rows.map((r) => {
        const top = r.n === max && r.n > 0;
        return (
          <div key={r.name} style={{ padding: "4px 0", textAlign: "center" }}>
            <div style={{ width: 58, height: 58, margin: "0 auto", display: "grid", placeItems: "center", fontFamily: T.serif, fontSize: 26, fontWeight: 700, lineHeight: 1, background: `url(${SUMUK}/${top ? "disc-fire" : "enso"}.png) center / ${top ? "120%" : "100%"} no-repeat`, color: top ? "#F7F1E3" : T.ink2 }}>{r.hanja}</div>
            <div style={{ marginTop: 8, fontFamily: T.sans, fontSize: 13.5, color: T.ink2 }}>{r.plain} <span style={{ color: T.ink4 }}>{r.name}</span></div>
            <div style={{ marginTop: 6, display: "flex", justifyContent: "center", gap: 4 }}>
              {Array.from({ length: Math.max(max, 3) }, (_, k) => <span key={k} style={{ width: 8, height: 8, borderRadius: 999, background: k < r.n ? T.ink : "transparent", border: `1px solid ${k < r.n ? T.ink : T.ink4}` }} />)}
            </div>
            <div style={{ marginTop: 6, fontFamily: T.sans, fontSize: 12, color: T.ink3 }}>{r.n ? `나를 뺀 ${total}글자 중 ${r.n}` : "없음"}</div>
          </div>
        );
      })}
    </div>
  );
}

function ToneMark({ tone, light = false, inline = false }: { tone: string; light?: boolean; inline?: boolean }) {
  const slash = tone === "주의";
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`${SUMUK}/${TONE_IMG[tone]}.png`} alt={TONE_NAME[tone]} style={{ display: inline ? "inline-block" : "block", margin: inline ? 0 : "4px auto 0", width: slash ? 22 : 15, height: slash ? 8 : 15, objectFit: "fill", filter: light && tone !== "대길" ? "invert(1) brightness(1.6)" : undefined }} />
  );
}

/** 올해 — 책력처럼 열두 칸 */
function Almanac({ months, year, nowMonth }: { months: FlowPoint[]; year: number; nowMonth: number }) {
  const sc = months.map((m) => m.scores.total);
  const best = months[sc.indexOf(Math.max(...sc))], worst = months[sc.lastIndexOf(Math.min(...sc))]; // 동점이면 늦은 달 (flow.monthPicks 와 같은 규칙)
  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", borderTop: HAIR_RULE, borderLeft: HAIR_RULE }}>
        {months.map((m) => {
          const isBest = m === best, isNow = m.month === nowMonth;
          return (
            <div key={m.key} aria-current={isNow ? "date" : undefined} style={{ position: "relative", padding: "9px 0 10px", textAlign: "center", borderRight: HAIR_RULE, borderBottom: HAIR_RULE, background: isBest ? T.ink : isNow ? T.paperLight : undefined, color: isBest ? T.paperLight : T.ink }}>
              <div style={{ fontFamily: T.sans, fontSize: 12, color: isBest ? "rgba(250,247,240,0.7)" : T.ink3 }}>{m.month}월</div>
              <div style={{ fontFamily: T.serif, fontSize: 16, fontWeight: 700, marginTop: 2 }}>{hanjiHanja(m.stem, m.branch)}</div>
              <ToneMark tone={m.tone.total} light={isBest} />
            </div>
          );
        })}
      </div>
      <div style={{ marginTop: 10, display: "flex", flexWrap: "wrap", gap: "4px 14px", fontFamily: T.sans, fontSize: 12, color: T.ink3 }}>
        {Object.keys(TONE_NAME).map((k) => <span key={k} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><ToneMark tone={k} inline /> {TONE_NAME[k]}</span>)}
        {/* 먹색 칸은 그해 가장 좋은 달 — 칸 안의 표시가 흰색으로 뒤집혀 "범례에 없는 흰 동그라미" 로 보였다 (2026-12-24 사용자 비평) */}
        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><span aria-hidden style={{ display: "inline-block", width: 10, height: 10, background: T.ink }} /> 먹색 칸은 가장 높은 달</span>
      </div>
      <p style={{ margin: "14px 0 0", fontFamily: T.serif, fontSize: 16, lineHeight: 1.6 }}>
        {year}년 가장 높은 달은 <b>{best.month}월</b>, {lowLabel("month", worst.tone.total)}은 <b style={{ color: T.seal }}>{worst.month}월</b>이에요.
      </p>
    </div>
  );
}

/** 한 해 — 그해 간지와 상반기·하반기 등급. 달 이름은 내지 않는다 (종합은 해 단위까지만 말한다) */
function YearAhead({ year, months }: { year: number; months: FlowPoint[] }) {
  const g = yearPillarOf(year);
  const h = halfYearOf(months.map((m) => m.scores.total));
  const cell = (name: string, tone: string, strong: boolean) => (
    <div style={{ textAlign: "center", padding: "12px 0" }}>
      <div style={{ fontFamily: T.sans, fontSize: 12, color: T.ink3 }}>{name}</div>
      <div style={{ marginTop: 4, fontFamily: T.serif, fontSize: 18, fontWeight: strong ? 700 : 500, color: T.ink }}>{TONE_NAME[tone]}</div>
      {/* 등급이 같아도 글은 "하반기가 낫다" 고 말한다 (같은 계산, flow.halfYearOf) — 표가 둘 다 "보통" 으로만 적으면 글이 틀려 보인다 */}
      <div style={{ marginTop: 4, minHeight: 18, fontFamily: T.sans, fontSize: 12, color: T.seal }}>{strong ? "더 나은 쪽" : ""}</div>
    </div>
  );
  return (
    <div>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontFamily: T.serif, fontSize: 60, fontWeight: 700, lineHeight: 1.05 }}>{hanjiHanja(g.stem, g.branch)}</div>
        <div style={{ marginTop: 4, fontFamily: T.sans, fontSize: 12, color: T.ink2 }}>{year} {g.stem}{g.branch}년</div>
      </div>
      <div style={{ marginTop: 16, display: "grid", gridTemplateColumns: "1fr 1fr", borderTop: HAIR_RULE, borderBottom: HAIR_RULE }}>
        {cell("상반기", h.first.tone, h.better === "first")}
        <div style={{ borderLeft: HAIR_RULE }}>{cell("하반기", h.second.tone, h.better === "second")}</div>
      </div>
    </div>
  );
}

function YearTurn({ from, months }: { from: number; months: FlowPoint[] }) {
  const a = yearPillarOf(from), b = yearPillarOf(from + 1);
  const sc = months.map((m) => m.scores.total);
  const best = months[sc.indexOf(Math.max(...sc))], worst = months[sc.lastIndexOf(Math.min(...sc))]; // 동점이면 늦은 달 (flow.monthPicks 와 같은 규칙)
  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", gap: 14 }}>
        <div style={{ textAlign: "center", color: T.ink4 }}>
          <div style={{ fontFamily: T.serif, fontSize: 40, fontWeight: 700, lineHeight: 1.1 }}>{hanjiHanja(a.stem, a.branch)}</div>
          <div style={{ marginTop: 4, fontFamily: T.sans, fontSize: 12 }}>{from} {a.stem}{a.branch}년</div>
        </div>
        <span aria-hidden style={{ fontFamily: T.serif, fontSize: 22, color: T.seal }}>→</span>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontFamily: T.serif, fontSize: 60, fontWeight: 700, lineHeight: 1.05 }}>{hanjiHanja(b.stem, b.branch)}</div>
          <div style={{ marginTop: 4, fontFamily: T.sans, fontSize: 12, color: T.ink2 }}>{from + 1} {b.stem}{b.branch}년</div>
        </div>
      </div>
      <p style={{ margin: "18px 0 0", textAlign: "center", fontFamily: T.serif, fontSize: 16 }}>
        가장 높은 달 <b>{best.month}월</b><span style={{ margin: "0 12px", color: T.ink4 }}>|</span>{lowLabel("month", worst.tone.total)} <b style={{ color: T.seal }}>{worst.month}월</b>
      </p>
    </div>
  );
}

/** 인생 흐름 — 두루마리처럼 옆으로 펴는 대운 */
function DaeunScroll({ daeun, birthYear, nowYear, currentStart }: { daeun: DaeunFact[]; birthYear: number; nowYear: number; currentStart?: number }) {
  return (
    <div style={{ margin: `0 -${T.gutter}px`, padding: `0 ${T.gutter}px`, overflowX: "auto", scrollbarWidth: "none" }}>
      <div style={{ display: "inline-flex", borderTop: `3px double ${T.ruleStrong}`, borderBottom: `3px double ${T.ruleStrong}` }}>
        {daeun.slice(0, 8).map((d, i) => {
          const cur = d.startYear === currentStart, past = d.startYear + 10 <= nowYear;
          const age = d.startYear - birthYear;
          return (
            <div key={d.startYear} style={{ position: "relative", flex: "none", width: 86, padding: "14px 0 14px", textAlign: "center", borderLeft: i ? HAIR_RULE : "none", background: cur ? T.ink : undefined, color: cur ? T.paperLight : past ? T.ink4 : T.ink }}>
              <div style={{ fontFamily: T.sans, fontSize: 12, color: cur ? "rgba(250,247,240,0.65)" : T.ink3, fontVariantNumeric: "tabular-nums" }}>{age}~{age + 9}세</div>
              <div style={{ fontFamily: T.serif, fontSize: 30, fontWeight: 700, lineHeight: 1.15, writingMode: "vertical-rl", margin: "6px auto 0" }}>{hanjiHanja(d.stem, d.branch)}</div>
              <div style={{ marginTop: 6, fontFamily: T.sans, fontSize: 12 }}>{d.stem}{d.branch}</div>
              <div style={{ marginTop: 2, fontFamily: T.sans, fontSize: 12, color: cur ? T.gold : T.ink4 }}>{d.startYear}</div>
              {/* 도장은 칸 아래에 따로 — 오른쪽 위에 얹었더니 "21~30세" 의 "세" 를 덮었다 (2026-12-24 사용자 비평 3차) */}
              {cur && <div style={{ marginTop: 8, display: "flex", justifyContent: "center" }}><HanjiSeal text="今" size={20} /></div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── 처방 ── */

/** 처방 칸 — 채워 줄 기운, 곁에 두면 좋은 것 세 가지(어떻게 쓰는지 한 줄씩), 오늘 해볼 것 */
export function HanjiRemedy({ title, children, lucky, todo }: { title: string; children: ReactNode; lucky: LuckyCard | null; todo?: ReactNode }) {
  return (
    <div style={{ position: "relative", background: T.paperLight, border: `1px solid ${T.ruleStrong}`, boxShadow: `0 0 0 4px ${T.paperLight}, 0 0 0 5px ${T.rule}, 0 14px 34px rgba(31,27,23,0.12)`, overflow: "hidden" }}>
      {lucky && (
        // 채워 줄 기운의 소품을 구석에 — 물이면 찻잔, 불이면 화로
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`${SUMUK}/art-${CURE_FILE[lucky.element]}.webp`} alt="" style={{ position: "absolute", right: 6, top: 8, width: 124, height: 124 }} />
      )}
      <div style={{ position: "relative", padding: "30px 24px 26px" }}>
        {lucky && (
          <p style={{ margin: 0, fontFamily: T.sans, fontSize: 13.5, color: T.ink2 }}>
            <span style={{ fontFamily: T.serif, fontSize: 16, fontWeight: 700, color: T.seal, marginRight: 6 }}>{EL[lucky.element].hanja}</span>
            {EL[lucky.element].plain} 기운을 채워 주면 좋아요
          </p>
        )}
        <h3 style={{ margin: "10px 0 0", maxWidth: lucky ? "64%" : undefined, fontFamily: T.serif, fontSize: HANJI_TITLE_SIZE, fontWeight: 700, lineHeight: 1.4, wordBreak: "keep-all" }}>{title}</h3>
        <div style={{ marginTop: 14 }}>{children}</div>

        {lucky && (
          <>
            <p style={{ margin: "26px 0 0", fontFamily: T.serif, fontSize: 16, fontWeight: 700 }}>곁에 두면 좋은 것 세 가지</p>
            <p style={{ margin: "4px 0 0", fontFamily: T.sans, fontSize: 13.5, lineHeight: 1.65, color: T.ink3, wordBreak: "keep-all" }}>
              {lucky.plainLine} 꼭 지켜야 하는 건 아니에요. 고를 일이 있을 때 떠올려 보세요.
            </p>
            <div style={{ marginTop: 8 }}>
              {[
                { k: "색", v: lucky.color, how: `${lucky.color} 옷이나 소품을 하나 곁에 둬 보세요.`, swatch: true },
                { k: "숫자", v: lucky.numbers.join(" · "), how: "날짜나 자리를 고를 때 이 숫자부터 살펴보는 게 좋아요." },
                { k: "방향", v: lucky.direction, how: `자주 앉는 자리를 ${lucky.direction}에 두는 게 좋아요.` },
              ].map((x) => (
                <div key={x.k} style={{ display: "grid", gridTemplateColumns: "58px 1fr", gap: 14, alignItems: "center", padding: "10px 0" }}>
                  <div style={{ width: 58, height: 58, display: "grid", placeItems: "center", background: `url(${SUMUK}/${x.swatch ? `disc-${EL[lucky.element].file}` : "enso"}.png) center / ${x.swatch ? "120%" : "100%"} no-repeat`, fontFamily: T.serif, fontSize: 16, fontWeight: 700, color: x.swatch ? "#F7F1E3" : T.ink }}>{x.k}</div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontFamily: T.serif, fontSize: 22, fontWeight: 700, lineHeight: 1.3 }}>{x.v}</div>
                    <div style={{ marginTop: 2, fontFamily: T.sans, fontSize: 14.5, lineHeight: 1.6, color: T.ink2, wordBreak: "keep-all" }}>{x.how}</div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {todo && (
          <div style={{ marginTop: 22, padding: "16px 18px", background: HANJI_PAPER }}>
            <p style={{ margin: 0, fontFamily: T.sans, fontSize: 13.5, color: T.seal, fontWeight: 700 }}>해볼 것</p>
            <p style={{ margin: "5px 0 0", fontFamily: T.serif, fontSize: 18, fontWeight: 700, lineHeight: 1.6, wordBreak: "keep-all" }}>{todo}</p>
          </div>
        )}
        <div style={{ marginTop: 20, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="술자리" width={26} height={26} style={{ borderRadius: 3 }} />
          <span style={{ fontFamily: T.sans, fontSize: 12, color: T.ink3 }}>drinkplace.kr/saju</span>
        </div>
      </div>
    </div>
  );
}

/** "해볼 것" 한 줄 — 붉은 꼬리표 옆에 */
export function HanjiAction({ children }: { children: ReactNode }) {
  return (
    <div style={{ marginTop: 22, display: "grid", gridTemplateColumns: "auto 1fr", gap: 12, alignItems: "start" }}>
      <span style={{ fontFamily: T.serif, fontSize: 12, color: T.seal, border: `1px solid ${T.seal}`, padding: "2px 6px", lineHeight: 1.4, marginTop: 3 }}>해볼 것</span>
      <p style={{ margin: 0, fontFamily: T.serif, fontSize: 16, fontWeight: 600, lineHeight: 1.65, wordBreak: "keep-all" }}>{children}</p>
    </div>
  );
}

/** 풀이 끝의 해볼 것 세 가지 — 번호와 한 줄씩. 편마다 붙던 "해볼 것" 상자를 대신한다 */
export function HanjiTodos({ items }: { items: string[] }) {
  return (
    <ol style={{ listStyle: "none", margin: "20px 0 0", padding: 0, borderTop: `3px double ${T.ruleStrong}`, borderBottom: `3px double ${T.ruleStrong}` }}>
      {items.map((t, i) => (
        <li key={i} style={{ display: "grid", gridTemplateColumns: "34px 1fr", alignItems: "baseline", padding: "14px 0", borderTop: i ? HAIR_RULE : "none" }}>
          <span style={{ fontFamily: T.serif, fontSize: 18, color: T.seal }}>{HANJI_NUMERAL[i] ?? i + 1}</span>
          <span style={{ fontFamily: T.serif, fontSize: 16, fontWeight: 600, lineHeight: 1.65, wordBreak: "keep-all" }}>{t}</span>
        </li>
      ))}
    </ol>
  );
}

/* ── 기다리는 화면 ── */

/**
 * 풀이를 쓰는 동안 — 손이 벼루에 먹을 가는 수묵 영상 (맞물리는 지점에서 이어 붙여 끊김 없이 돈다).
 * 영상 바탕은 흰색으로 맞춰 두고 한지 위에 곱하기로 얹는다. 움직임을 줄인 기기에서는 첫 장면 그림.
 */
export function HanjiWaiting({ title, lines, children }: { title: string; lines: string[]; children?: ReactNode }) {
  const LOOP = 5; // 안내 문장이 바뀌는 간격(초)
  return (
    <div style={{ padding: "0 0 30px", textAlign: "center" }}>
      <style>{`
        @keyframes hj-wait-step { 0% { opacity: 0; } 5%, ${Math.round(100 / lines.length) - 5}% { opacity: 1; } ${(100 / lines.length).toFixed(1)}%, 100% { opacity: 0; } }
        .hj-wait-step { animation: hj-wait-step ${LOOP * lines.length}s ease infinite both; }
        .hj-wait-still { display: none; }
        @media (prefers-reduced-motion: reduce) {
          .hj-wait-video { display: none; } .hj-wait-still { display: block; }
          .hj-wait-step { animation: none; opacity: 0; } .hj-wait-step:first-child { opacity: 1; }
        }
      `}</style>
      <video className="hj-wait-video" src={`${SUMUK}/wait-grind.mp4`} poster={`${SUMUK}/wait-grind.jpg`} autoPlay muted loop playsInline preload="auto"
        style={{ display: "block", width: 260, height: 260, margin: "0 auto -22px", mixBlendMode: "multiply" }} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="hj-wait-still" src={`${SUMUK}/wait-grind.jpg`} alt="" style={{ width: 260, height: 260, margin: "0 auto -22px", mixBlendMode: "multiply" }} />
      <p style={{ margin: 0, fontFamily: T.serif, fontSize: 22, fontWeight: 700, color: T.ink }}>{title}</p>
      <div style={{ position: "relative", height: 24, marginTop: 8 }}>
        {lines.map((t, i) => (
          <span key={t} className="hj-wait-step" style={{ position: "absolute", inset: 0, fontFamily: T.sans, fontSize: 14.5, color: T.ink2, animationDelay: `${i * LOOP}s` }}>{t}</span>
        ))}
      </div>
      {children}
    </div>
  );
}
