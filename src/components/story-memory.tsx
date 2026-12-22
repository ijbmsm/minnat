"use client";

/**
 * 로그인 없는 "이어 보던 사안" — 화면 조각 셋 (2026-12-20, 기획).
 *
 * - StoryVisitMark: 사안 화면 머리. 다시 온 사람에게 "지난번 보신 뒤 새 기사 N건", 이어 보기 버튼.
 * - StoryRemember:  기사 화면. 아무것도 그리지 않고, 이 기사가 든 사안을 "본 사안"으로 적기만 한다.
 * - ContinueStories: 첫 화면·사안 목록. 이 브라우저에 적힌 사안이 있을 때만 보인다.
 *
 * 기억은 이 브라우저에만 있다(lib/story-memory). 처음 온 사람에게는 아무것도 더 보이지 않는다 —
 * 첫 화면에 권유 문구를 넣지 않는다는 결정(2026-12-16)을 지킨다. 보이는 건 그 사람이 본 사안의 제목·숫자·날짜뿐.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { track } from "@/lib/analytics";
import {
  loadMemory, saveMemory, markSeen, setFollow, isFollowing, memoOf, newSince, continueOrder, fetchUpdates,
  type ContinueRow, type StoryUpdateDto,
} from "@/lib/story-memory";

function shortDay(iso: string): string {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${+m[1]}월 ${+m[2]}일` : "";
}

/** 사안 화면: 다시 왔으면 새 기사 수, 그리고 이어 보기 버튼 */
export function StoryVisitMark({ slug, title }: { slug: string; title: string }) {
  const [fresh, setFresh] = useState(0);
  const [following, setFollowing] = useState(false);
  const [ready, setReady] = useState(false);
  const [note, setNote] = useState(false);

  useEffect(() => {
    let alive = true;
    const before = loadMemory();
    setFollowing(isFollowing(before, slug));
    setReady(true);
    fetchUpdates([slug]).then((u) => {
      if (!alive) return;
      const count = u?.find((x) => x.slug === slug)?.article_count ?? null;
      const n = newSince(memoOf(before, slug), count);
      if (n > 0) {
        setFresh(n);
        track("story_return_new", { slug, count: n });
      }
      // 적는 건 화면을 다 그린 뒤 — 지금 막 읽은 기사 수가 다음 비교의 기준이 된다
      saveMemory(markSeen(loadMemory(), slug, title, count, Date.now()));
    });
    return () => { alive = false; };
  }, [slug, title]);

  function toggle() {
    const next = !following;
    saveMemory(setFollow(loadMemory(), slug, title, next, Date.now()));
    setFollowing(next);
    setNote(next);
    track("story_follow", { slug, on: next });
  }

  return (
    <div className="mt-3">
      {fresh > 0 && (
        <p className="m-0 text-meta font-semibold tabular-nums text-accent" role="status">
          지난번 보신 뒤 새 기사 {fresh}건
        </p>
      )}
      {ready && (
        <button
          type="button"
          onClick={toggle}
          aria-pressed={following}
          className={`mt-2 inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3.5 text-meta font-semibold transition-colors ${
            following ? "border-line-strong bg-card text-white" : "border-line text-fg-2 hover:text-white"
          }`}
        >
          {following ? "이어 보는 중 ✓" : "이 사안 이어 보기"}
        </button>
      )}
      {note && (
        <p className="m-0 mt-1.5 text-caption leading-relaxed text-fg-3">
          로그인 없이 이 브라우저에 적어 뒀어요. 다음에 오면 첫 화면과 사안 목록에 새 기사 수가 떠요.
        </p>
      )}
    </div>
  );
}

/** 기사 화면: 이 기사가 든 사안을 본 사안으로 적는다 (화면에는 아무것도 안 그림) */
export function StoryRemember({ slug, title }: { slug: string; title: string }) {
  useEffect(() => {
    let alive = true;
    fetchUpdates([slug]).then((u) => {
      if (!alive) return;
      const count = u?.find((x) => x.slug === slug)?.article_count ?? null;
      saveMemory(markSeen(loadMemory(), slug, title, count, Date.now()));
    });
    return () => { alive = false; };
  }, [slug, title]);
  return null;
}

/** 첫 화면·사안 목록: 이 브라우저에서 본 사안 중 새 소식이 있는 것부터 세 줄 */
export function ContinueStories({ where, className = "" }: { where: "home" | "stories"; className?: string }) {
  const [rows, setRows] = useState<(ContinueRow & { update: StoryUpdateDto })[] | null>(null);

  useEffect(() => {
    let alive = true;
    const mem = loadMemory();
    if (mem.stories.length === 0) return;
    fetchUpdates(mem.stories.map((s) => s.slug)).then((u) => {
      if (!alive || !u || u.length === 0) return;
      const byslug = new Map(u.map((x) => [x.slug, x]));
      const counts = new Map(u.map((x) => [x.slug, x.article_count]));
      const out = continueOrder(mem, counts, 3).map((r) => ({ ...r, update: byslug.get(r.memo.slug)! }));
      if (out.length === 0) return;
      setRows(out);
      track("story_continue_view", { where, rows: out.length, fresh: out.filter((r) => r.fresh > 0).length });
    });
    return () => { alive = false; };
  }, [where]);

  if (!rows) return null;

  return (
    <section aria-labelledby={`continue-${where}`} className={className}>
      <h2 id={`continue-${where}`} className="m-0 px-1 text-lg font-bold tracking-[-0.01em] text-white">이어 보던 사안</h2>
      <ul className="m-0 mt-2 grid list-none grid-cols-1 divide-y divide-line p-0">
        {rows.map(({ memo, fresh, update }) => (
          <li key={memo.slug}>
            <Link
              href={`/stories/${memo.slug}`}
              onClick={() => track("story_continue_open", { where, slug: memo.slug, fresh })}
              className="group block px-1 py-3.5"
            >
              <span className="block text-body font-semibold leading-[1.45] text-white group-hover:underline">
                {update.title || memo.title}
              </span>
              <span className="mt-1 block truncate text-caption tabular-nums text-fg-3">
                {fresh > 0
                  ? <><span className="font-semibold text-accent">새 기사 {fresh}건</span>{update.latest ? ` · ${shortDay(update.latest.date)} ${update.latest.title}` : ""}</>
                  : <>새 기사 없음{update.status_label ? ` · ${update.status_label}` : ""}{memo.followedAt != null ? " · 이어 보는 중" : ""}</>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
