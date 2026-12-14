"use client";

/**
 * 쟁점 토론 — 사안 하나에 질문 하나.
 *
 * 양쪽을 같은 무게로 보여 준다: 같은 모양의 카드, 같은 수의 논거, 논거마다 근거 기사.
 * 결과는 내가 고른 뒤에만 보인다 (먼저 보면 쏠림을 따라가기 쉽다). 진영별 분포는 보여 주지 않는다.
 * 표본을 뽑은 조사가 아니라는 안내를 늘 붙이고, 선거 공표 금지 기간에는 결과를 숨긴다.
 * 사안에 결론이 나면(037) 질문 아래에 결론을 적고 투표를 닫는다. 그때는 결과를 모두에게 보여 준다. 댓글은 계속 받는다.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { track } from "@/lib/analytics";
import { loginHref, currentPath } from "@/lib/login";
import { COMMENT_MAX } from "@/lib/engagement";
import {
  DEBATE_NOTE, splitPercent,
  type Debate, type DebateCommentDto, type DebateCommentsResponse, type DebateSide, type DebateVotesResponse,
} from "@/lib/debate-rules";
import type { StoryArticle } from "@/types";

interface Props {
  debate: Debate;
  /** 근거 기사 찾기 — 사안에 묶인 기사 중 issue_id(또는 기사 id)가 같은 것 */
  findArticle: (issueId: string) => StoryArticle | undefined;
  /** 사안 화면의 기사 모달로 연다. 열 수 없으면 false */
  openArticle: (article: StoryArticle) => boolean;
}

const SIDES: DebateSide[] = ["a", "b"];
const SIDE_TONE: Record<DebateSide, string> = { a: "#d9d9d9", b: "#8a8a90" };

type Filter = "all" | DebateSide;

