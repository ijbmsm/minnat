"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Nav } from "./nav";
import { StoryArticleModal, type ModalTarget } from "./story-article-modal";
import { StoryDebate } from "./story-debate";
import { StoryCommunity } from "./story-community";
import type { CommunityBlock } from "@/lib/community-rules";
import { EasyBlock, GlossaryProvider, GlossText, useFirsts } from "./glossary";
import type { Debate } from "@/lib/debate-rules";
import { storyDuration } from "@/lib/story-format";
import { dayLabel, notThisYear, outletLine, partyColor, readingOrder, shortDate } from "@/lib/story-flow";
import type { FlowBeat, FlowDay, GlossaryEntry, StoryArticle, Storyline } from "@/types";

/** 같은 읽기 화면을 다른 섹션(큰 이슈)에서 쓸 때 바꾸는 글자들 */
export interface StoryPageVariant {
  backHref: string;
  backLabel: string;
  /** "누가 어떻게 맞서나" 자리 */
  sidesLabel: string;
  /** 헤더 숫자 줄 아래 한 줄 (큰 이슈의 보도량 근거) */
  evidence?: string;
  /** 카테고리 같은 머리 표시 */
  kicker?: string;
  /** 끝난 이야기 표시 — 정치 사안은 "종결" */
  closedLabel: string;
  offTopicLabel: (n: number) => string;
  restLabel: (n: number) => string;
}

const STORY_VARIANT: StoryPageVariant = {
  backHref: "/stories",
  backLabel: "사건 추적",
  sidesLabel: "누가 어떻게 맞서나",
  closedLabel: "종결",
  offTopicLabel: (n) => `같은 인물이 나오지만 다른 일을 다룬 기사 ${n}건`,
  restLabel: (n) => `흐름에 넣지 않은 같은 사안 기사 ${n}건`,
};

interface Props {
  story: Storyline;
  variant?: StoryPageVariant;
  /** 쟁점 토론 (036). 의견이 실제로 갈리는 사안에만 있다 */
  debate?: Debate | null;
  /** 커뮤니티 반응 (037). 관련 글이 있는 사안에만 있다 */
  community?: CommunityBlock | null;
  /** 이 사안 글에 나오는 낱말 풀이 (039) — 서버에서 골라 넘긴다 */
  glossary?: GlossaryEntry[];
}

/** 모달 URL 파라미터 — 뒤로가기로 닫히고, 링크로 그 기사를 바로 열 수 있다 */
const PARAM = "a";
/** 날이 이보다 많으면 가운데를 접는다 — 첫머리와 최근이 먼저 보이게 */
const FOLD_AFTER = 12;
const HEAD_DAYS = 6;
const TAIL_DAYS = 4;

/**
 * 사안 화면.
 *
 * 읽는 순서를 바꿨다 (2026-12-14). 예전에는 "30초 요약" 세 문단과 장(章) 카드가 본문이었는데,
 * 장이 하나뿐인 사안이 대부분이라 76건이 한 카드에 뭉쳤고 날짜가 어디에도 없었다.
 * 지금은 (1) 한눈에: 무슨 일 · 누가 어떻게 맞서나 · 지금 → (2) 날짜별 흐름: 그날 누가 뭘 했고
 * 누구 말에 대한 반응인지 → (3) 기사 원문으로 이어진다. 날짜가 늘 앞에 선다.
 */
/** 앞뒤로 넘기는 범위 — 흐름 기사끼리, 다른 일을 다룬 기사끼리 */
function laneOf<T extends { article: { id: string }; group: string }>(order: T[], id: string | null): T[] {
  const group = order.find((o) => o.article.id === id)?.group;
  return group ? order.filter((o) => o.group === group) : [];
}

export function StoryPage({ glossary = [], ...props }: Props) {
  return (
    <GlossaryProvider glossary={glossary}>
      <StoryPageInner {...props} />
    </GlossaryProvider>
  );
}

