"use client";

/**
 * 이 사안을 어느 성향 매체가 다뤘나 — 숫자와 막대 하나. 점수도 판단도 아니다.
 * 막대는 회색 세 단계로만 칠한다: 파랑·빨강은 이 사이트에서 정당 색이라,
 * 매체 성향에 쓰면 "이 매체 = 이 정당"으로 읽힌다.
 */
import { useMemo } from "react";
import { track } from "@/lib/analytics";
import { LEANS, LEAN_LABEL, mediaCoverage, type Lean } from "@/lib/media-coverage";
import type { StoryArticle } from "@/types";

const SHADE: Record<Lean, string> = {
  progressive: "var(--fg-3)",
  center: "var(--line-strong)",
  conservative: "var(--fg-2)",
};

export function StoryCoverage({ articles, slug }: { articles: StoryArticle[]; slug: string }) {
  const c = useMemo(() => mediaCoverage(articles), [articles]);
  if (!c) return null;
  return (
    <details
      className="group mt-3"
      onToggle={(e) => {
        if ((e.currentTarget as HTMLDetailsElement).open) track("story_coverage_open", { slug, mapped: c.mapped });
      }}
    >
      <summary className="cursor-pointer list-none text-meta text-fg-3 [&::-webkit-details-marker]:hidden">
        <span className="flex h-1.5 w-full max-w-[320px] overflow-hidden rounded-full" aria-hidden>
          {LEANS.map((l) =>
            c.counts[l] > 0 ? (
              <span key={l} style={{ width: `${(100 * c.counts[l]) / c.mapped}%`, backgroundColor: SHADE[l] }} />
            ) : null,
          )}
        </span>
        <span className="mt-1.5 block tabular-nums">
          다룬 매체 {LEANS.map((l) => `${LEAN_LABEL[l]} ${c.counts[l]}`).join(" · ")}
          <span className="ml-1 underline decoration-dotted underline-offset-2 group-open:hidden">매체 보기</span>
        </span>
        {c.missing && (
          <span className="mt-0.5 block text-fg-2">
            {LEAN_LABEL[c.missing]} 매체 기사는 아직 모이지 않았어요.
          </span>
        )}
      </summary>
      <div className="mt-2 space-y-1 text-meta leading-[1.6] text-fg-3">
        {LEANS.map((l) =>
          c.outlets[l].length > 0 ? (
            <p key={l} className="m-0">
              <span className="text-fg-2">{LEAN_LABEL[l]}</span> {c.outlets[l].join(", ")}
            </p>
          ) : null,
        )}
        <p className="m-0">
          매체 성향은 이 사이트가 나눈 분류예요. 법원·검찰 같은 기관과 분류에 없는 매체 기사 {c.unmapped}건은 세지 않았어요.
        </p>
      </div>
    </details>
  );
}
