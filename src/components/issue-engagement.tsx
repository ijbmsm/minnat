"use client";

/**
 * 기사 상세의 참여 요소 — 이슈 라인 팔로우 · 댓글.
 *
 * 둘 다 021 마이그레이션에 의존한다. 아직 적용되지 않은 환경에서는 API 가
 * `available: false` 를 주고, 여기서는 섹션을 통째로 숨긴다 (에러 화면을 띄우지 않는다).
 */

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { track } from "@/lib/analytics";
import { loginHref, currentPath } from "@/lib/login";
import {
  COMMENT_MAX, REACTION_CHOICES, REACTION_LABEL, REACTION_CAMP_MIN,
  type CommentsResponse, type IssueCommentDto, type CommentSort,
  type ReactionChoice, type ReactionsResponse,
} from "@/lib/engagement";

// 상세 페이지와 같은 토큰
const CAMP_BADGE: Record<IssueCommentDto["camp"], { label: string; color: string; bg: string }> = {
  blue: { label: "진보", color: "#7aa7ff", bg: "rgba(59,130,246,.14)" },
  red:  { label: "보수", color: "#ff8a8a", bg: "rgba(239,68,68,.14)" },
  free: { label: "중도", color: "#a8a8a8", bg: "#1a1a1a" },
};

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

// ── 이슈 라인 팔로우 ──────────────────────────────────────────────────────

export function FollowButton({ issueId }: { issueId: string }) {
  const router = useRouter();
  const [state, setState] = useState<{ available: boolean; loggedIn: boolean; following: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch(`/api/issues/${issueId}/follow`)
      .then(r => r.json())
      .then(j => { if (alive) setState(j); })
      .catch(() => { if (alive) setState({ available: false, loggedIn: false, following: false }); });
    return () => { alive = false; };
  }, [issueId]);

  if (!state?.available) return null;

  const onClick = async () => {
    if (!state.loggedIn) { track("issue_login_prompt", { from: "follow" }); router.push(loginHref(currentPath())); return; }
    if (busy) return;
    const next = !state.following;
    setState({ ...state, following: next });   // 낙관적
    setBusy(true);
    try {
      const res = await fetch(`/api/issues/${issueId}/follow`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ following: next }),
      });
      if (!res.ok) setState(s => (s ? { ...s, following: !next } : s));   // 롤백
    } catch {
      setState(s => (s ? { ...s, following: !next } : s));
    } finally { setBusy(false); }
  };

  const on = state.following;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={
        "rounded-full px-3.5 py-2 text-[13px] font-semibold transition-colors " +
        (on
          ? "border border-[#e8e8e8] bg-[#e8e8e8] text-[#0a0a0a]"
          : "border border-[#242424] bg-transparent text-[#a8a8a8] hover:border-[#3a3a3a]")
      }
    >
      {on ? "팔로우 중 ✓" : "이슈 라인 팔로우"}
    </button>
  );
}

// ── 댓글 ──────────────────────────────────────────────────────────────────

