import Link from "next/link";
import { Nav } from "@/components/nav";
import { PoliticsFeed } from "@/components/politics-feed";
import { StoryCard } from "@/components/story-card";
import { CampBoard } from "@/components/camp-board";
import { getEvents, getBoardCases } from "@/lib/data";
import { listStories } from "@/lib/stories";
import { buildCampBoard } from "@/lib/camp-board";
import { pageMeta, SITE_URL } from "@/lib/seo";

export const metadata = pageMeta({
  title: "정치 사안",
  description:
    "검찰 기소·법원 판결·윤리위 처분 같은 공식 처분만 세어 진영별 비율로 보여 주고, 진행 중인 정치 사안을 처음부터 흐름대로 정리합니다. 정치인 개인 점수와 랭킹은 만들지 않습니다.",
  path: "/politics",
  kicker: "정치",
  // 공유 카드에 지금 진영별 처분 비율을 그린다
  image: { url: `${SITE_URL}/api/og/board`, width: 1200, height: 630 },
});

export const revalidate = 300;

/** 첫 화면에 바로 보이는 사안 수 (UX 기준: 모바일 첫 화면에 사안 3개) */
const FIRST_STORIES = 3;

/**
 * 정치 첫 화면. 맨 위는 술자리 정치의 얼굴인 진영별 처분 비율 (사용자 결정 2026-12-16),
 * 그다음 진행 중인 사안 → 최근 기록. 숫자와 사안 모두 서버가 그려 첫 화면이 비지 않는다.
 */
export default async function Page() {
  const [cases, latest, stories] = await Promise.all([
    getBoardCases(),
    getEvents({ limit: 10 }),
    listStories(),
  ]);

  // 사건 수는 여기서 세고 숫자만 넘긴다 — 사건 원본은 브라우저로 보내지 않는다
  const board = buildCampBoard(cases);

  // listStories 는 진행중 → 근거 기사 수 순이다. 진행 중인 큰 사안이 먼저 온다
  const top = stories.slice(0, FIRST_STORIES);

  return (
    <>
      <Nav />
      {/* 맨 위 판은 가장자리까지, 첫 화면 높이 가득 (사용자 요청 2026-12-16) */}
      {/* 위 메뉴(56px) + 정치 하위 메뉴(40px) 아래에서 시작 */}
      <div className="pt-24">
        <h1 className="sr-only">정치 — 진영별 처분 비율과 진행 중인 사안</h1>
        <CampBoard data={board} variant="full" chromeTop={96} />
      </div>
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-10 md:px-8 md:pt-14">
        <header className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 className="m-0 text-[24px] font-extrabold tracking-[-0.025em] text-white md:text-[28px]">진행 중인 사안</h2>
            <p className="m-0 mt-1 text-meta text-fg-3">몇 달씩 이어지는 일을 묶었어요. 누르면 처음부터 지금까지 순서대로 볼 수 있어요.</p>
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

        {/* 매일 다시 올 이유 — 오늘의 정치 퀴즈 (2026-12-20) */}
        <Link
          href="/politics/quiz"
          className="mt-4 flex items-center gap-3 rounded-2xl border border-line px-5 py-4 transition-colors hover:bg-raised"
        >
          <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-soft text-small font-bold text-accent">Q</span>
          <span className="min-w-0 flex-1">
            <span className="block text-body font-semibold text-fg">오늘의 정치 퀴즈 5문제</span>
            <span className="block text-meta text-fg-3">요즘 사안, 누가 그랬을까? 매일 바뀌어요</span>
          </span>
          <span aria-hidden className="text-fg-3">›</span>
        </Link>

        <PoliticsFeed events={latest} />
      </main>

      <footer className="border-t border-line py-12 text-center">
        <p className="text-xs tracking-[0.02em] text-fg-2">술자리 — 사회·제도의 반응을 측정합니다</p>
        <p className="mt-2 text-caption text-fg-2">모든 점수의 근거는 투명하게 공개됩니다</p>
      </footer>
    </>
  );
}
