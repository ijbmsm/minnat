import Link from "next/link";
import { Nav } from "@/components/nav";
import { pageMeta } from "@/lib/seo";
import { STATUS_LABEL, ago, kstClock, kstDay, listRadarIssues } from "@/lib/radar";
import { listStories } from "@/lib/stories";
import { dayLabel } from "@/lib/story-flow";
import { CAMP_COLORS } from "@/lib/constants";
import { SajuArt } from "@/components/saju-visual";

export const metadata = {
  // 루트 page 에는 layout 의 title.template 이 적용되지 않는다 — 여기서 완성된 제목을 준다
  ...pageMeta({
    title: "술자리 — 정치 팩트체크 · 무료 사주팔자",
    description:
      "공식 처분(기소·판결·징계) 기록과 정치 사안의 흐름, 전통 명리학 계산 기반 무료 사주 풀이.",
    path: "/",
  }),
};

// 사주 무료 여부는 서버 설정(SAJU_FREE_MODE)을 따른다 — credits.ts 의 isSajuFree 와 같은 규칙
const SAJU_FREE = process.env.SAJU_FREE_MODE !== "0";

export const revalidate = 120;

const BRUSH = { fontFamily: "'Shilla Culture', serif", WebkitTextStroke: "0.5px currentColor" } as const;
// 두 카드는 PC 에서 나란히 같은 높이로 선다 — 안쪽은 세로 flex 로 두고 아래 요소를 바닥에 붙인다
const CARD =
  "relative flex flex-col overflow-hidden rounded-3xl border border-line bg-card shadow-surface transition-colors hover:border-line-strong";
const GLOW_LEFT = { backgroundImage: "radial-gradient(ellipse at 0% 0%, rgb(var(--fg-max-rgb) / 0.045) 0%, transparent 55%)" };
const GLOW_RIGHT = { backgroundImage: "radial-gradient(ellipse at 100% 0%, rgb(var(--fg-max-rgb) / 0.045) 0%, transparent 55%)" };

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

/** "12월 14일 (월) 오후 3:20" — 언제 일인지 한눈에 */
function when(iso: string): string {
  return `${dayLabel(kstDay(iso))} ${kstClock(iso)}`;
}

/** 첫 화면의 주인공은 정치와 사주. 지금 뜨는 이슈는 그 아래에 언제 일인지와 함께 짧게. */
export default async function LandingPage() {
  const [issues, stories] = await Promise.all([listRadarIssues(12), listStories()]);
  const now = issues.filter((i) => i.status !== "past").slice(0, 3);
  const tracking = stories.filter((s) => s.status === "ongoing").slice(0, 2);

  return (
    <>
      <Nav />
      {/* 모바일은 한 줄(480px), PC 는 정치·사주를 나란히 (위아래로 길게 늘어서면 한눈에 안 들어온다) */}
      <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-4 pb-20 pt-24 md:max-w-[1040px] md:px-8 md:pt-28">
        {/* 로고 */}
        <header className="mb-8 text-center md:mb-12">
          <h1 className="text-5xl font-bold tracking-tight text-white" style={BRUSH}>
            술자리
          </h1>
          <p className="mt-3 text-sm text-fg-3">술자리에서 꼭 나오는 두 이야기, 정치와 사주</p>
        </header>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-5">
        {/* 정치 */}
        <section className={CARD} style={GLOW_LEFT}>
          <div className="pointer-events-none absolute inset-x-0 top-0 hidden h-px bg-gradient-to-r from-transparent via-white/25 to-transparent dark:block" />
          <Link href="/politics" className="flex items-end justify-between gap-4 px-6 pb-5 pt-7">
            <span>
              <span className="block text-6xl font-bold leading-none tracking-tight text-white" style={BRUSH}>
                정치
              </span>
              <span className="mt-3 block text-meta text-fg-2">진행 중인 사안과 기소·판결·징계 기록</span>
            </span>
            <span className="shrink-0 rounded-full border border-line px-3.5 py-1.5 text-meta text-fg-2">보러 가기 →</span>
          </Link>
          {tracking.length > 0 && (
            <div className="flex-1 border-t border-line px-6 pb-5 pt-4">
              <p className="mb-1 text-caption text-fg-3">지금 진행 중인 사안</p>
              <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
                {tracking.map((s) => {
                  const days = daysSince(s.started_at);
                  return (
                    <li key={s.slug}>
                      <Link href={`/stories/${s.slug}`} className="group block py-3">
                        <span className="block text-body font-semibold leading-[1.45] text-white group-hover:underline">
                          {s.title}
                        </span>
                        <span className="mt-1 flex items-center gap-1.5 text-caption text-fg-3">
                          <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: campTint(s.camp) }} />
                          <span className="truncate">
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
            </div>
          )}
        </section>

        {/* 사주 */}
        <Link href="/saju" className={`${CARD} px-6 pb-6 pt-7`} style={GLOW_RIGHT}>
          <div className="pointer-events-none absolute inset-x-0 top-0 hidden h-px bg-gradient-to-r from-transparent via-white/25 to-transparent dark:block" />
          <div className="flex items-end justify-between gap-4">
            <span>
              <span className="block text-6xl font-bold leading-none tracking-tight text-white" style={BRUSH}>
                사주
              </span>
              <span className="mt-3 block text-meta text-fg-2">
                생년월일과 태어난 시각으로 보는 원국과 풀이
              </span>
            </span>
            {SAJU_FREE && (
              <span className="shrink-0 rounded-full bg-accent/15 px-3 py-1 text-caption font-semibold text-accent">무료</span>
            )}
          </div>
          {/* 일월오봉도 금니화 한 장 — 사주 첫 화면의 그림과 같은 화풍 */}
          <div className="relative mt-6 aspect-[16/7] overflow-hidden rounded-xl border border-line md:mb-6">
            <SajuArt kind="today" eager sizes="(max-width: 768px) 92vw, 560px" position="50% 70%" style={{ position: "absolute", inset: 0 }} />
          </div>
          <span className="mt-5 block rounded-xl bg-fg py-3 text-center text-body font-semibold text-canvas md:mt-auto">
            내 사주 보기
          </span>
        </Link>
        </div>

        {/* 지금 뜨는 이슈 — 메인 아래, 언제 일인지와 함께 */}
        {now.length > 0 && (
          <section className="mt-10 md:mt-14">
            <div className="mb-1 flex items-baseline justify-between px-1">
              <h2 className="m-0 flex items-center gap-2 text-meta font-semibold text-fg-2">
                지금 뜨는 이슈
              </h2>
              <Link href="/now" className="text-meta text-fg-3 hover:text-white">전체 보기</Link>
            </div>
            <ol className="m-0 grid list-none grid-cols-1 divide-y divide-line p-0 md:grid-cols-3 md:gap-8 md:divide-y-0">
              {now.map((i) => (
                <li key={i.slug}>
                  <Link href={`/now/${i.slug}`} className="group block px-1 py-4 md:border-t md:border-line md:pt-5">
                    <span className="block text-caption text-fg-3">
                      {i.status === "rising" && <span className="font-semibold text-accent">{STATUS_LABEL[i.status]} · </span>}
                      {i.section} · 첫 보도 <time dateTime={i.first_seen_at} className="tabular-nums">{when(i.first_seen_at)}</time>
                    </span>
                    <span className="mt-1.5 block text-[17px] font-semibold leading-[1.45] text-white group-hover:underline">
                      {i.explain.headline || i.title}
                    </span>
                    <span className="mt-1.5 block text-caption text-fg-3">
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