function StoryPageInner({ story, variant = STORY_VARIANT, debate = null, community = null }: Omit<Props, "glossary">) {
  const flow = story.flow;
  const order = useMemo(() => readingOrder(flow), [flow]);
  const [openId, setOpenId] = useState<string | null>(null);
  const pushedRef = useRef(false);

  const target: ModalTarget | null = useMemo(() => {
    if (!openId) return null;
    const lane = laneOf(order, openId);
    const i = lane.findIndex((o) => o.article.id === openId);
    if (i < 0) return null;
    const { article, beat } = lane[i];
    // 같은 줄(같은 날 같은 일)을 다룬 다른 언론사 보도
    const siblings = beat ? beat.articles.filter((a) => a.id !== article.id) : [];
    return { article, beat, siblings, index: i, total: lane.length };
  }, [openId, order]);

  useEffect(() => {
    const read = () => new URLSearchParams(window.location.search).get(PARAM);
    setOpenId(read());
    const onPop = () => {
      pushedRef.current = false;
      setOpenId(read());
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const openArticle = useCallback((id: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set(PARAM, id);
    window.history.pushState(null, "", url);
    pushedRef.current = true;
    setOpenId(id);
  }, []);

  const closeArticle = useCallback(() => {
    if (pushedRef.current) {
      window.history.back();
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.delete(PARAM);
    window.history.replaceState(null, "", url);
    setOpenId(null);
  }, []);

  /** 앞뒤 이동은 replaceState — 뒤로가기 한 번에 모달이 닫히게 (업데이터 안에서 history 를 만지지 않는다) */
  const stepArticle = useCallback(
    (delta: -1 | 1) => {
      const lane = laneOf(order, openId);
      const i = lane.findIndex((o) => o.article.id === openId);
      const next = lane[i + delta];
      if (i < 0 || !next) return;
      const url = new URL(window.location.href);
      url.searchParams.set(PARAM, next.article.id);
      window.history.replaceState(null, "", url);
      setOpenId(next.article.id);
    },
    [order, openId],
  );

  // 토론 논거의 근거 기사 — 크롤러는 issue_id(큰 이슈는 기사 id)로 가리킨다
  const articleByIssue = useMemo(() => {
    const m = new Map<string, StoryArticle>();
    for (const a of story.chapters.flatMap((c) => c.articles)) {
      if (a.issue_id && !m.has(a.issue_id)) m.set(a.issue_id, a);
      if (!m.has(a.id)) m.set(a.id, a);
    }
    return m;
  }, [story.chapters]);
  const findArticle = useCallback((id: string) => articleByIssue.get(id), [articleByIssue]);
  const openFromDebate = useCallback(
    (a: StoryArticle) => {
      if (laneOf(order, a.id).length === 0) return false;
      openArticle(a.id);
      return true;
    },
    [order, openArticle],
  );

  const duration = storyDuration(story);
  const { stats, summary } = flow;
  // 한눈에 카드 안에서 낱말마다 처음 나온 곳만 밑줄
  const summaryFirsts = useFirsts(summary ? [summary.what, ...summary.sides.map((x) => x.says), summary.now ?? ""] : []);
  const rangeYear = notThisYear(stats.first) ? `${stats.first.slice(0, 4)}년 ` : "";
  const range = stats.first && stats.last
    ? rangeYear + (stats.first === stats.last ? shortDate(stats.first) : `${shortDate(stats.first)} – ${shortDate(stats.last)}`)
    : "";

  return (
    <>
      <Nav />

      <main className="min-h-screen bg-[#0a0a0a] px-5 pb-28 text-[#e8e8e8]">
        <div className="mx-auto w-full max-w-[640px]">
          <div className="pt-28">
            <Link href={variant.backHref} className="text-[13px] text-[#8a8a8a] transition-colors hover:text-white">
              ← {variant.backLabel}
            </Link>
          </div>

          {/* 헤더 — 제목과 숫자 한 줄. 읽기 전에 볼 게 적을수록 좋다 */}
          <header className="pt-6">
            <p className="m-0 flex items-center gap-2 text-[13px] text-[#8a8a8a]">
              <span
                aria-hidden
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: story.status === "ongoing" ? "#d3a24a" : "#6f6f6f" }}
              />
              {variant.kicker && <>{variant.kicker} · </>}
              {story.status === "ongoing" ? `진행중 · ${duration.label}` : `${variant.closedLabel} · ${duration.label}`}
            </p>
            <h1
              className="m-0 mt-2.5 font-extrabold leading-[1.25] tracking-[-0.025em] text-white [text-wrap:balance]"
              style={{ fontSize: "clamp(26px, 6.4vw, 36px)" }}
            >
              {story.title}
            </h1>
            <p className="m-0 mt-3 text-[13px] tabular-nums text-[#6f6f6f]">
              {range && <>{range} · </>}기사 {stats.articles}건 · 언론사 {stats.outlets}곳
            </p>
            {variant.evidence && (
              <p className="m-0 mt-1 text-[12.5px] leading-[1.6] text-[#5f5f5f]">{variant.evidence}</p>
            )}
          </header>

          {/* 쉽게 보기 — 정치를 몰라도: 한 줄로 · 왜 중요해 · 다음엔 */}
          {story.easy && <EasyBlock easy={story.easy} />}

          {/* 한눈에 */}
          {summary && (
            <section className="mt-7 rounded-2xl border border-[#1c1c1f] bg-[#0e0e10] px-5 py-5">
              <Label>무슨 일</Label>
              <p className="m-0 mt-1.5 text-[18px] font-semibold leading-[1.6] tracking-[-0.01em] text-white [text-wrap:pretty]">
                {summary.what_date && (
                  <span className="mr-1.5 text-[#d3a24a]">{dayLabel(summary.what_date, notThisYear(summary.what_date)).replace(/ \(.\)$/, "")}</span>
                )}
                <GlossText text={summary.what} only={summaryFirsts[0]} />
              </p>

              {summary.sides.length > 0 && (
                <div className="mt-5">
                  <Label>{variant.sidesLabel}</Label>
                  <ul className="m-0 mt-2 flex list-none flex-col gap-2.5 p-0">
                    {summary.sides.map((s, i) => (
                      <li key={s.who} className="flex gap-2.5">
                        <Dot party={s.party} className="mt-[9px]" />
                        <p className="m-0 text-[15.5px] leading-[1.7] text-[#c8c8c8] [text-wrap:pretty]">
                          <span className="font-semibold text-white">{s.who}</span> <GlossText text={s.says} only={summaryFirsts[1 + i]} />
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {summary.now && (
                <div className="mt-5 border-t border-[#1c1c1f] pt-4">
                  <Label>
                    {story.status === "closed" ? "결말" : "지금"}
                    {summary.as_of && (
                      <span className="ml-1.5 font-normal tracking-normal text-[#5f5f5f]">
                        {dayLabel(summary.as_of, notThisYear(summary.as_of)).replace(/ \(.\)$/, "")} 보도 기준
                      </span>
                    )}
                  </Label>
                  <p className="m-0 mt-1.5 text-[15.5px] leading-[1.75] text-[#c8c8c8] [text-wrap:pretty]">
                    <GlossText text={summary.now} only={summaryFirsts[1 + summary.sides.length]} />
                  </p>
                </div>
              )}

              {story.figures.length > 0 && (
                <div className="mt-5 grid grid-cols-3 gap-4 border-t border-[#1c1c1f] pt-4">
                  {story.figures.slice(0, 3).map((f) => (
                    <div key={f.label}>
                      <div className="text-[19px] font-bold leading-none tracking-[-0.02em] tabular-nums text-white">
                        {f.value}
                      </div>
                      <div className="mt-1.5 text-[12px] leading-[1.4] text-[#6f6f6f]">{f.label}</div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 날짜별 흐름 */}
          <section className="mt-10">
            <h2 className="m-0 text-[17px] font-bold tracking-[-0.015em] text-white">날짜별 흐름</h2>
            <p className="m-0 mt-1 text-[13px] text-[#6f6f6f]">
              {flow.source === "ai"
                ? "누가 무엇을 했고 누구 말에 어떻게 답했는지. 줄을 누르면 그날 기사를 봅니다."
                : "보도 날짜순으로 같은 날 같은 사람 기사를 묶었습니다. 줄을 누르면 기사를 봅니다."}
            </p>
            <Timeline days={flow.days} onOpen={openArticle} />
          </section>

          {debate && <StoryDebate debate={debate} findArticle={findArticle} openArticle={openFromDebate} />}

          {/* 쟁점 — 우리는 판단하지 않는다 */}
          {story.disputes.length > 0 && (
            <section className="mt-12">
              <h2 className="m-0 text-[17px] font-bold tracking-[-0.015em] text-white">
                {story.status === "closed" ? "판결 뒤에도 남은 쟁점" : "아직 안 끝난 쟁점"}
              </h2>
              <div className="mt-4 flex flex-col gap-3">
                {story.disputes.map((d) => (
                  <div key={d.question} className="rounded-2xl border border-[#1c1c1f] bg-[#0e0e10] px-5 py-5">
                    <p className="m-0 text-[16px] font-bold leading-[1.5] text-white [text-wrap:pretty]">{d.question}</p>
                    {[d.claim, d.counter].map((side, i) => (
                      <div key={i} className="mt-3 border-l-[3px] pl-3.5" style={{ borderColor: i === 0 ? "#e8e8e8" : "#4a4a4f" }}>
                        <p className="m-0 text-[15px] leading-[1.75] text-[#b9b9b9]">{side.text}</p>
                        <p className="m-0 mt-1 text-[12px] text-[#5f5f5f]">{side.source}</p>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </section>
          )}

          {community && <StoryCommunity block={community} />}

          {/* 한눈에 카드가 이미 결말을 말하면 같은 내용을 두 번 싣지 않는다 */}
          {story.outcome && !summary?.now && (
            <section className="mt-10 rounded-2xl border border-[#242428] bg-[#0e0e10] px-5 py-5">
              <Label>결말</Label>
              <p className="m-0 mt-2 text-[20px] font-bold leading-[1.4] tracking-[-0.02em] text-white">
                {story.outcome.label}
              </p>
              <p className="m-0 mt-2.5 text-[15px] leading-[1.8] text-[#a8a8a8]">{story.outcome.description}</p>
            </section>
          )}

          {/* 등장인물 — 흐름을 다 읽은 뒤 필요한 사람만. 한 줄씩 */}
          {story.people.length > 0 && (
            <section className="mt-12">
              <h2 className="m-0 text-[17px] font-bold tracking-[-0.015em] text-white">등장인물</h2>
              <ul className="m-0 mt-3 flex list-none flex-col p-0">
                {story.people.map((p) => (
                  <li key={p.name} className="border-b border-[#17171a] py-3 last:border-0">
                    <span className="text-[15px] font-semibold text-[#eaeaea]">{p.name}</span>
                    <span className="ml-2 text-[14.5px] leading-[1.65] text-[#8f8f8f]">{p.role}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* 흐름에 안 쓴 기사·딴 얘기 기사 — 버리지 않고 접어 둔다 */}
          {(flow.rest.length > 0 || flow.off_topic.length > 0) && (
            <section className="mt-10 flex flex-col gap-2">
              {flow.rest.length > 0 && (
                <Fold title={variant.restLabel(flow.rest.length)}>
                  <ArticleList articles={flow.rest} onOpen={openArticle} />
                </Fold>
              )}
              {flow.off_topic.length > 0 && (
                <Fold title={variant.offTopicLabel(flow.off_topic.length)}>
                  <ArticleList articles={flow.off_topic} onOpen={openArticle} />
                </Fold>
              )}
            </section>
          )}

          <p className="mt-10 text-[13px] leading-[1.8] text-[#5f5f5f]">
            흐름과 요약은 수집된 기사를 바탕으로 자동으로 씁니다. 각 줄의 날짜는 근거 기사의 보도일이나
            기사에 적힌 날짜로 확인한 것만 싣습니다. 기사 전문은 각 언론사 원문에서 읽을 수 있습니다.
            틀린 곳이 있으면{" "}
            <Link href="/report" className="text-[#7aa7ff] hover:underline">
              정정 요청
            </Link>
            을 남겨 주세요.
          </p>
        </div>
      </main>

      <StoryArticleModal target={target} onClose={closeArticle} onStep={stepArticle} />
    </>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <p className="m-0 text-[12px] font-bold tracking-[0.06em] text-[#d3a24a]">{children}</p>;
}

function Dot({ party, className = "" }: { party: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={`h-2 w-2 shrink-0 rounded-full ${className}`}
      style={{ backgroundColor: partyColor(party) }}
    />
  );
}

function Timeline({ days, onOpen }: { days: FlowDay[]; onOpen: (id: string) => void }) {
  const [expanded, setExpanded] = useState(false);
  const fold = !expanded && days.length > FOLD_AFTER;
  const head = fold ? days.slice(0, HEAD_DAYS) : days;
  const tail = fold ? days.slice(days.length - TAIL_DAYS) : [];
  const hidden = fold ? days.slice(HEAD_DAYS, days.length - TAIL_DAYS) : [];
  const hiddenBeats = hidden.reduce((n, d) => n + d.beats.length, 0);
  // 해가 바뀌는 사안이면 날짜에 연도를 붙인다
  // 해가 바뀌는 사안이나 지난해 사안은 날짜 머리에 연도를 붙인다
  const visible = [...head, ...tail].flatMap((d) => d.beats);
  const beatFirsts = useFirsts(visible.map((b) => b.text));
  const firstsById = new Map(visible.map((b, i) => [b.id, beatFirsts[i]]));
  const multiYear = days.length > 0
    && (days[0].date.slice(0, 4) !== days[days.length - 1].date.slice(0, 4) || notThisYear(days[0].date));

  return (
    <ol className="m-0 mt-5 list-none p-0">
      {head.map((d) => <Day key={d.date} day={d} onOpen={onOpen} withYear={multiYear} firsts={firstsById} />)}
      {fold && (
        <li className="relative pb-7 pl-6">
          <span aria-hidden className="absolute bottom-0 left-[5px] top-0 w-px border-l border-dashed border-[#2c2c31]" />
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="rounded-lg border border-[#242428] px-3.5 py-2 text-[13px] text-[#b9b9b9] transition-colors hover:bg-white/[0.04]"
          >
            {shortDate(hidden[0].date)} – {shortDate(hidden[hidden.length - 1].date)} · {hiddenBeats}줄 펼치기
          </button>
        </li>
      )}
      {tail.map((d) => <Day key={d.date} day={d} onOpen={onOpen} withYear={multiYear} firsts={firstsById} />)}
    </ol>
  );
}

function Day({ day, onOpen, withYear, firsts }: { day: FlowDay; onOpen: (id: string) => void; withYear: boolean; firsts: Map<string, Set<string>> }) {
  return (
    <li className="relative pb-7 pl-6 last:pb-0">
      {/* 세로줄과 날짜 점 */}
      <span aria-hidden className="absolute bottom-0 left-[5px] top-[10px] w-px bg-[#222226]" />
      <span aria-hidden className="absolute left-0 top-[6px] h-[11px] w-[11px] rounded-full border-2 border-[#d3a24a] bg-[#0a0a0a]" />
      <p className="m-0 text-[14px] font-bold tabular-nums text-[#d3a24a]">{dayLabel(day.date, withYear)}</p>
      <ul className="m-0 mt-2 flex list-none flex-col gap-1 p-0">
        {day.beats.map((b) => (
          <li key={b.id}>
            <BeatRow beat={b} onOpen={onOpen} only={firsts.get(b.id)} />
          </li>
        ))}
      </ul>
    </li>
  );
}

function BeatRow({ beat, onOpen, only }: { beat: FlowBeat; onOpen: (id: string) => void; only?: Set<string> }) {
  const first = beat.articles[0];
  const body = (
    <>
      {beat.reacts_to && (
        <span className="mb-1 block truncate text-[12.5px] text-[#6f6f6f]">
          ↳ {beat.reacts_to.date !== beat.date && `${shortDate(beat.reacts_to.date).replace(".", "월 ")}일 `}
          {beat.reacts_to.who ? `${beat.reacts_to.who} 말에 대한 반응` : `"${beat.reacts_to.text}"에 대한 반응`}
        </span>
      )}
      <span className="flex gap-2.5">
        <Dot party={beat.party} className="mt-[9px]" />
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] leading-[1.65] text-[#d6d6d6] [text-wrap:pretty]">
            {beat.who && <span className="font-semibold text-white">{beat.who} </span>}
            <GlossText text={beat.text} only={only ?? new Set()} />
          </span>
          {beat.articles.length > 0 && (
            <span className="mt-0.5 block text-[12.5px] text-[#6f6f6f]">
              {outletLine(beat.articles)}
              {beat.articles.length > 1 && ` · 기사 ${beat.articles.length}건`}
              <span aria-hidden className="ml-1 text-[#4a4a4f] group-hover:text-[#8a8a8a]">›</span>
            </span>
          )}
        </span>
      </span>
    </>
  );
  if (!first) return <div className="px-2 py-2">{body}</div>;
  return (
    <button
      type="button"
      onClick={() => onOpen(first.id)}
      className={`group block rounded-lg py-2 text-left transition-colors hover:bg-white/[0.035] ${
        beat.reacts_to ? "ml-3 w-[calc(100%-0.75rem)] border-l border-[#2c2c31] pl-3 pr-2" : "-ml-2 w-[calc(100%+0.5rem)] px-2"
      }`}
    >
      {body}
    </button>
  );
}

function Fold({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="group rounded-xl border border-[#1c1c1f] bg-[#0e0e10]">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3.5 text-[14px] text-[#b9b9b9] [&::-webkit-details-marker]:hidden">
        <span className="flex-1">{title}</span>
        <span aria-hidden className="text-[#5f5f5f] transition-transform group-open:rotate-90">›</span>
      </summary>
      <div className="border-t border-[#1c1c1f] px-2 py-2">{children}</div>
    </details>
  );
}

function ArticleList({ articles, onOpen }: { articles: StoryArticle[]; onOpen: (id: string) => void }) {
  return (
    <ul className="m-0 flex list-none flex-col p-0">
      {articles.map((a) => (
        <li key={a.id}>
          <button
            type="button"
            onClick={() => onOpen(a.id)}
            className="block w-full rounded-lg px-2.5 py-2.5 text-left transition-colors hover:bg-white/[0.035]"
          >
            <span className="block text-[14.5px] leading-[1.55] text-[#c8c8c8]">{a.title}</span>
            <span className="mt-0.5 block text-[12.5px] tabular-nums text-[#6f6f6f]">
              {shortDate(a.published_at)} · {a.source_name}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
