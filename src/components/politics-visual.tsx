import type { IssueCategory } from "@/types";

/**
 * 정치 화면의 그림 조각 — 글 줄만 늘어서 보이지 않게, 누가·무슨 종류·얼마나 크게를 모양으로 먼저 보여 준다.
 * 인물 사진은 쓰지 않는다(사진 이용 조건을 확인하지 못했다). 이름 첫 글자를 정당 색 동그라미에 담는다.
 */

type IconKind = "gavel" | "shield" | "check" | "hand" | "search" | "speech" | "doc" | "calendar" | "news" | "phone" | "people";

const CATEGORY_ICON: Record<string, IconKind> = {
  criminal_conviction: "gavel",
  civil_judgment: "gavel",
  ethics_violation: "shield",
  factcheck_false: "check",
  self_admission: "hand",
  official_misconduct: "search",
  controversial_statement: "speech",
  policy_record: "doc",
  attendance_record: "calendar",
  media_coverage: "news",
  politician_sns: "phone",
  social_controversy: "people",
  bill_proposed: "doc",
  bill_committee: "doc",
  bill_plenary: "doc",
  bill_promulgated: "doc",
  bill_enforced: "doc",
};

const PATHS: Record<IconKind, string> = {
  // 24x24, 선 아이콘
  gavel: "M14.5 3.5l6 6M12 6l6 6M9.5 8.5l6 6M13 5l-5 5 6 6 5-5M8 10l-5.5 5.5a1.4 1.4 0 002 2L10 12M4 21h9",
  shield: "M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3zM9 12l2 2 4-4",
  check: "M4 6h16M4 12h9M4 18h7M15.5 15.5l5 5M20.5 15.5l-5 5",
  hand: "M8 13V5.5a1.5 1.5 0 013 0V11m0-6.5a1.5 1.5 0 013 0V11m0-5a1.5 1.5 0 013 0v7.5c0 4-2.5 7.5-6.5 7.5S6 18.5 5 16l-1.6-3.2a1.5 1.5 0 012.6-1.5L8 14",
  search: "M10.5 17a6.5 6.5 0 100-13 6.5 6.5 0 000 13zM15.5 15.5L21 21",
  speech: "M4 5h16v11H9l-5 4V5zM8 9.5h8M8 12.5h5",
  doc: "M6 3h8l4 4v14H6V3zM14 3v4h4M9 12h6M9 16h6",
  calendar: "M4 6h16v15H4V6zM4 10h16M8 3v5M16 3v5M8 14h2M14 14h2M8 17h2",
  news: "M4 5h13v14a2 2 0 01-2 2H6a2 2 0 01-2-2V5zM17 9h3v10a2 2 0 01-2 2M7.5 9h6M7.5 12.5h6M7.5 16h4",
  phone: "M7 2.5h10a1 1 0 011 1v17a1 1 0 01-1 1H7a1 1 0 01-1-1v-17a1 1 0 011-1zM10.5 18.5h3",
  people: "M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20c.6-3.6 3.2-6 6.5-6s5.9 2.4 6.5 6M16 4.5a3.5 3.5 0 010 6.5M18 14c2 .7 3.3 2.9 3.6 6",
};

export function CategoryIcon({ category, size = 14, color = "currentColor" }: { category: IssueCategory | string; size?: number; color?: string }) {
  const kind = CATEGORY_ICON[category] ?? "doc";
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <path d={PATHS[kind]} />
    </svg>
  );
}

/** 이름 첫 글자를 정당 색 동그라미에. 이름이 없으면 사건 종류 아이콘 */
export function ActorAvatar({
  name,
  color,
  category,
  size = 44,
}: {
  name?: string | null;
  color: string;
  category: IssueCategory | string;
  size?: number;
}) {
  const initial = (name ?? "").trim().charAt(0);
  return (
    <span
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        flexShrink: 0,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        background: `color-mix(in srgb, ${color} 16%, transparent)`,
        boxShadow: `inset 0 0 0 1.5px color-mix(in srgb, ${color} 55%, transparent)`,
        color,
        fontWeight: 700,
        fontSize: Math.round(size * 0.42),
        lineHeight: 1,
      }}
    >
      {initial || <CategoryIcon category={category} size={Math.round(size * 0.48)} />}
    </span>
  );
}

/** 몇 개 매체가 다뤘는지 — 점 10개 중 몇 개가 찼는지로 크기를 먼저 보이게 */
export function CoverageDots({ count, color, max = 10 }: { count: number; color: string; max?: number }) {
  const filled = Math.min(count, max);
  return (
    <span className="inline-flex items-center gap-1.5" aria-label={`${count}개 매체 보도`}>
      <span aria-hidden className="inline-flex gap-[3px]">
        {Array.from({ length: max }).map((_, i) => (
          <span
            key={i}
            style={{
              width: 5,
              height: 5,
              borderRadius: 2,
              background: i < filled ? color : "rgb(var(--fg-max-rgb) / 0.12)",
              opacity: i < filled ? 0.55 + 0.45 * ((i + 1) / filled) : 1,
            }}
          />
        ))}
      </span>
      <span>
        {count}개 매체{count > max ? "+" : ""}
      </span>
    </span>
  );
}
