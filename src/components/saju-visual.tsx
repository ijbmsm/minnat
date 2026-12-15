"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { STEMS, BRANCHES, STEM_DATA, BRANCH_DATA, type Stem, type Branch, type Element } from "@/lib/saju/constants";
import { INK, mix } from "@/lib/saju-ink";

/**
 * 사주 화면의 그림 조각들. 글보다 먼저 눈에 들어오게 하려고 만든다.
 * 외부 그림·유료 생성 없이 오행 색(--sj-el-*)과 SVG 만 쓴다 — 라이트·다크 둘 다 테마 변수를 따른다.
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

// ── 열두 동물 — 지지(일지)를 그림으로. Fluent Emoji Flat(MIT), public/saju/animals/LICENSE.txt ──

const ANIMAL_FILE: Record<Branch, string> = {
  자: "rat",
  축: "ox",
  인: "tiger",
  묘: "rabbit",
  진: "dragon",
  사: "snake",
  오: "horse",
  미: "sheep",
  신: "monkey",
  유: "rooster",
  술: "dog",
  해: "pig",
};

export function animalSrc(branch: Branch): string {
  return `/saju/animals/${ANIMAL_FILE[branch]}.svg`;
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
  const el = BRANCH_DATA[branch].element;
  return (
    <span
      role="img"
      aria-label={BRANCH_DATA[branch].animal}
      className="sj-tile-in"
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        background: elSoft(el, 18),
        boxShadow: `inset 0 0 0 1.5px ${elSoft(el, 45)}`,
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
          background: filled ? elSoft(el!, 15) : "transparent",
          border: filled
            ? `1px solid ${elSoft(el!, 38)}`
            : `1px dashed ${INK.cardLine}`,
          color: filled ? EL_VAR[el!] : INK.ink28,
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
        borderRadius: sm ? 11 : 13,
        background: highlight ? "rgb(var(--sj-gold-rgb) / 0.07)" : "transparent",
        boxShadow: highlight ? `inset 0 0 0 1px ${mix(INK.gold, 0x55)}` : "none",
        minWidth: 0,
      }}
    >
      <span
        style={{
          textAlign: "center",
          fontSize: sm ? 10.5 : 11.5,
          fontFamily: "var(--font-sans, sans-serif)",
          fontWeight: highlight ? 700 : 500,
          color: highlight ? INK.gold : INK.ink45,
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

// ── 첫 화면 사주 카드: 네 기둥이 천천히 바뀌며 "여기 내 글자가 들어간다" 를 보여 준다 ──

const LABELS = ["시주", "일주", "월주", "년주"] as const;
// 서버와 첫 화면이 같게 — 처음엔 정해진 글자, 그다음부터만 바뀐다
const START: [Stem, Branch][] = [["경", "오"], ["갑", "자"], ["병", "인"], ["임", "진"]];

export function CyclingPillars() {
  const [pairs, setPairs] = useState(START);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let i = 0;
    const id = window.setInterval(() => {
      i += 1;
      const slot = i % 4;
      setPairs((prev) => {
        const next = prev.slice() as [Stem, Branch][];
        const [st, br] = prev[slot];
        next[slot] = [
          STEMS[(STEMS.indexOf(st) + 3 + slot) % 10],
          BRANCHES[(BRANCHES.indexOf(br) + 5 + slot) % 12],
        ];
        return next;
      });
    }, 1400);
    return () => window.clearInterval(id);
  }, []);
  return (
    <span aria-hidden style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))", gap: 6 }}>
      {pairs.map(([st, br], i) => (
        <PillarTile key={`${i}-${st}${br}`} label={LABELS[i]} stem={st} branch={br} highlight={i === 1} size="sm" />
      ))}
    </span>
  );
}

// ── 풀이 종류별 그림 ──

export type SajuArtKind = "full" | "today" | "love" | "career" | "compat";

export function SajuTypeArt({ kind, style }: { kind: SajuArtKind; style?: CSSProperties }) {
  const common = { viewBox: "0 0 160 100", role: "img" as const, style: { display: "block", width: "100%", height: "auto", ...style } };
  const wood = EL_VAR["목"], fire = EL_VAR["화"], earth = EL_VAR["토"], metal = EL_VAR["금"], water = EL_VAR["수"];
  const soft = (c: string, p = 18) => `color-mix(in srgb, ${c} ${p}%, transparent)`;
  const gold = "var(--sj-gold)";

  if (kind === "full") {
    // 네 기둥 여덟 칸 — 일주에 금색 테
    const cols: [string, string, string, string][] = [
      ["庚", "午", metal, fire],
      ["甲", "子", wood, water],
      ["丙", "寅", fire, wood],
      ["壬", "辰", water, earth],
    ];
    return (
      <svg {...common} aria-label="네 기둥 여덟 글자">
        {cols.map(([a, b, ca, cb], i) => {
          const x = 14 + i * 35;
          return (
            <g key={i}>
              {i === 1 && <rect x={x - 4} y={6} width={36} height={88} rx={9} fill="none" stroke={gold} strokeOpacity={0.6} />}
              <rect x={x} y={10} width={28} height={38} rx={6} fill={soft(ca)} stroke={soft(ca, 45)} />
              <text x={x + 14} y={36} textAnchor="middle" fontSize={18} fontFamily={SERIF} fill={ca}>{a}</text>
              <rect x={x} y={52} width={28} height={38} rx={6} fill={soft(cb)} stroke={soft(cb, 45)} />
              <text x={x + 14} y={78} textAnchor="middle" fontSize={18} fontFamily={SERIF} fill={cb}>{b}</text>
            </g>
          );
        })}
      </svg>
    );
  }
  if (kind === "today") {
    return (
      <svg {...common} aria-label="떠오르는 해">
        <defs>
          <clipPath id="sj-today-sky">
            <rect x={0} y={0} width={160} height={72} />
          </clipPath>
        </defs>
        <g clipPath="url(#sj-today-sky)">
          <circle cx={80} cy={72} r={46} fill={soft(fire, 8)} />
          <circle cx={80} cy={72} r={26} fill={soft(fire, 30)} stroke={fire} strokeOpacity={0.7} />
          {[-60, -30, 0, 30, 60].map((d) => {
            const r = (d - 90) * (Math.PI / 180);
            return (
              <line key={d} x1={80 + Math.cos(r) * 33} y1={72 + Math.sin(r) * 33} x2={80 + Math.cos(r) * 41} y2={72 + Math.sin(r) * 41}
                stroke={fire} strokeWidth={2.2} strokeLinecap="round" strokeOpacity={0.75} />
            );
          })}
        </g>
        <line x1={18} y1={72} x2={142} y2={72} stroke={earth} strokeWidth={2} strokeLinecap="round" />
        <line x1={38} y1={82} x2={122} y2={82} stroke={earth} strokeOpacity={0.5} strokeWidth={2} strokeLinecap="round" />
        <line x1={58} y1={91} x2={102} y2={91} stroke={earth} strokeOpacity={0.3} strokeWidth={2} strokeLinecap="round" />
        <path d="M132 18 a10 10 0 1 0 8 15 a8 8 0 1 1 -8 -15 z" fill={soft(water, 45)} stroke={water} strokeOpacity={0.8} />
      </svg>
    );
  }
  if (kind === "love") {
    return (
      <svg {...common} aria-label="두 사람을 잇는 붉은 실">
        <circle cx={38} cy={50} r={20} fill={soft(wood)} stroke={wood} strokeOpacity={0.6} />
        <circle cx={122} cy={50} r={20} fill={soft(water)} stroke={water} strokeOpacity={0.6} />
        <path d="M56 56 C 72 82, 74 20, 80 46 C 86 72, 92 22, 104 44" fill="none" stroke={fire} strokeWidth={2.4} strokeLinecap="round" />
        <path d="M80 38 c -3 -5 -10 -4 -10 2 c 0 5 7 9 10 12 c 3 -3 10 -7 10 -12 c 0 -6 -7 -7 -10 -2 z" fill={fire} fillOpacity={0.85} />
        <text x={38} y={56} textAnchor="middle" fontSize={16} fontFamily={SERIF} fill={wood}>我</text>
        <text x={122} y={56} textAnchor="middle" fontSize={16} fontFamily={SERIF} fill={water}>緣</text>
      </svg>
    );
  }
  if (kind === "career") {
    const stack = (x: number, n: number) =>
      Array.from({ length: n }).map((_, k) => (
        <g key={`${x}-${k}`}>
          <ellipse cx={x} cy={84 - k * 9} rx={15} ry={5} fill={soft(earth, 40)} stroke={earth} strokeOpacity={0.8} />
        </g>
      ));
    return (
      <svg {...common} aria-label="쌓이는 동전">
        {stack(40, 3)}
        {stack(80, 5)}
        {stack(120, 7)}
        <path d="M26 58 L 66 40 L 92 46 L 134 14" fill="none" stroke={wood} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
        <path d="M124 13 L 135 13 L 135 24" fill="none" stroke={wood} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={22} cy={22} r={8} fill="none" stroke={metal} strokeOpacity={0.7} />
        <rect x={19} y={19} width={6} height={6} fill="none" stroke={metal} strokeOpacity={0.7} />
      </svg>
    );
  }
  // compat
  return (
    <svg {...common} aria-label="겹치는 두 원">
      <defs>
        <clipPath id="sj-compat-clip">
          <circle cx={64} cy={50} r={32} />
        </clipPath>
      </defs>
      <circle cx={64} cy={50} r={32} fill={soft(fire, 16)} stroke={fire} strokeOpacity={0.6} />
      <circle cx={96} cy={50} r={32} fill={soft(water, 16)} stroke={water} strokeOpacity={0.6} />
      <circle cx={96} cy={50} r={32} clipPath="url(#sj-compat-clip)" fill={soft(gold, 40)} />
      <text x={80} y={56} textAnchor="middle" fontSize={17} fontFamily={SERIF} fill={gold}>合</text>
    </svg>
  );
}
