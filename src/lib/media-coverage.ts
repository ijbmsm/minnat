/**
 * 사안 하나를 어느 성향 매체가 얼마나 다뤘나 — 세기만 한다.
 *
 * 점수가 아니다. 어느 쪽이 옳다는 뜻도 아니다. "이 이야기를 보수 성향 매체는 아직
 * 다루지 않았다" 같은 사실을 보여 줄 뿐이다(Ground News 의 bias bar·Blindspot 와 같은 생각).
 *
 * 성향 분류는 constants.MEDIA_LEAN — 우리가 정한 분류다(계열 MEDIA_GROUPS 와 달리 사실 확인이 아님).
 * 그래서 화면에서도 "이 사이트 분류"라고 밝힌다. 분류에 없는 매체(법원·검찰·지역지 등)는 세지 않는다.
 */
import { MEDIA_LEAN } from "./constants";

export type Lean = "progressive" | "center" | "conservative";
export const LEANS: Lean[] = ["progressive", "center", "conservative"];
export const LEAN_LABEL: Record<Lean, string> = {
  progressive: "진보 성향",
  center: "중도",
  conservative: "보수 성향",
};

/** 분류된 기사가 이보다 적으면 막대를 보여 주지 않는다 — 한두 건으로 "한쪽만"이라 말하면 과장이다 */
export const COVERAGE_MIN = 3;

export interface Coverage {
  counts: Record<Lean, number>;
  outlets: Record<Lean, string[]>;
  mapped: number;
  unmapped: number;
  /** 진보·보수 중 한쪽이 0건이고 반대쪽이 COVERAGE_MIN 건 이상일 때, 다루지 않은 쪽 */
  missing: Lean | null;
}

export function leanOf(source: string | null | undefined): Lean | null {
  if (!source) return null;
  const v = MEDIA_LEAN[source.trim()];
  return v === "progressive" || v === "center" || v === "conservative" ? v : null;
}

export function mediaCoverage(articles: { id: string; source_name: string }[]): Coverage | null {
  const seen = new Set<string>();
  const counts: Record<Lean, number> = { progressive: 0, center: 0, conservative: 0 };
  const outletSets: Record<Lean, Set<string>> = { progressive: new Set(), center: new Set(), conservative: new Set() };
  let unmapped = 0;
  for (const a of articles) {
    if (seen.has(a.id)) continue;
    seen.add(a.id);
    const l = leanOf(a.source_name);
    if (!l) { unmapped++; continue; }
    counts[l]++;
    outletSets[l].add(a.source_name.trim());
  }
  const mapped = counts.progressive + counts.center + counts.conservative;
  if (mapped < COVERAGE_MIN) return null;
  let missing: Lean | null = null;
  if (counts.progressive === 0 && counts.conservative >= COVERAGE_MIN) missing = "progressive";
  if (counts.conservative === 0 && counts.progressive >= COVERAGE_MIN) missing = "conservative";
  const outlets = Object.fromEntries(
    LEANS.map((l) => [l, [...outletSets[l]].sort((x, y) => x.localeCompare(y, "ko"))]),
  ) as Record<Lean, string[]>;
  return { counts, outlets, mapped, unmapped, missing };
}
