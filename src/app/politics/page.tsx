import Link from "next/link";
import { Nav } from "@/components/nav";
import { PoliticsFeed } from "@/components/politics-feed";
import { StoryCard } from "@/components/story-card";
import { getEvents } from "@/lib/data";
import { listStories } from "@/lib/stories";
import { calculateEventScores, type ScoreView } from "@/lib/score";
import type { IssueEvent } from "@/types";
import { pageMeta } from "@/lib/seo";

const VIEWS: ScoreView[] = ["hot", "recent", "midterm", "alltime"];
const refTime = (e: IssueEvent) => new Date(e.last_reported_at || e.created_at).getTime();

export const metadata = pageMeta({
  title: "정치 사안",
  description:
    "지금 진행 중인 정치 사안을 처음부터 흐름대로 정리하고, 검찰 기소·법원 판결·윤리위 처분 같은 공식 기록을 모읍니다. 정치인 개인 점수와 랭킹은 만들지 않습니다.",
  path: "/politics",
  kicker: "정치",
});

export const revalidate = 300;

/** 첫 화면에 바로 보이는 사안 수 (UX 기준: 모바일 첫 화면에 사안 3개) */
const FIRST_STORIES = 3;

/**
 * 정치 첫 화면. 들어오자마자 글자로 된 사안이 보여야 한다 (UX 기준 원칙 1·4).
 * 사안 → 최근 기록 → 진영별 처분 비율 순서. 사안 부분은 서버가 그리고 애니메이션이 없다.
 */
export default async function Page() {
  const [events, stories] = await Promise.all([getEvents({ limit: 1000 }), listStories()]);

  // 점수는 여기서 보기별로 계산하고 숫자만 넘긴다 — 1000건을 브라우저로 보내지 않는다
  const scores = Object.fromEntries(
    VIEWS.map((v) => [v, calculateEventScores(events, v)]),
  ) as Record<ScoreView, ReturnType<typeof calculateEventScores>>;

  // 피드에 그려지는 것만: 최신 10건 + 진영별 최신 6건 (PoliticsFeed 가 같은 규칙으로 다시 고른다)
  const sorted = [...events].sort((a, b) => refTime(b) - refTime(a));
  const keep = new Map<string, IssueEvent>();
  for (const e of [
    ...sorted.slice(0, 10),
    ...sorted.filter((e) => e.camp === "blue").slice(0, 6),
    ...sorted.filter((e) => e.camp === "red").slice(0, 6),
  ]) keep.set(e.id, e);

  // listStories 는 진행중 → 근거 기사 수 순이다. 진행 중인 큰 사안이 먼저 온다
  const top = stories.slice(0, FIRST_STORIES);

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-[112px] md:px-8 md:pt-[124px]">
        <header className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h1 className="m-0 text-[26px] font-extrabold tracking-[-0.025em] text-white md:text-[30px]">진행 중인 사안</h1>
            <p className="m-0 mt-1 text-meta text-fg-3">처음부터 지금까지 흐름대로 정리했어요.</p>
          </div>
          {stories.length > top.length && (
            <Link href="/stories" className="shrink-0 text-meta text-fg-2 transition-colors hover:text-white">
              사안 {stories.length}개 전체 →
            </Link>
          )}
        </header>

        {top.length > 0 ? (
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3 md:gap-4">
            {top.map((s) => (
              <StoryCard key={s.slug} s={s} compact />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-line py-10 text-center text-small text-fg-3">
            아직 정리된 사안이 없습니다.
          </p>
        )}

        <PoliticsFeed scores={scores} events={[...keep.values()]} />
      </main>

      <footer className="border-t border-line py-12 text-center">
        <p className="text-xs tracking-[0.02em] text-fg-2">술자리 — 사회·제도의 반응을 측정합니다</p>
        <p className="mt-2 text-caption text-fg-2">모든 점수의 근거는 투명하게 공개됩니다</p>
      </footer>
    </>
  );
}
