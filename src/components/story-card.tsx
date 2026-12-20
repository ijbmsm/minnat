import Link from "next/link";
import { CampChip } from "@/components/camp-chip";
import { storyDuration } from "@/lib/story-format";
import type { StorylineSummary } from "@/types";

/**
 * 사안 목록 카드 — 서버(첫 화면)와 클라이언트("더 보기") 양쪽에서 같은 모양으로 쓴다.
 * compact: 정치 첫 화면용. 모바일 한 화면에 세 개가 들어가도록 요지를 두 줄로 자른다.
 */
export function StoryCard({ s, compact = false }: { s: StorylineSummary; compact?: boolean }) {
  return (
    <Link
      href={`/stories/${s.slug}`}
      className={`group rounded-2xl border border-line bg-card transition-colors hover:border-line-strong hover:bg-raised ${
        compact ? "flex flex-col px-4 py-4" : "px-5 py-5"
      }`}
    >
      <div className="flex flex-wrap items-center gap-2.5 text-meta">
        <span className="inline-flex items-center gap-1.5 text-fg-2">
          <span
            aria-hidden
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: s.status === "ongoing" ? "var(--accent)" : "var(--fg-3)" }}
          />
          {s.status === "ongoing" ? "진행 중" : "종결"}
        </span>
        <span className="text-fg-4">·</span>
        <span className="tabular-nums text-fg-3">{storyDuration(s).label}</span>
        {/* status_label 이 "진행 중"/"종결"처럼 앞의 상태와 같은 말이면 두 번 쓰지 않는다 */}
        {s.status_label &&
          s.status_label.replace(/\s/g, "") !== (s.status === "ongoing" ? "진행중" : "종결") && (
            <>
              <span className="text-fg-4">·</span>
              <span className="text-fg-3">{s.status_label}</span>
            </>
          )}
        <span className="ml-auto"><CampChip camp={s.camp} /></span>
      </div>

      <h2
        className={`m-0 font-bold text-white transition-colors group-hover:text-white ${
          compact ? "mt-2 text-[17px] leading-[1.45] tracking-[-0.015em]" : "mt-3 text-title tracking-[-0.02em]"
        }`}
      >
        {s.title}
      </h2>
      <p className={`m-0 text-fg-2 ${compact ? "mt-1.5 line-clamp-2 text-small leading-[1.65]" : "mt-2.5 text-body leading-[1.75]"}`}>
        {s.blurb}
      </p>
      <p className={`m-0 text-meta text-fg-3 ${compact ? "mt-auto pt-2.5" : "mt-3.5"}`}>
        {s.chapter_count > 1 ? `${s.chapter_count}개 국면 · ` : ""}근거 기사 {s.article_count}건
      </p>
    </Link>
  );
}
