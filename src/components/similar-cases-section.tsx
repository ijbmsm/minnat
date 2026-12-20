"use client";

import Link from "next/link";
import type { SimilarCase, CriminalStage } from "@/types";
import { CATEGORY_MAP, CAMP_COLORS, CRIMINAL_STAGE_LABEL } from "@/lib/constants";

// 상세 페이지와 같은 토큰. 중첩 카드를 걷어내고 구분선 리스트로 둔다.
const CAMP_DOT: Record<string, string> = { blue: "#3b82f6", red: "#ef4444" };
const CAMP_TEXT: Record<string, string> = { blue: "var(--camp-blue-text)", red: "var(--camp-red-text)" };

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="mb-5 text-caption font-bold tracking-[0.02em] text-fg-3">{children}</p>;
}

// ── Skeleton ──

export function SimilarCasesSkeleton() {
  return (
    <div>
      <SectionLabel>비슷한 기록</SectionLabel>
      <div>
        {[...Array(3)].map((_, i) => (
          <div key={i} className="animate-pulse border-b border-line py-4">
            <div className="mb-2.5 flex items-center gap-2.5">
              <span className="h-1.5 w-1.5 rounded-full bg-line-strong" />
              <span className="h-3 w-16 rounded bg-raised" />
            </div>
            <span className="block h-4 w-3/4 rounded bg-raised" />
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Content ──

export function SimilarCasesContent({ cases }: { cases: SimilarCase[] }) {
  if (cases.length === 0) return null;

  return (
    <div>
      <SectionLabel>비슷한 기록</SectionLabel>

      <div>
        {/* '유사도 89%' 는 기술 용어라 뺐고, 관련이 옅은 뒤쪽은 세 개만 남긴다 (2026-12-20 UX 점검) */}
        {cases.slice(0, 3).map((c) => {
          const config = CATEGORY_MAP[c.category];
          const dot = CAMP_DOT[c.camp] ?? "var(--fg-4)";
          const text = CAMP_TEXT[c.camp] ?? "var(--fg-2)";

          return (
            <Link
              key={c.id}
              href={`/issues/${c.representative_issue_id}`}
              className="group block border-b border-line py-4 transition-opacity hover:opacity-75"
            >
              <div className="mb-2.5 flex flex-wrap items-center gap-2.5">
                <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: dot }} />
                <span className="text-xs font-semibold" style={{ color: text }}>
                  {CAMP_COLORS[c.camp as "blue" | "red"]?.label ?? "무관"}
                </span>
                <span aria-hidden className="h-[3px] w-[3px] rounded-full bg-line-strong" />
                <span className="text-xs text-fg-3">{config?.label}</span>
                {c.criminal_stage && c.criminal_stage in CRIMINAL_STAGE_LABEL && (
                  <span className="text-xs text-danger">
                    {CRIMINAL_STAGE_LABEL[c.criminal_stage as CriminalStage]}
                  </span>
                )}
                {c.actor_name && <span className="text-xs text-fg-3">{c.actor_name}</span>}
              </div>

              <p className="m-0 line-clamp-2 text-body leading-[1.6] text-fg">
                {c.summary || config?.label}
              </p>
            </Link>
          );
        })}
      </div>

      <p className="mt-4 text-xs text-fg-3">기록마다 세부 맥락은 달라요</p>
    </div>
  );
}
