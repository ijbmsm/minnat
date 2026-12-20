"use client";

import Link from "next/link";
import { track } from "@/lib/analytics";
import { afterLabel, type AfterItem } from "@/lib/issue-after";
import type { IssueStoryLink } from "@/lib/stories";
import type { PersonNow } from "@/lib/person-now";
import { plainTitle } from "@/lib/plain-title";

/** "12월 1일" (한국 날짜) */
function koDay(iso: string): string {
  const d = new Date(Date.parse(iso) + 9 * 3_600_000);
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`;
}

/**
 * 기사 화면 '그 뒤 어떻게 됐나' — 쉽게 보기 바로 다음.
 * 검색으로 옛 기사에 들어온 사람이 한 화면만 보고 나가지 않게, 이후 기사와 사안을 본문 바로 밑에 둔다.
 * 이후 기사가 없으면 사안 링크만, 둘 다 없으면 아무것도 그리지 않는다.
 */
export function IssueAfter({ issueId, items, story }: { issueId: string; items: AfterItem[]; story: IssueStoryLink | null }) {
  if (items.length === 0 && !story) return null;

  // status_label 이 "진행 중" 처럼 상태를 되풀이하면 붙이지 않는다
  const kind = story?.status === "closed" ? "끝난 사안" : "진행 중인 사안";
  const label = story?.status_label?.trim();
  const storyHead = story ? (label && !kind.includes(label) ? `${kind} · ${label}` : kind) : "";
  // 사안에 든 기사가 하나라도 있어야 "그 뒤 어떻게 됐나" — 겹치는 말로만 이은 기사는 같은 일의 결과라고 말하지 않는다
  const title = items.length === 0
    ? "이 일의 전체 흐름"
    : items.some((it) => it.from === "story") ? "그 뒤 어떻게 됐나" : "이 기사 뒤에 나온 관련 기사";

  return (
    <section aria-labelledby="issue-after" className="pt-10">
      <div className="rounded-2xl border border-line-strong bg-card px-5 py-5">
        <h2 id="issue-after" className="m-0 text-caption font-bold tracking-[0.02em] text-accent">
          {title}
        </h2>

        {items.length > 0 && (
          <ol className="m-0 mt-3 list-none divide-y divide-line p-0">
            {items.map((it) => (
              <li key={it.id}>
                <Link
                  href={`/issues/${it.id}`}
                  onClick={() => track("issue_next_click", { issue_id: issueId, to: "after", target: it.id })}
                  className="group block py-3"
                >
                  <span className="block text-caption tabular-nums text-fg-3">
                    <time dateTime={it.published_at}>{koDay(it.published_at)}</time>
                    <span className="font-semibold text-fg-2"> · {afterLabel(it.days)}</span>
                  </span>
                  <span className="mt-1 block text-body font-semibold leading-[1.45] text-white group-hover:underline">
                    {plainTitle(it.title)}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        )}

        {story && (
          <Link
            href={`/stories/${story.slug}`}
            onClick={() => track("issue_next_click", { issue_id: issueId, to: "story", slug: story.slug })}
            className={`group block ${items.length > 0 ? "mt-1 border-t border-line pt-4" : "mt-2"}`}
          >
            <span className="block text-caption text-fg-3">{storyHead}</span>
            <span className="mt-1 block text-lead font-bold leading-snug text-white group-hover:underline">{story.title}</span>
            {items.length === 0 && story.blurb && (
              <span className="mt-1 block text-small leading-relaxed text-fg-3 line-clamp-2">{story.blurb}</span>
            )}
            <span className="mt-2 block text-meta font-semibold text-accent">처음부터 흐름 보기 →</span>
          </Link>
        )}
      </div>
    </section>
  );
}

/**
 * 옛 기사 맨 위 '지금은' — 이 기사 제목에 나온 사람이 지금 주인공인 진행 중 사안 (lib/person-now).
 * 상자 대신 글자 라벨만 쓴다. 왼쪽 색 띠 카드는 쓰지 않는다 (디자인 규칙).
 */
export function IssueNow({ issueId, now }: { issueId: string; now: PersonNow }) {
  return (
    <section aria-labelledby="issue-now" className="pt-6">
      <p id="issue-now" className="m-0 text-caption font-bold text-accent">
        {now.name} 지금은
        <span className="ml-2 font-normal text-fg-3">{koDay(now.updated_at)} 기준</span>
      </p>
      {now.line && <p className="prose-news m-0 mt-2 text-body leading-[1.65] text-fg">{now.line}</p>}
      <Link
        href={`/stories/${now.slug}`}
        onClick={() => track("issue_next_click", { issue_id: issueId, to: "person_story", target: now.slug })}
        className="mt-2 inline-block text-meta font-semibold text-accent underline-offset-2 hover:underline"
      >
        {now.title} 전체 흐름 →
      </Link>
    </section>
  );
}