export function StoryDebate({ debate, findArticle, openArticle }: Props) {
  const router = useRouter();
  const side = (s: DebateSide) => (s === "a" ? debate.side_a : debate.side_b);

  const [votes, setVotes] = useState<DebateVotesResponse | null>(null);
  const [voting, setVoting] = useState(false);
  const [voteError, setVoteError] = useState<string | null>(null);

  const [comments, setComments] = useState<DebateCommentsResponse | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [draft, setDraft] = useState("");
  const [draftSide, setDraftSide] = useState<DebateSide | "none" | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch(`/api/debates/${debate.id}/votes`).then((r) => r.json()).then((d: DebateVotesResponse) => { if (alive) setVotes(d); }).catch(() => {});
    fetch(`/api/debates/${debate.id}/comments`).then((r) => r.json()).then((d: DebateCommentsResponse) => { if (alive) setComments(d); }).catch(() => {});
    return () => { alive = false; };
  }, [debate.id]);

  const mine = votes?.mine ?? null;
  const commentSide = draftSide ?? mine ?? "none";

  const vote = useCallback(async (s: DebateSide) => {
    if (voting) return;
    setVoting(true);
    setVoteError(null);
    try {
      const res = await fetch(`/api/debates/${debate.id}/votes`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ side: s }),
      });
      const d = await res.json();
      if (!res.ok) { setVoteError((d as { error?: string }).error ?? "저장하지 못했습니다"); return; }
      setVotes(d as DebateVotesResponse);
      track("debate_vote", { debate_id: debate.id, side: s });
    } catch {
      setVoteError("저장하지 못했습니다");
    } finally {
      setVoting(false);
    }
  }, [debate.id, voting]);

  const submit = useCallback(async () => {
    if (!comments?.loggedIn) {
      router.push(loginHref(currentPath() + "#debate"));
      return;
    }
    const body = draft.trim();
    if (body.length < 2 || submitting) return;
    setSubmitting(true);
    setCommentError(null);
    try {
      const res = await fetch(`/api/debates/${debate.id}/comments`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body, side: commentSide }),
      });
      const d = await res.json();
      if (!res.ok) { setCommentError((d as { error?: string }).error ?? "등록하지 못했습니다"); return; }
      const item = (d as { item: DebateCommentDto }).item;
      setComments((c) => (c ? { ...c, items: [item, ...c.items] } : c));
      setDraft("");
      track("debate_comment_submit", { debate_id: debate.id, side: commentSide });
    } catch {
      setCommentError("등록하지 못했습니다");
    } finally {
      setSubmitting(false);
    }
  }, [comments?.loggedIn, debate.id, draft, commentSide, submitting, router]);

  const shown = useMemo(
    () => (comments?.items ?? []).filter((c) => filter === "all" || c.side === filter),
    [comments, filter],
  );
  const countBy = useMemo(() => {
    const n = { a: 0, b: 0 };
    for (const c of comments?.items ?? []) if (c.side === "a" || c.side === "b") n[c.side] += 1;
    return n;
  }, [comments]);

  const closed = Boolean(debate.conclusion);
  const conclusionSources = (debate.conclusion?.issue_ids ?? [])
    .map((id) => findArticle(id))
    .filter((a): a is StoryArticle => Boolean(a))
    .slice(0, 3);
  const [pa, pb] = votes ? splitPercent(votes.a, votes.b) : [0, 0];
  const showResult = Boolean(votes?.available && (mine || closed) && !votes.hidden && votes.total > 0);

  return (
    <section id="debate" className="mt-12 scroll-mt-20">
      <h2 className="m-0 text-[17px] font-bold tracking-[-0.015em] text-white">쟁점 토론</h2>
      <p className="m-0 mt-1 text-[13px] text-[#6f6f6f]">
        양쪽의 가장 강한 논거를 같은 수만큼 놓았습니다. 근거 기사를 눌러 원문을 확인하세요.
      </p>

      <div className="mt-4 rounded-2xl border border-[#242428] bg-[#0e0e10] px-5 py-5">
        <p className="m-0 text-[19px] font-bold leading-[1.45] tracking-[-0.02em] text-white [text-wrap:pretty]">
          {debate.question}
        </p>
        {debate.background && (
          <p className="m-0 mt-2.5 text-[14.5px] leading-[1.75] text-[#9a9a9a]">{debate.background}</p>
        )}
        {debate.conclusion && (
          <div className="mt-4 rounded-xl border border-[#2e3a2e] bg-[#101510] px-4 py-3.5">
            <p className="m-0 text-[14.5px] leading-[1.7] text-[#dfe8df]">
              <span className="mr-1.5 font-bold text-[#a8d5a8]">결론:</span>
              {debate.conclusion.text}
            </p>
            {conclusionSources.length > 0 && (
              <p className="m-0 mt-1.5 flex flex-wrap gap-x-2.5 gap-y-1 text-[12px]">
                {conclusionSources.map((a) => (
                  <SourceLink key={a.id} article={a} openArticle={openArticle} />
                ))}
              </p>
            )}
            <p className="m-0 mt-2 text-[12px] text-[#7a8a7a]">결론이 나서 투표를 마쳤습니다. 아래 논거는 결론 전 양쪽 주장입니다.</p>
          </div>
        )}
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {SIDES.map((s) => {
          const d = side(s);
          return (
            <div key={s} className="rounded-2xl border border-[#1c1c1f] bg-[#0e0e10] px-5 py-5">
              <div className="flex items-center gap-2">
                <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: SIDE_TONE[s] }} />
                <span className="text-[15px] font-bold text-white">{d.label}</span>
              </div>
              {d.position && <p className="m-0 mt-2 text-[14.5px] leading-[1.7] text-[#c9c9c9]">{d.position}</p>}
              <ol className="m-0 mt-3 flex list-none flex-col gap-3 p-0">
                {d.arguments.map((arg, i) => {
                  const sources = arg.issue_ids
                    .map((id) => findArticle(id))
                    .filter((a): a is StoryArticle => Boolean(a))
                    .slice(0, 3);
                  return (
                    <li key={i} className="border-l-[3px] pl-3.5" style={{ borderColor: SIDE_TONE[s] }}>
                      <p className="m-0 text-[14.5px] leading-[1.75] text-[#b9b9b9]">{arg.text}</p>
                      {sources.length > 0 && (
                        <p className="m-0 mt-1.5 flex flex-wrap gap-x-2.5 gap-y-1 text-[12px]">
                          {sources.map((a) => (
                            <SourceLink key={a.id} article={a} openArticle={openArticle} />
                          ))}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          );
        })}
      </div>

      {/* 투표 */}
      {votes?.available !== false && (
        <div className="mt-3 rounded-2xl border border-[#1c1c1f] bg-[#0e0e10] px-5 py-5">
          <p className="m-0 text-[14px] font-semibold text-[#dcdcdc]">
            {closed ? "결론 전까지 독자들의 선택" : mine ? "고른 쪽을 바꾸려면 다른 쪽을 누르세요" : "어느 쪽 논거가 더 설득력 있나요?"}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {SIDES.map((s) => (
              <button
                key={s}
                type="button"
                disabled={voting || closed}
                onClick={() => vote(s)}
                aria-pressed={mine === s}
                className={
                  "rounded-xl border px-3 py-3 text-[14px] font-bold transition-colors " +
                  (mine === s
                    ? "border-[#e8e8e8] bg-[#e8e8e8] text-[#0a0a0a]"
                    : "border-[#2a2a2e] bg-transparent text-[#dcdcdc] enabled:hover:border-[#4a4a4f] disabled:text-[#6f6f6f]")
                }
              >
                {side(s).label}
              </button>
            ))}
          </div>
          {voteError && <p className="m-0 mt-2 text-xs text-[#ff8a8a]">{voteError}</p>}

          {showResult && votes && (
            <div className="mt-4 flex flex-col gap-2">
              {SIDES.map((s) => {
                const pct = s === "a" ? pa : pb;
                return (
                  <div key={s}>
                    <div className="flex items-baseline justify-between text-[13px]">
                      <span className="text-[#c9c9c9]">{side(s).label}</span>
                      <span className="tabular-nums text-[#9a9a9a]">{pct}%</span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#1c1c1f]">
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: SIDE_TONE[s] }} />
                    </div>
                  </div>
                );
              })}
              <p className="m-0 text-[12px] tabular-nums text-[#6f6f6f]">참여 {votes.total.toLocaleString("ko-KR")}명</p>
            </div>
          )}
          {closed && votes?.available && !votes.hidden && votes.total === 0 && (
            <p className="m-0 mt-3 text-[12.5px] text-[#6f6f6f]">결론 전까지 참여한 독자가 없었습니다.</p>
          )}
          {votes?.hidden && (mine || closed) && (
            <p className="m-0 mt-3 text-[12.5px] text-[#8a8a8a]">
              선거일 전 6일부터 투표가 끝날 때까지는 결과를 공개하지 않습니다.
            </p>
          )}
          {!mine && !closed && <p className="m-0 mt-3 text-[12.5px] text-[#6f6f6f]">고르면 지금까지의 결과가 보입니다.</p>}
          <p className="m-0 mt-3 text-[11.5px] leading-[1.6] text-[#5a5a5a]">{DEBATE_NOTE}</p>
        </div>
      )}

      {/* 편별 댓글 */}
      {comments?.available && (
        <div className="mt-6">
          <div className="flex items-baseline gap-3">
            <h3 className="m-0 text-[15px] font-bold text-white">토론 댓글</h3>
            <div className="ml-auto flex gap-1" role="tablist" aria-label="댓글 보기">
              {(["all", "a", "b"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  role="tab"
                  aria-selected={filter === f}
                  onClick={() => setFilter(f)}
                  className={
                    "rounded-lg px-2 py-1 text-[12.5px] font-semibold transition-colors hover:text-[#e8e8e8] " +
                    (filter === f ? "text-[#e8e8e8]" : "text-[#6f6f6f]")
                  }
                >
                  {f === "all" ? `전체 ${comments.items.length}` : `${side(f).label} ${countBy[f]}`}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 rounded-[14px] border border-[#1c1c1f] bg-[#0e0e10] px-4 py-4">
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="어느 쪽 의견인가요">
              {(["a", "b", "none"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={commentSide === s}
                  onClick={() => setDraftSide(s)}
                  className={
                    "rounded-full border px-3 py-1 text-[12.5px] font-semibold " +
                    (commentSide === s ? "border-[#e8e8e8] text-[#e8e8e8]" : "border-[#2a2a2e] text-[#7a7a7a]")
                  }
                >
                  {s === "none" ? "어느 쪽도 아님" : `${side(s).label} 쪽`}
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={draft}
              onChange={(e) => setDraft(e.target.value.slice(0, COMMENT_MAX))}
              placeholder="논거에 대한 생각을 남겨 주세요. 상대를 향한 비방은 삭제됩니다."
              className="mt-3 block w-full resize-y border-0 bg-transparent p-0 text-[15px] leading-[1.65] text-[#e8e8e8] outline-none placeholder:text-[#4f4f4f]"
            />
            <div className="mt-3 flex items-center gap-3 border-t border-[#1a1a1a] pt-3">
              <span className="text-xs text-[#5f5f5f]">
                {comments.loggedIn ? "이름은 일부만 공개됩니다" : "로그인 후 작성할 수 있습니다"}
              </span>
              <button
                type="button"
                onClick={submit}
                disabled={comments.loggedIn && (draft.trim().length < 2 || submitting)}
                className="ml-auto rounded-full border-0 bg-[#e8e8e8] px-4 py-1.5 text-sm font-bold text-[#0a0a0a] disabled:cursor-default disabled:bg-[#1c1c1f] disabled:text-[#6f6f6f]"
              >
                {submitting ? "등록 중…" : comments.loggedIn ? "등록" : "로그인하고 쓰기"}
              </button>
            </div>
            {commentError && <p className="m-0 mt-2 text-xs text-[#ff8a8a]">{commentError}</p>}
          </div>

          {shown.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-[#5f5f5f]">아직 이쪽 댓글이 없습니다.</p>
          ) : (
            <ul className="m-0 mt-2 list-none p-0">
              {shown.map((c) => (
                <li key={c.id} className="border-b border-[#18181b] py-4">
                  <div className="flex items-center gap-2 text-[12.5px]">
                    <span className="font-bold text-[#dcdcdc]">{c.maskedName}</span>
                    {c.side !== "none" && (
                      <span className="flex items-center gap-1 text-[#8a8a8a]">
                        <span aria-hidden className="h-2 w-2 rounded-full" style={{ backgroundColor: SIDE_TONE[c.side] }} />
                        {side(c.side).label}
                      </span>
                    )}
                    <span className="ml-auto tabular-nums text-[#555]">{c.createdAt.slice(5, 10).replace("-", ".")}</span>
                  </div>
                  <p className="m-0 mt-1.5 whitespace-pre-wrap text-[14.5px] leading-[1.7] text-[#c9c9c9]">{c.body}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

function SourceLink({ article, openArticle }: { article: StoryArticle; openArticle: (a: StoryArticle) => boolean }) {
  const label = `${article.source_name} ${article.published_at.slice(5).replace("-", ".")}`;
  return (
    <a
      href={article.source_url ?? "#"}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => {
        if (openArticle(article)) e.preventDefault();
        else if (!article.source_url) e.preventDefault();
      }}
      className="text-[#7f8fa6] underline decoration-[#3a4250] underline-offset-2 hover:text-[#a9b8cc]"
    >
      {label}
    </a>
  );
}
