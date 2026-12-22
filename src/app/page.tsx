import Link from "next/link";
import { Nav } from "@/components/nav";
import { CampBoard } from "@/components/camp-board";
import { pageMeta } from "@/lib/seo";
import { STATUS_LABEL, ago, kstClock, kstDay, listRadarIssues } from "@/lib/radar";
import { listStories } from "@/lib/stories";
import { dayLabel } from "@/lib/story-flow";
import { getBoardCases } from "@/lib/data";
import { buildCampBoard } from "@/lib/camp-board";
import { CAMP_COLORS } from "@/lib/constants";
import { ContinueStories } from "@/components/story-memory";
import { SajuCards } from "@/components/saju-cards";
import { ClarityMask } from "@/components/clarity-mask";

export const metadata = {
  // 루트 page 에는 layout 의 title.template 이 적용되지 않는다 — 여기서 완성된 제목을 준다
  ...pageMeta({
    title: "술자리 — 무료 사주팔자 풀이 · 정치 팩트체크",
    description:
      "생년월일시로 계산한 사주팔자와 AI 풀이를 무료로 보고, 결과를 카드·PDF로 공유해요. 정치 사안의 공식 처분 기록도 함께.",
    path: "/",
  }),
};

export const revalidate = 120;

/** 첫 화면 사안 목록 길이 */
const STORY_ROWS = 6;

/** 사건이 어느 쪽 일인지 색으로 — 양쪽이거나 모르면 강조색 */
function campTint(camp: string | null): string {
  if (camp === "blue") return CAMP_COLORS.blue.primary;
  if (camp === "red") return CAMP_COLORS.red.primary;
  return "var(--accent)";
}

/** 사건이 시작된 지 며칠째인지 (KST 날짜 기준) */
function daysSince(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const start = Date.parse(iso);
  if (Number.isNaN(start)) return null;
  return Math.max(0, Math.floor((Date.now() - start) / 86_400_000));
}

/** "12월 14일 (월) 오후 3:20" */
function when(iso: string): string {
  return `${dayLabel(kstDay(iso))} ${kstClock(iso)}`;
}

/**
 * 첫 화면은 사주가 먼저다 (사용자 요청 2026-12-22 — 사주 풀이 유료화 준비).
 * 맨 위 /saju 첫 화면과 같은 풀이 종류 카드, 그 아래 정치 기록(처분 비율 판 → 최근 사안 → 지금 뜨는 이슈).
 * 정치는 위 메뉴 '정치' 로도 그대로 들어간다. (2026-12-16 결정: 정치 기록이 첫 화면 → 이 요청으로 바뀜)
 */
export default async function LandingPage() {
  const [cases, stories, issues] = await Promise.all([
    getBoardCases(),
    listStories(),
    listRadarIssues(12),
  ]);
  // 사건 수는 서버에서 세고 숫자만 넘긴다 — /politics 와 같은 판
  const board = buildCampBoard(cases);
  const recent = [
    ...stories.filter((s) => s.status === "ongoing"),
    ...stories.filter((s) => s.status !== "ongoing"),
  ].slice(0, STORY_ROWS);
  const now = issues.filter((i) => i.status !== "past").slice(0, 3);

  return (
    <>
      <Nav />
      {/* 기억해 둔 생일·최근 본 풀이가 보이는 칸이라 /saju 처럼 Clarity 녹화에서 가린다 */}
      <ClarityMask><SajuCards variant="home" /></ClarityMask>
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-10 md:px-8 md:pt-14">
        <div className="mb-4 flex items-baseline justify-between gap-4 px-1">
          <h2 className="m-0 text-xl font-bold tracking-[-0.01em] text-white">정치 기록</h2>
          <Link href="/politics" className="shrink-0 text-meta text-fg-2 hover:text-white">전체 보기 →</Link>
        </div>
        <CampBoard data={board} />
        <div className="mb-10 md:mb-12" />
        {/* 다시 온 사람에게만 — 이 브라우저에서 본 사안의 새 기사 (lib/story-memory). 처음 온 사람에게는 안 그린다 */}
        <ContinueStories where="home" className="mb-10 md:mb-12" />
        {recent.length > 0 && (
          <section aria-labelledby="home-stories">
            <div className="flex items-baseline justify-between gap-4 px-1">
              <h2 id="home-stories" className="m-0 text-lg font-bold tracking-[-0.01em] text-white">최근 사안</h2>
              <Link href="/stories" className="shrink-0 text-meta text-fg-2 hover:text-white">
                전체 {stories.length} →
              </Link>
            </div>
            <ul className="m-0 mt-2 grid list-none grid-cols-1 divide-y divide-line p-0 md:grid-cols-2 md:gap-x-10 md:divide-y-0">
              {recent.map((s) => {
                const days = daysSince(s.started_at);
                return (
                  <li key={s.slug} className="md:border-b md:border-line">
                    <Link href={`/stories/${s.slug}`} className="group block px-1 py-3.5">
                      <span className="block text-body font-semibold leading-[1.45] text-white group-hover:underline">
                        {s.title}
                      </span>
                      <span className="mt-1 flex items-center gap-1.5 text-caption text-fg-3">
                        <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: campTint(s.camp) }} />
                        <span className="truncate tabular-nums">
                          {s.status_label}
                          {days != null ? ` · ${days}일째` : ""}
                          {s.article_count > 0 ? ` · 기사 ${s.article_count}건` : ""}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {now.length > 0 && (
          <section aria-labelledby="home-now" className="mt-10 md:mt-12">
            <div className="flex items-baseline justify-between gap-4 px-1">
              <h2 id="home-now" className="m-0 text-lg font-bold tracking-[-0.01em] text-white">지금 뜨는 이슈</h2>
              <Link href="/now" className="shrink-0 text-meta text-fg-2 hover:text-white">전체 →</Link>
            </div>
            <ol className="m-0 mt-2 grid list-none grid-cols-1 divide-y divide-line p-0 md:grid-cols-3 md:gap-8 md:divide-y-0">
              {now.map((i) => (
                <li key={i.slug}>
                  <Link href={`/now/${i.slug}`} className="group block px-1 py-3.5 md:border-t md:border-line md:pt-4">
                    <span className="block text-caption text-fg-3">
                      {i.status === "rising" && <span className="font-semibold text-accent">{STATUS_LABEL[i.status]} · </span>}
                      {i.section} · <time dateTime={i.first_seen_at} className="tabular-nums">{when(i.first_seen_at)}</time>
                    </span>
                    <span className="mt-1 block text-body font-semibold leading-[1.45] text-white group-hover:underline">
                      {i.explain.headline || i.title}
                    </span>
                    <span className="mt-1 block text-caption tabular-nums text-fg-3">
                      {i.signals?.articles ? `기사 ${i.signals.articles}건 · ${i.signals.outlets ?? 0}곳 · ` : ""}
                      {ago(i.updated_at || i.last_seen_at)} 갱신
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        )}
      </main>

    </>
  );
}
