"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Nav } from "./nav";
import { ShareBar } from "./share-bar";
import { SITE_URL } from "@/lib/seo";
import { StoryArticleModal, type ModalTarget } from "./story-article-modal";
import { StoryDebate } from "./story-debate";
import { StoryCommunity } from "./story-community";
import { FlowMap } from "./flow-map";
import { CountUp } from "./count-up";
import { StoryQuiz } from "./story-quiz";
import { StoryCoverage } from "./story-coverage";
import type { CommunityBlock } from "@/lib/community-rules";
import { GlossaryProvider, GlossText, useFirsts } from "./glossary";
import type { Debate } from "@/lib/debate-rules";
import { storyDuration } from "@/lib/story-format";
import { track } from "@/lib/analytics";
import { StoryVisitMark } from "@/components/story-memory";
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
  backLabel: "전체 사안",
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

/** 흐름을 오른쪽 칸으로 빼는 폭 — globals.css 의 .story-rail-scroll 과 같은 값 */
const RAIL_QUERY = "(min-width: 1024px)";

/** 모달 URL 파라미터 — 뒤로가기로 닫히고, 링크로 그 기사를 바로 열 수 있다 */
const PARAM = "a";
/** 날이 이보다 많으면 가운데를 접는다 — 첫머리와 최근이 먼저 보이게 */
/** 흐름은 참고용이라 처음에는 최근 며칠만 보여 준다 (2026-12-17) */
const RECENT_DAYS = 3;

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
    track("story_article_open", { slug: story.slug });
    const url = new URL(window.location.href);
    url.searchParams.set(PARAM, id);
    window.history.pushState(null, "", url);
    pushedRef.current = true;
    setOpenId(id);
  }, [story.slug]);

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

  // 흐름 지도·퀴즈가 "그날로 가기" 를 할 때 접힌 날이면 먼저 펼친다
  const [expanded, setExpanded] = useState(false);
  const [activeDay, setActiveDay] = useState<string | null>(null);
  // 위에 붙는 흐름 지도 — 붙었을 때 아래 끝 = 화면 위에서 가려지는 높이
  const stickyRef = useRef<HTMLDivElement>(null);
  const stickyTop = variant.backHref.startsWith("/stories") ? 97 : 57;
  // PC(lg 이상)에서는 흐름이 오른쪽 칸에 붙고, 길면 그 칸 안에서 따로 스크롤된다
  const railRef = useRef<HTMLDivElement>(null);
  const [railAtEnd, setRailAtEnd] = useState(false);
  const inRail = useCallback(() => window.matchMedia(RAIL_QUERY).matches && !!railRef.current, []);
  /** 화면 위에서 흐름을 가리는 선 — 휴대폰은 메뉴+지도 아래, PC 는 오른쪽 칸의 지도 아래 */
  const coveredHeight = useCallback(() => {
    const map = stickyRef.current?.offsetHeight ?? 0;
    if (inRail()) return railRef.current!.getBoundingClientRect().top + map;
    return stickyTop + map;
  }, [stickyTop, inRail]);
  const jumpToDay = useCallback(
    (date: string) => {
      const go = () => {
        const el = document.getElementById(`day-${date}`);
        if (!el) return;
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const rail = railRef.current;
        if (rail && inRail()) {
          const y = rail.scrollTop + el.getBoundingClientRect().top - coveredHeight() - 8;
          rail.scrollTo({ top: Math.max(0, y), behavior: reduce ? "auto" : "smooth" });
        } else {
          const y = el.getBoundingClientRect().top + window.scrollY - coveredHeight() - 8;
          window.scrollTo({ top: Math.max(0, y), behavior: reduce ? "auto" : "smooth" });
        }
        setActiveDay(date);
      };
      if (document.getElementById(`day-${date}`)) go();
      else {
        setExpanded(true);
        requestAnimationFrame(() => requestAnimationFrame(go));
      }
    },
    [coveredHeight, inRail],
  );

  // 지금 읽고 있는 날 — 지도 바로 아래 선을 지나간 날 가운데 마지막 것
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-flow-day]"));
    if (!els.length) return;
    let raf = 0;
    const rail = railRef.current;
    const update = () => {
      raf = 0;
      if (rail) setRailAtEnd(rail.scrollTop + rail.clientHeight >= rail.scrollHeight - 4);
      const line = coveredHeight() + 24;
      let current: string | null = null;
      for (const el of els) {
        if (el.getBoundingClientRect().top <= line) current = el.dataset.flowDay!;
        else break;
      }
      const last = els[els.length - 1];
      if (last.getBoundingClientRect().bottom < coveredHeight()) current = null;
      setActiveDay(current);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    rail?.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      rail?.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [expanded, flow.days, coveredHeight]);

  // 읽기 측정 — 들어와서 흐름까지 내려오는지, 어디까지 읽는지 (한 번씩만)
  useEffect(() => {
    const slug = story.slug;
    track("story_view", { slug });
    const sent = new Set<number>();
    let reached = false;
    const flowEl = document.querySelector("[data-flow-day]");
    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const depth = max <= 0 ? 100 : Math.round((window.scrollY / max) * 100);
      for (const m of [25, 50, 75, 100]) {
        if (depth >= m && !sent.has(m)) {
          sent.add(m);
          track("story_read_depth", { slug, percent: m });
        }
      }
      if (!reached && flowEl && flowEl.getBoundingClientRect().top < window.innerHeight * 0.6) {
        reached = true;
        track("story_flow_reach", { slug });
      }
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [story.slug]);

  const duration = storyDuration(story);
  const { stats, summary } = flow;
  // 다룬 매체 성향 — 흐름에서 "주제 밖"으로 뺀 기사는 세지 않는다(위 기사 수와 같은 기준)
  const coverageArticles = useMemo(() => {
    const off = new Set(flow.off_topic.map((a) => a.issue_id ?? a.id));
    const seen = new Set<string>();
    const out: StoryArticle[] = [];
    for (const a of story.chapters.flatMap((c) => c.articles)) {
      const key = a.issue_id ?? a.id;
      if (off.has(key) || seen.has(key)) continue;
      seen.add(key);
      out.push({ ...a, id: key });
    }
    return out;
  }, [story.chapters, flow.off_topic]);
  const rangeYear = notThisYear(stats.first) ? `${stats.first.slice(0, 4)}년 ` : "";
  const range = stats.first && stats.last
    ? rangeYear + (stats.first === stats.last ? shortDate(stats.first) : `${shortDate(stats.first)} – ${shortDate(stats.last)}`)
    : "";

  return (
    <>
      <Nav />

      <main className="min-h-screen bg-canvas px-5 pb-28 text-fg">
        {/*
          날짜별 흐름은 참고용이다 (2026-12-17, 사용자: "너무 크게 차지한다").
          PC(lg 이상): 왼쪽이 본문, 흐름은 오른쪽 끝 좁은 칸에 작게 붙는다.
            흐름 칸은 화면에 붙어 따라오고, 화면 높이를 넘으면 칸 안에서 따로 스크롤된다.
          휴대폰: 본문(한눈에 → 토론·쟁점·인물) → 흐름(최근 며칠) → 퀴즈·남은 기사 순서.
        */}
        <div className="mx-auto flex w-full max-w-[680px] flex-col pt-28 lg:grid lg:max-w-[1120px] lg:grid-cols-[minmax(0,1fr)_264px] lg:grid-rows-[auto_auto_1fr] lg:gap-x-14 xl:grid-cols-[minmax(0,700px)_288px] xl:justify-between">
          <div className="order-1 min-w-0 lg:order-none lg:col-start-1 lg:row-start-1">
          <div>
            <Link href={variant.backHref} className="text-meta text-fg-3 transition-colors hover:text-white">
              ← {variant.backLabel}
            </Link>
          </div>

          {/* 헤더 — 제목과 숫자 한 줄. 읽기 전에 볼 게 적을수록 좋다 */}
          <header className="pt-6">
            <p className="m-0 flex items-center gap-2 text-meta text-fg-3">
              <span
                aria-hidden
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: story.status === "ongoing" ? "var(--accent)" : "var(--fg-3)" }}
              />
              {variant.kicker && <>{variant.kicker} · </>}
              {story.status === "ongoing" ? `진행 중 · ${duration.label}` : `${variant.closedLabel} · ${duration.label}`}
            </p>
            <h1
              className="m-0 mt-3 font-extrabold leading-[1.3] tracking-[-0.03em] text-fg"
              style={{ fontSize: "clamp(26px, 6.4vw, 36px)" }}
            >
              {story.title}
            </h1>
            <p className="m-0 mt-3 text-meta tabular-nums text-fg-3">
              {range && <>{range} · </>}기사 {stats.articles}건 · 언론사 {stats.outlets}곳
            </p>
            <StoryVisitMark slug={story.slug} title={story.title} />
            <StoryCoverage articles={coverageArticles} slug={story.slug} />
            {variant.evidence && (
              <p className="m-0 mt-1 text-meta leading-[1.6] text-fg-3">{variant.evidence}</p>
            )}
            <div className="mt-4">
              <ShareBar url={`${SITE_URL}/stories/${story.slug}`} title={story.title} text={story.blurb ?? undefined} />
            </div>
          </header>

          {/*
            한눈에 (2026-12-17 다시 짬). 예전에는 "쉽게 보기"(한 줄·왜 중요해·다음엔)와
            "무슨 일"(무슨 일·맞서나·지금) 두 상자가 같은 내용을 두 번 요약해서, 어디부터 읽을지 보이지 않았다.
            지금은 큰 한 줄 → 숫자 → 지금 → 누가 맞서나 → 다음 순서로 하나만 보여 주고,
            "왜 중요해"와 자세한 경위는 접어 둔다.
          */}
          {(summary || story.easy) && (
            <StoryGlance story={story} summary={summary} sidesLabel={variant.sidesLabel} />
          )}

          </div>

          {/* 본문 아래쪽 — 토론·쟁점·결말·인물. 휴대폰에서는 날짜별 흐름 다음 (2026-12-20 UX 점검:
              흐름이 5번째 화면쯤이라 '1분 요약 + 시간순' 짝이 끊겼다) */}
          <div className="order-3 min-w-0 lg:order-none lg:col-start-1 lg:row-start-2">
          {debate && <StoryDebate debate={debate} findArticle={findArticle} openArticle={openFromDebate} />}
          {/* 쟁점 — 우리는 판단하지 않는다 */}
          {story.disputes.length > 0 && (
            <section className="mt-12">
              <h2 className="section-title">
                {story.status === "closed" ? "판결 뒤에도 남은 쟁점" : "아직 안 끝난 쟁점"}
              </h2>
              <div className="mt-4 flex flex-col gap-3">
                {story.disputes.map((d) => (
                  <div key={d.question} className="rounded-2xl border border-line bg-card px-5 py-5">
                    <p className="m-0 text-body font-bold leading-[1.5] text-white">{d.question}</p>
                    {[d.claim, d.counter].map((side, i) => (
                      <div key={i} className="mt-3 rounded-xl bg-canvas px-4 py-3">
                        <p className="m-0 text-caption font-bold text-fg-3">{i === 0 ? "한쪽 주장" : "반론"}</p>
                        <p className="m-0 mt-1 text-body leading-[1.75] text-fg-2">{side.text}</p>
                        <p className="m-0 mt-1 text-caption text-fg-3">{side.source}</p>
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
            <section className="mt-12 rounded-2xl border border-line bg-card px-5 py-5">
              <Label>결말</Label>
              <p className="m-0 mt-2 text-title font-bold leading-[1.4] tracking-[-0.02em] text-white">
                {story.outcome.label}
              </p>
              <p className="m-0 mt-2.5 text-body leading-[1.8] text-fg-2">{story.outcome.description}</p>
            </section>
          )}

          {/* 등장인물 — 흐름을 다 읽은 뒤 필요한 사람만. 한 줄씩 */}
          {story.people.length > 0 && (
            <section className="mt-12">
              <h2 className="section-title">등장인물</h2>
              <ul className="m-0 mt-3 flex list-none flex-col p-0">
                {story.people.map((p) => (
                  <li key={p.name} className="border-b border-line py-3 last:border-0">
                    <span className="text-body font-semibold text-fg">{p.name}</span>
                    <span className="ml-2 text-small leading-[1.65] text-fg-3">{p.role}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          </div>

          {/* 날짜별 흐름 — 참고용. PC 에서는 오른쪽 끝 좁은 칸, 휴대폰에서는 본문 아래 */}
          <section
            aria-label="날짜별 흐름"
            className="order-2 mt-12 lg:order-none lg:sticky lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:mt-0 lg:flex lg:max-h-[calc(100dvh_-_var(--rail-top)_-_20px)] lg:flex-col lg:self-start lg:top-[var(--rail-top)]"
            style={{ "--rail-top": `${stickyTop + 16}px`, "--map-top": `${stickyTop}px` } as React.CSSProperties}
          >
            <h2 className="m-0 flex items-baseline gap-2 text-small font-bold text-fg-2">
              날짜별 흐름
              <span className="text-caption font-normal tabular-nums text-fg-3">{flow.days.length}일</span>
            </h2>
            {/* 지도는 흐름 목록이 끝나면 함께 떨어진다 — 퀴즈를 가리지 않게. PC 에서는 이 칸이 따로 스크롤된다 */}
            <div
              ref={railRef}
              data-at-end={railAtEnd}
              className="story-rail-scroll lg:-mr-3 lg:mt-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-3"
            >
            {flow.days.length >= 3 && (
              <>
                {/* 지도는 흐름을 읽는 동안 위에 붙어 있다 — 지금 어느 날을 읽는지 보이게 */}
                <div
                  ref={stickyRef}
                  className="sticky top-[var(--map-top)] z-20 -mx-5 mt-3 border-b border-line bg-canvas/90 px-5 pb-1.5 pt-2 backdrop-blur-md lg:top-0 lg:mx-0 lg:mt-0 lg:bg-canvas lg:px-0 lg:backdrop-blur-none"
                >
                  <FlowMap days={flow.days} active={activeDay} onJump={jumpToDay} />
                </div>
              </>
            )}
            <Timeline days={flow.days} onOpen={openArticle} expanded={expanded} onExpand={() => setExpanded(true)} active={activeDay} />
            </div>
          </section>

          {/* 퀴즈·남은 기사 — 흐름을 본 뒤에 */}
          <div className="order-4 min-w-0 lg:order-none lg:col-start-1 lg:row-start-3">
          <StoryQuiz days={flow.days} seed={story.slug} onJump={jumpToDay} />

          {/* 흐름에 안 쓴 기사·딴 얘기 기사 — 버리지 않고 접어 둔다 */}
          {(flow.rest.length > 0 || flow.off_topic.length > 0) && (
            <section className="mt-12 flex flex-col gap-2">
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

          <p className="mt-12 border-t border-line pt-6 text-meta leading-[1.8] text-fg-3">
            흐름과 요약은 수집된 기사를 바탕으로 자동으로 씁니다. 각 줄의 날짜는 근거 기사의 보도일이나
            기사에 적힌 날짜로 확인한 것만 싣습니다. 기사 전문은 각 언론사 원문에서 읽을 수 있습니다.
            틀린 곳이 있으면{" "}
            <Link href="/report" className="text-accent hover:underline">
              정정 요청
            </Link>
            을 남겨 주세요.
          </p>
          </div>
        </div>
      </main>

      <StoryArticleModal target={target} onClose={closeArticle} onStep={stepArticle} />
    </>
  );
}

type FlowSummary = NonNullable<Storyline["flow"]["summary"]>;

/** "9월 21일" — 요일 없이 */
function dayOnly(date: string): string {
  return dayLabel(date, notThisYear(date)).replace(/ \(.\)$/, "");
}

/**
 * 한눈에 — 위에서 아래로 한 번만 읽으면 되게.
 * 1) 한 줄 답(가장 큰 글씨) 2) 숫자 3) 지금 어디까지 4) 누가 어떻게 맞서나 5) 다음엔.
 * 같은 말을 다시 하는 "왜 중요해"·처음 경위는 "더 풀어서" 안에 접는다.
 */
function StoryGlance({ story, summary, sidesLabel }: { story: Storyline; summary: FlowSummary | null | undefined; sidesLabel: string }) {
  const easy = story.easy ?? null;
  const next = easy && easy.next_kind !== "none" ? easy.next : "";
  const lead = easy?.one_line || summary?.what || "";
  // 쉬운 한 줄이 있으면 원래 "무슨 일" 은 자세한 경위로 접는다
  const detailWhat = easy?.one_line && summary?.what ? summary.what : "";
  const leadDate = !detailWhat ? summary?.what_date : undefined;
  const sides = summary?.sides ?? [];
  const now = summary?.now ?? "";
  const firsts = useFirsts([lead, now, ...sides.map((x) => x.says), next, easy?.why ?? "", detailWhat]);
  const fNow = firsts[1];
  const fSide = (i: number) => firsts[2 + i];
  const fNext = firsts[2 + sides.length];
  const fWhy = firsts[3 + sides.length];
  const fWhat = firsts[4 + sides.length];

  return (
    <section aria-label="한눈에" className="mt-8">
      {lead && (
        <p className="prose-news m-0 font-bold leading-[1.5] tracking-[-0.02em] text-white" style={{ fontSize: "clamp(19px, 4.8vw, 23px)" }}>
          {leadDate && <span className="mr-1.5 text-accent">{dayOnly(leadDate)}</span>}
          <GlossText text={lead} only={firsts[0]} />
        </p>
      )}

      {story.figures.length > 0 && (
        <div className="mt-5 grid grid-cols-3 gap-2">
          {story.figures.slice(0, 3).map((f) => (
            <div key={f.label} className="rounded-xl bg-card px-3 py-3">
              <div className="text-title font-bold leading-none tracking-[-0.02em] tabular-nums text-white">
                <CountUp value={f.value} />
              </div>
              <div className="mt-1.5 text-caption leading-[1.4] text-fg-3">{f.label}</div>
            </div>
          ))}
        </div>
      )}

      {now && (
        <div className="mt-6">
          <Label>
            {story.status === "closed" ? "결말" : "지금"}
            {summary?.as_of && <span className="ml-1.5 font-normal tracking-normal text-fg-3">{dayOnly(summary.as_of)} 보도 기준</span>}
          </Label>
          <p className="prose-news m-0 mt-1.5 text-body leading-[1.7] text-fg">
            <GlossText text={now} only={fNow} />
          </p>
        </div>
      )}

      {sides.length > 0 && (
        <div className="mt-6">
          <Label>{sidesLabel}</Label>
          <ul className="m-0 mt-2 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2">
            {sides.map((x, i) => (
              <li
                key={x.who}
                className="rounded-xl px-3.5 py-3"
                style={{ backgroundColor: `color-mix(in srgb, ${partyColor(x.party)} 11%, var(--card))` }}
              >
                <p className="m-0 flex items-center gap-2 text-small font-bold text-white">
                  <Dot party={x.party} />
                  {x.who}
                </p>
                <p className="prose-news m-0 mt-1 text-small leading-[1.65] text-fg-2">
                  <GlossText text={x.says} only={fSide(i)} />
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {next && (
        <div className="mt-6">
          <Label>
            다음엔
            {easy?.next_kind === "procedure" && <span className="ml-1.5 font-normal tracking-normal text-fg-3">이런 일의 보통 순서</span>}
          </Label>
          <p className="prose-news m-0 mt-1.5 text-body leading-[1.7] text-fg-2">
            <GlossText text={next} only={fNext} />
          </p>
        </div>
      )}

      {(easy?.why || detailWhat) && (
        <details className="group mt-6 rounded-xl border border-line">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-small text-fg-2 [&::-webkit-details-marker]:hidden">
            <span className="flex-1">{easy?.why ? "왜 중요한지 · 처음 경위" : "처음 경위"}</span>
            <span aria-hidden className="text-fg-3 transition-transform group-open:rotate-90">›</span>
          </summary>
          <div className="flex flex-col gap-4 border-t border-line px-4 py-4">
            {easy?.why && (
              <div>
                <p className="m-0 text-meta font-bold text-fg-3">왜 중요해?</p>
                <p className="prose-news m-0 mt-1 text-body leading-[1.75] text-fg-2"><GlossText text={easy.why} only={fWhy} /></p>
              </div>
            )}
            {detailWhat && (
              <div>
                <p className="m-0 text-meta font-bold text-fg-3">
                  처음 경위{summary?.what_date && <span className="ml-1.5 font-normal">{dayOnly(summary.what_date)}</span>}
                </p>
                <p className="prose-news m-0 mt-1 text-body leading-[1.75] text-fg-2"><GlossText text={detailWhat} only={fWhat} /></p>
              </div>
            )}
          </div>
        </details>
      )}
    </section>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <p className="m-0 text-caption font-bold tracking-[0.06em] text-accent">{children}</p>;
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

function Timeline({
  days,
  onOpen,
  expanded,
  onExpand,
  active,
}: {
  days: FlowDay[];
  onOpen: (id: string) => void;
  expanded: boolean;
  onExpand: () => void;
  active: string | null;
}) {
  // 참고용이라 처음에는 최근 며칠만. 앞의 날은 버튼 하나로 펼친다 (지도·퀴즈로 가도 펼쳐진다)
  const fold = !expanded && days.length > RECENT_DAYS + 1;
  const hidden = fold ? days.slice(0, days.length - RECENT_DAYS) : [];
  const shown = fold ? days.slice(days.length - RECENT_DAYS) : days;
  const hiddenBeats = hidden.reduce((n, d) => n + d.beats.length, 0);
  // 해가 바뀌는 사안이나 지난해 사안은 날짜 머리에 연도를 붙인다
  const visible = shown.flatMap((d) => d.beats);
  const beatFirsts = useFirsts(visible.map((b) => b.text));
  const firstsById = new Map(visible.map((b, i) => [b.id, beatFirsts[i]]));
  const multiYear = days.length > 0
    && (days[0].date.slice(0, 4) !== days[days.length - 1].date.slice(0, 4) || notThisYear(days[0].date));

  return (
    <ol className="m-0 mt-3 list-none p-0">
      {fold && (
        <li className="relative pb-3 pl-6">
          <span aria-hidden className="absolute bottom-0 left-[5px] top-0 w-px border-l border-dashed border-line-strong" />
          <button
            type="button"
            onClick={onExpand}
            className="-ml-2 rounded-lg px-2 py-1 text-caption tabular-nums text-fg-3 transition-colors hover:bg-card hover:text-fg-2"
          >
            앞의 {hidden.length}일 보기 · {shortDate(hidden[0].date)} – {shortDate(hidden[hidden.length - 1].date)} · {hiddenBeats}줄
          </button>
        </li>
      )}
      {shown.map((d) => <Day key={d.date} day={d} onOpen={onOpen} withYear={multiYear} firsts={firstsById} active={d.date === active} />)}
    </ol>
  );
}

function Day({
  day,
  onOpen,
  withYear,
  firsts,
  active,
}: {
  day: FlowDay;
  onOpen: (id: string) => void;
  withYear: boolean;
  firsts: Map<string, Set<string>>;
  active: boolean;
}) {
  return (
    <li id={`day-${day.date}`} data-flow-day={day.date} className="flow-reveal relative scroll-mt-[210px] pb-4 pl-6 last:pb-0">
      {/* 세로줄과 날짜 점 — 지금 읽는 날은 점이 채워진다 */}
      <span aria-hidden className="absolute bottom-0 left-[5px] top-[8px] w-px bg-line" />
      <span
        aria-hidden
        className={`absolute left-0 top-[4px] h-[11px] w-[11px] rounded-full border-2 border-accent transition-[background-color,box-shadow] duration-300 ${
          active ? "bg-accent shadow-[0_0_0_4px_var(--accent-soft)]" : "bg-canvas"
        }`}
      />
      <p className="m-0 text-caption font-bold tabular-nums text-accent">{dayLabel(day.date, withYear)}</p>
      <ul className="m-0 mt-1 flex list-none flex-col p-0">
        {day.beats.map((b, i) => (
          <li key={b.id}>
            {/* 같은 날 같은 말에 대한 반응이 이어지면 '↳ … 말에 대한 반응' 라벨은 처음 한 번만.
                네 줄 연속 같은 라벨이 반복돼 읽을 글자만 늘었다 (2026-12-20 UX 점검) */}
            <BeatRow beat={b} onOpen={onOpen} only={firsts.get(b.id)} showReacts={i === 0 || reactsKey(day.beats[i - 1]) !== reactsKey(b)} />
          </li>
        ))}
      </ul>
    </li>
  );
}

/** 같은 반응 라벨인지 가르는 열쇠 — 날짜와 대상(사람 또는 말) */
function reactsKey(beat: FlowBeat): string {
  const r = beat.reacts_to;
  return r ? `${r.date}|${r.who ?? r.text ?? ""}` : "";
}

function BeatRow({ beat, onOpen, only, showReacts = true }: { beat: FlowBeat; onOpen: (id: string) => void; only?: Set<string>; showReacts?: boolean }) {
  const first = beat.articles[0];
  const body = (
    <>
      {beat.reacts_to && showReacts && (
        <span className="mb-0.5 block truncate text-tiny text-fg-3">
          ↳ {beat.reacts_to.date !== beat.date && `${shortDate(beat.reacts_to.date).replace(".", "월 ")}일 `}
          {beat.reacts_to.who ? `${beat.reacts_to.who} 말에 대한 반응` : `"${beat.reacts_to.text}"에 대한 반응`}
        </span>
      )}
      <span className="flex gap-2">
        <Dot party={beat.party} className="mt-[8px]" />
        <span className="min-w-0 flex-1">
          <span className="block text-small leading-[1.6] text-fg-2">
            {beat.who && <span className="font-semibold text-white">{beat.who} </span>}
            <GlossText text={beat.text} only={only ?? new Set()} />
          </span>
          {beat.articles.length > 0 && (
            <span className="block text-tiny text-fg-3">
              {outletLine(beat.articles)}
              {beat.articles.length > 1 && ` · 기사 ${beat.articles.length}건`}
              <span aria-hidden className="ml-1 text-fg-4 group-hover:text-fg-3">›</span>
            </span>
          )}
        </span>
      </span>
    </>
  );
  if (!first) return <div className="px-2 py-1.5">{body}</div>;
  return (
    <button
      type="button"
      onClick={() => onOpen(first.id)}
      className={`group block rounded-lg py-1.5 text-left transition-colors hover:bg-card ${
        beat.reacts_to ? "ml-3 w-[calc(100%-0.75rem)] px-2" : "-ml-2 w-[calc(100%+0.5rem)] px-2"
      }`}
    >
      {body}
    </button>
  );
}

function Fold({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="group rounded-xl border border-line bg-card">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3.5 text-small text-fg-2 [&::-webkit-details-marker]:hidden">
        <span className="flex-1">{title}</span>
        <span aria-hidden className="text-fg-3 transition-transform group-open:rotate-90">›</span>
      </summary>
      <div className="border-t border-line px-2 py-2">{children}</div>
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
            className="block w-full rounded-lg px-2.5 py-2.5 text-left transition-colors hover:bg-card"
          >
            <span className="block text-small leading-[1.55] text-fg-2">{a.title}</span>
            <span className="mt-0.5 block text-meta tabular-nums text-fg-3">
              {shortDate(a.published_at)} · {a.source_name}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
