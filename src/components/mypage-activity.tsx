"use client";

/**
 * 마이페이지의 정치 쪽 활동 — 내가 쓴 댓글, 팔로우한 사건.
 *
 * 둘 다 021 마이그레이션에 기대고, 미적용이면 API 가 available:false 를 준다.
 * 그때는 "아직 준비 중" 한 줄만 보여 주고 에러 화면은 띄우지 않는다.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import type { MyCommentDto, MyCommentsResponse } from "@/app/api/user/comments/route";
import type { MyFollowDto, MyFollowsResponse } from "@/app/api/user/follows/route";

function relTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "방금";
  if (m < 60) return `${m}분 전`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}시간 전`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}일 전`;
  return new Date(iso).toLocaleDateString("ko-KR", { month: "long", day: "numeric" });
}

function shortDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("ko-KR", { month: "long", day: "numeric" });
}

const EMPTY = "py-8 text-center text-sm text-white/35";

// ── 내 댓글 ──────────────────────────────────────────────────────────────

export function MyComments() {
  const [data, setData] = useState<MyCommentsResponse | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/user/comments?limit=50")
      .then(r => (r.ok ? r.json() : { available: false, items: [] }))
      .then(setData)
      .catch(() => setData({ available: false, items: [] }));
  }, []);

  if (!data) return <p className={EMPTY}>불러오는 중…</p>;
  if (!data.available) return <p className={EMPTY}>댓글 기능을 준비하고 있어요.</p>;
  if (data.items.length === 0) {
    return (
      <div className={EMPTY}>
        <p>아직 쓴 댓글이 없어요.</p>
        <Link href="/issues" className="mt-3 inline-block text-white/60 underline underline-offset-4 hover:text-white">
          오늘의 사건 보러 가기
        </Link>
      </div>
    );
  }

  const remove = async (c: MyCommentDto) => {
    if (!window.confirm("이 댓글을 삭제할까요?")) return;
    setBusy(c.id);
    try {
      const r = await fetch(`/api/issues/comments/${c.id}`, { method: "DELETE" });
      if (r.ok) setData(d => (d ? { ...d, items: d.items.filter(i => i.id !== c.id) } : d));
      else window.alert("삭제하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
    } finally { setBusy(null); }
  };

  return (
    <ul className="divide-y divide-white/[0.06]">
      {data.items.map(c => (
        <li key={c.id} className="py-4" style={{ opacity: busy === c.id ? 0.4 : 1 }}>
          <Link
            href={`/issues/${c.issueId}#comments`}
            className="block text-xs text-white/45 hover:text-white/80 line-clamp-1"
          >
            {c.issueTitle}
          </Link>
          <p className="mt-1.5 whitespace-pre-wrap text-[15px] leading-relaxed text-white/85 line-clamp-4">{c.body}</p>
          <div className="mt-2 flex items-center gap-3 text-xs text-white/35">
            <span>{relTime(c.createdAt)}</span>
            <span>공감 {c.likeCount}</span>
            <button
              type="button"
              onClick={() => remove(c)}
              disabled={busy === c.id}
              className="ml-auto text-white/35 hover:text-[#ff8a8a]"
            >
              삭제
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}

// ── 팔로우한 사건 ────────────────────────────────────────────────────────

export function MyFollows() {
  const [data, setData] = useState<MyFollowsResponse | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/user/follows")
      .then(r => (r.ok ? r.json() : { available: false, items: [] }))
      .then(setData)
      .catch(() => setData({ available: false, items: [] }));
  }, []);

  if (!data) return <p className={EMPTY}>불러오는 중…</p>;
  if (!data.available) return <p className={EMPTY}>팔로우 기능을 준비하고 있어요.</p>;
  if (data.items.length === 0) {
    return (
      <div className={EMPTY}>
        <p>팔로우한 사건이 없어요.</p>
        <p className="mt-1 text-xs text-white/25">기사 화면의 &lsquo;이슈 라인 팔로우&rsquo;를 누르면 여기에 모입니다.</p>
      </div>
    );
  }

  const unfollow = async (f: MyFollowDto) => {
    if (!f.issueId) return;
    setBusy(f.eventId);
    try {
      const r = await fetch(`/api/issues/${f.issueId}/follow`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ following: false }),
      });
      if (r.ok) setData(d => (d ? { ...d, items: d.items.filter(i => i.eventId !== f.eventId) } : d));
    } finally { setBusy(null); }
  };

  return (
    <ul className="divide-y divide-white/[0.06]">
      {data.items.map(f => {
        const next = shortDate(f.nextDate);
        return (
          <li key={f.eventId} className="flex items-start gap-3 py-4" style={{ opacity: busy === f.eventId ? 0.4 : 1 }}>
            <div className="min-w-0 flex-1">
              {f.issueId ? (
                <Link href={`/issues/${f.issueId}`} className="text-[15px] leading-snug text-white/85 hover:text-white line-clamp-2">
                  {f.summary || "제목 없는 사건"}
                </Link>
              ) : (
                <p className="text-[15px] leading-snug text-white/85 line-clamp-2">{f.summary || "제목 없는 사건"}</p>
              )}
              <p className="mt-1 text-xs text-white/35">
                {f.lastAt ? `마지막 보도 ${relTime(f.lastAt)}` : null}
                {next && f.nextTitle ? ` · 다음: ${next} ${f.nextTitle}` : null}
              </p>
            </div>
            {f.issueId && (
              <button
                type="button"
                onClick={() => unfollow(f)}
                disabled={busy === f.eventId}
                className="flex-none rounded-full border border-white/10 px-3 py-1 text-xs text-white/45 hover:text-white"
              >
                팔로우 해제
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