export function CommentsSection({ issueId }: { issueId: string }) {
  const router = useRouter();
  const [data, setData] = useState<CommentsResponse | null>(null);
  const [sort, setSort] = useState<CommentSort>("top");
  const [draft, setDraft] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [focusTracked, setFocusTracked] = useState(false);

  const load = useCallback((s: CommentSort) => {
    fetch(`/api/issues/${issueId}/comments?sort=${s}`)
      .then(r => r.json())
      .then((j: CommentsResponse) => setData(j))
      .catch(() => setData({ available: false, total: 0, items: [], loggedIn: false }));
  }, [issueId]);

  useEffect(() => { load(sort); }, [load, sort]);

  const draftKey = `minnat:comment-draft:${issueId}`;
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(draftKey);
      if (saved) setDraft(saved);
    } catch {}
  }, [draftKey]);

  if (!data?.available) return null;

  const submit = async () => {
    const body = draft.trim();
    if (submitting) return;
    if (!data.loggedIn) {
      // 로그인하고 돌아오면 쓰던 글이 그대로 있게 한다
      try { sessionStorage.setItem(draftKey, draft); } catch {}
      track("issue_login_prompt", { from: "comment" });
      router.push(loginHref(currentPath() + "#comments"));
      return;
    }
    if (body.length < 2) return;

    setSubmitting(true); setError(null);
    try {
      const res = await fetch(`/api/issues/${issueId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const j = await res.json() as { item?: IssueCommentDto; error?: string };
      if (!res.ok || !j.item) { setError(j.error ?? "등록하지 못했습니다"); return; }
      setDraft("");
      try { sessionStorage.removeItem(draftKey); } catch {}
      track("issue_comment_submit", { issue_id: issueId });
      setSort("new");
      setData(d => (d ? { ...d, total: d.total + 1, items: [j.item!, ...d.items] } : d));
    } catch {
      setError("네트워크 오류. 입력한 내용은 그대로 있습니다");
    } finally { setSubmitting(false); }
  };

  const toggleLike = async (c: IssueCommentDto) => {
    if (!data.loggedIn) { router.push(loginHref(currentPath() + "#comments")); return; }
    const next = !c.likedByMe;
    setData(d => d ? {
      ...d,
      items: d.items.map(i => i.id === c.id
        ? { ...i, likedByMe: next, likeCount: Math.max(0, i.likeCount + (next ? 1 : -1)) }
        : i),
    } : d);
    try {
      const res = await fetch(`/api/issues/comments/${c.id}/like`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ liked: next }),
      });
      if (!res.ok) throw new Error();
    } catch {
      setData(d => d ? {
        ...d,
        items: d.items.map(i => i.id === c.id
          ? { ...i, likedByMe: !next, likeCount: Math.max(0, i.likeCount + (next ? -1 : 1)) }
          : i),
      } : d);
    }
  };

  // 로그인 전에도 버튼은 살려 둔다 — 누르면 쓰던 글을 저장하고 로그인으로 간다
  const canSubmit = !data.loggedIn || (draft.trim().length >= 2 && !submitting);

  return (
    <section id="comments" className="mt-14 scroll-mt-20 border-t border-[#1e1e1e] pt-16">
      <div className="mb-6 flex items-baseline gap-3">
        <h2 className="m-0 text-[22px] font-bold tracking-[-0.01em] text-white">댓글</h2>
        <span className="text-[15px] font-semibold tabular-nums text-[#6f6f6f]">{data.total}</span>
        <div className="ml-auto flex gap-1.5" role="tablist" aria-label="댓글 정렬">
          {(["top", "new"] as const).map(s => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={sort === s}
              onClick={() => setSort(s)}
              className={
                "rounded-lg px-2.5 py-1.5 text-[13px] font-semibold transition-colors hover:text-[#e8e8e8] " +
                (sort === s ? "text-[#e8e8e8]" : "text-[#6f6f6f]")
              }
            >
              {s === "top" ? "공감순" : "최신순"}
            </button>
          ))}
        </div>
      </div>

      {/* 작성 박스 */}
      <div className="rounded-[14px] border border-[#1c1c1f] bg-[#0e0e10] px-5 py-[18px]">
        <textarea
          rows={3}
          value={draft}
          onChange={e => setDraft(e.target.value.slice(0, COMMENT_MAX))}
          onFocus={() => { if (!focusTracked) { setFocusTracked(true); track("issue_comment_focus", { issue_id: issueId }); } }}
          placeholder="이 사건, 어떻게 보세요? 한 줄이어도 좋습니다. 근거 없는 비방은 삭제됩니다."
          className="block w-full resize-y border-0 bg-transparent p-0 text-[15px] leading-[1.65] text-[#e8e8e8] outline-none placeholder:text-[#4f4f4f]"
        />
        <div className="mt-4 flex items-center gap-3 border-t border-[#1a1a1a] pt-3.5">
          <span className="text-xs text-[#5f5f5f]">
            {data.loggedIn ? "이름은 일부만 공개됩니다" : "로그인 후 작성할 수 있습니다"}
          </span>
          <span className="ml-auto text-xs tabular-nums text-[#5f5f5f]">{draft.length} / {COMMENT_MAX}</span>
          <button
            type="button"
            onClick={submit}
            disabled={!canSubmit}
            className={
              "rounded-full border-0 px-[18px] py-2 text-sm font-bold transition-colors " +
              (canSubmit ? "cursor-pointer bg-[#e8e8e8] text-[#0a0a0a]" : "cursor-default bg-[#1c1c1f] text-[#6f6f6f]")
            }
          >
            {submitting ? "등록 중…" : data.loggedIn ? "등록" : "로그인하고 등록"}
          </button>
        </div>
        {error && <p className="mt-2.5 text-xs text-[#ff8a8a]">{error}</p>}
      </div>

      {/* 목록 */}
      <div className="mt-3">
        {data.items.length === 0 ? (
          <p className="py-10 text-center text-[13px] text-[#5f5f5f]">첫 댓글을 남겨보세요.</p>
        ) : (
          data.items.map(c => {
            const badge = CAMP_BADGE[c.camp];
            return (
              <article key={c.id} className="border-b border-[#18181b] py-6">
                <div className="mb-2.5 flex items-center gap-2.5">
                  <span
                    aria-hidden
                    className="flex h-[30px] w-[30px] flex-none items-center justify-center rounded-full text-xs font-bold"
                    style={{ backgroundColor: badge.bg, color: badge.color }}
                  >
                    {c.initial}
                  </span>
                  <span className="text-sm font-bold text-[#dcdcdc]">{c.maskedName}</span>
                  <span
                    className="rounded-full px-2.5 py-[3px] text-[11px] font-semibold"
                    style={{ backgroundColor: badge.bg, color: badge.color }}
                  >
                    {badge.label}
                  </span>
                  <span className="ml-auto text-xs text-[#5f5f5f]">{relTime(c.createdAt)}</span>
                </div>
                <p className="m-0 max-w-[70ch] whitespace-pre-wrap text-[15px] leading-[1.75] text-[#c4c4c4]">
                  {c.body}
                </p>
                <div className="mt-3 flex gap-[18px]">
                  <button
                    type="button"
                    onClick={() => toggleLike(c)}
                    className={
                      "border-0 bg-transparent p-0 text-[13px] font-semibold transition-colors hover:text-[#e8e8e8] " +
                      (c.likedByMe ? "text-[#e8e8e8]" : "text-[#6f6f6f]")
                    }
                  >
                    공감 <span className="tabular-nums">{c.likeCount}</span>
                  </button>
                </div>
              </article>
            );
          })
        )}
      </div>

      <p className="mt-6 text-xs leading-[1.7] text-[#5f5f5f]">
        댓글의 진영 표시는 본인이 설정에서 고른 값입니다. 서비스가 추정하지 않습니다.
      </p>
    </section>
  );
}


// ── 반응 한 표 ──────────────────────────────────────────────────────────────
//
// 읽고 바로 나가는 사람에게 댓글보다 가벼운 첫 걸음을 준다. 누르면 결과가 열리고
// "본인이 고른 성향"별로 갈리는 지점을 보여 준 뒤 댓글로 잇는다.

const CAMP_ROW: { key: "blue" | "red" | "free"; label: string; color: string }[] = [
  { key: "blue", label: "진보라고 밝힌 분", color: "#7aa7ff" },
  { key: "red",  label: "보수라고 밝힌 분", color: "#ff8a8a" },
  { key: "free", label: "중도·무관",        color: "#a8a8a8" },
];

function pct(n: number, total: number): number {
  return total > 0 ? Math.round((n / total) * 100) : 0;
}

export function ReactionPoll({ issueId }: { issueId: string }) {
  const [data, setData] = useState<ReactionsResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch(`/api/issues/${issueId}/reactions`)
      .then(r => r.json())
      .then((j: ReactionsResponse) => { if (alive) setData(j); })
      .catch(() => { if (alive) setData(null); });
    return () => { alive = false; };
  }, [issueId]);

  if (!data?.available) return null;

  const vote = async (choice: ReactionChoice) => {
    if (busy) return;
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/issues/${issueId}/reactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ choice }),
      });
      const j = await res.json() as ReactionsResponse & { error?: string };
      if (!res.ok || !j.available) { setError(j.error ?? "저장하지 못했습니다"); return; }
      setData(j);
      track("issue_reaction", { issue_id: issueId, choice, changed: data.mine !== null });
    } catch {
      setError("네트워크 오류. 다시 눌러 주세요");
    } finally { setBusy(false); }
  };

  const voted = data.mine !== null;
  const campRows = CAMP_ROW.filter(c => data.byCamp[c.key]);

  return (
    <section className="pt-12" aria-labelledby="reaction-title">
      <div className="rounded-[14px] border border-[#1c1c1f] bg-[#0e0e10] px-5 py-5">
        <div className="flex items-baseline gap-3">
          <h2 id="reaction-title" className="m-0 text-[17px] font-bold text-white">이 사건, 어떻게 보세요?</h2>
          {voted && <span className="text-xs tabular-nums text-[#6f6f6f]">{data.total.toLocaleString()}명 참여</span>}
        </div>
        {!voted && <p className="mt-1 text-xs text-[#6f6f6f]">한 번 누르면 다른 사람들의 생각이 열립니다. 로그인하지 않아도 됩니다.</p>}

        <div className="mt-4 grid grid-cols-2 gap-2">
          {REACTION_CHOICES.map(c => {
            const mine = data.mine === c;
            const share = pct(data.counts[c], data.total);
            return (
              <button
                key={c}
                type="button"
                onClick={() => vote(c)}
                disabled={busy}
                aria-pressed={mine}
                className={
                  "relative overflow-hidden rounded-xl border px-3.5 py-3 text-left text-[14px] font-semibold transition-colors " +
                  (mine ? "border-[#e8e8e8] text-white" : "border-[#242424] text-[#c4c4c4] hover:border-[#3a3a3a]")
                }
              >
                {voted && (
                  <span aria-hidden className="absolute inset-y-0 left-0 bg-white/[0.06]" style={{ width: `${share}%` }} />
                )}
                <span className="relative flex items-baseline justify-between gap-2">
                  <span>{REACTION_LABEL[c]}</span>
                  {voted && <span className="text-xs tabular-nums text-[#8a8a8a]">{share}%</span>}
                </span>
              </button>
            );
          })}
        </div>
        {error && <p className="mt-2.5 text-xs text-[#ff8a8a]">{error}</p>}

        {voted && campRows.length > 0 && (
          <div className="mt-5 border-t border-[#1a1a1a] pt-4">
            <p className="mb-2.5 text-xs text-[#6f6f6f]">본인이 고른 성향별로 보면 (로그인 사용자, {REACTION_CAMP_MIN}명 이상 모인 쪽만)</p>
            <div className="space-y-2">
              {campRows.map(c => {
                const b = data.byCamp[c.key]!;
                const top = REACTION_CHOICES.reduce((a, k) => (b.counts[k] > b.counts[a] ? k : a), REACTION_CHOICES[0]);
                return (
                  <p key={c.key} className="m-0 flex items-baseline gap-2 text-[13px]">
                    <span className="font-semibold" style={{ color: c.color }}>{c.label}</span>
                    <span className="text-[#c4c4c4]">&lsquo;{REACTION_LABEL[top]}&rsquo; {pct(b.counts[top], b.total)}%</span>
                    <span className="ml-auto text-xs tabular-nums text-[#5f5f5f]">{b.total}명</span>
                  </p>
                );
              })}
            </div>
          </div>
        )}

        {voted && (
          <a
            href="#comments"
            onClick={() => track("issue_comment_focus", { issue_id: issueId, from: "reaction" })}
            className="mt-5 inline-block rounded-full bg-[#e8e8e8] px-4 py-2 text-[13px] font-bold text-[#0a0a0a]"
          >
            왜 그렇게 보셨어요? 한 줄 남기기
          </a>
        )}
      </div>
    </section>
  );
}

// ── 읽기 측정 ───────────────────────────────────────────────────────────────
//
// "들어왔다가 바로 나간다" 를 숫자로 보려면 어디까지 읽는지가 필요하다.
// 25/50/75/100% 지점을 한 번씩만 보낸다.

export function IssueReadTracker({ issueId, category }: { issueId: string; category: string }) {
  useEffect(() => {
    track("issue_view", { issue_id: issueId, category });
    const sent = new Set<number>();
    const marks = [25, 50, 75, 100];
    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const depth = max <= 0 ? 100 : Math.round((window.scrollY / max) * 100);
      for (const m of marks) {
        if (depth >= m && !sent.has(m)) {
          sent.add(m);
          track("issue_read_depth", { issue_id: issueId, percent: m });
        }
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [issueId, category]);
  return null;
}
