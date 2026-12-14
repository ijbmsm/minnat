import Link from "next/link";
import { CampChip } from "@/components/camp-chip";
import { storyDuration } from "@/lib/story-format";
import type { StorylineSummary } from "@/types";

/** 사안 목록 카드 — 서버(첫 화면)와 클라이언트("더 보기") 양쪽에서 같은 모양으로 쓴다 */
export function StoryCard({ s }: { s: StorylineSummary }) {
  return (
    <Link
      href={`/stories/${s.slug}`}
      className="group rounded-2xl border border-line bg-card px-5 py-5 transition-colors hover:border-line-strong hover:bg-raised"
    >
      <div className="flex flex-wrap items-center gap-2.5 text-meta">
        <span className="inline-flex items-center gap-1.5 text-fg-2">
          <span
            aria-hidden
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: s.status === "ongoing" ? "var(--accent)" : "var(--fg-3)" }}
          />
          {s.status === "ongoing" ? "진행중" : "종결"}
        </span>
        <span className="text-fg-4">·</span>
        <span className="tabular-nums text-fg-3">{storyDuration(s).label}</span>
        <span className="text-fg-4">·</span>
        <span className="text-fg-3">{s.status_label}</span>
        <span className="ml-auto"><CampChip camp={s.camp} /></span>
      </div>

      <h2 className="m-0 mt-3 text-title font-bold tracking-[-0.02em] text-white transition-colors group-hover:text-white">
        {s.title}
      </h2>
      <p className="m-0 mt-2.5 text-body leading-[1.75] text-fg-2 [text-wrap:pretty]">
        {s.blurb}
      </p>
      <p className="m-0 mt-3.5 text-meta text-fg-3">
        {s.chapter_count}개 국면 · 근거 기사 {s.article_count}건
      </p>
    </Link>
  );
}
