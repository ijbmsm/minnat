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

// 두 카드는 PC 에서 나란히 같은 높이로 선다 — 안쪽은 세로 flex 로 두고 아래 버튼을 바닥에 붙인다
const CARD =
  "relative flex flex-col overflow-hidden rounded-3xl border border-line bg-card shadow-surface";
// 두 카드의 버튼은 같은 모양 — 하나만 무거우면 그쪽만 눌러야 할 것처럼 보인다
const CARD_BUTTON =
  "mt-auto block rounded-xl border border-line-strong bg-raised py-3 text-center text-body font-semibold text-white transition-colors hover:bg-white/10";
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

/** 사주에서 볼 수 있는 것 — 카드 안에서 무엇이 있는지 먼저 보여 준다 */
const SAJU_MENU = [
  { href: "/saju/full", label: "종합 사주", desc: "타고난 성향부터 앞으로 20년 흐름까지" },
  { href: "/saju/today", label: "오늘의 사주", desc: "오늘 하루 조심할 것과 해볼 것" },
  { href: "/saju/love", label: "연애운", desc: "내 연애 패턴과 잘 맞는 사람" },
  { href: "/saju/career", label: "직업·재물운", desc: "잘 맞는 일과 돈이 모이는 방식" },
] as const;

/**
 * 첫 화면은 고르는 곳이다. 정치와 사주 두 칸이 같은 모양으로 서고,
 * 각 칸은 "무엇이 있는지 → 미리보기 → 들어가는 버튼" 순서다. 크게 쓰인 붓글씨 제목은 위 메뉴의 로고 하나뿐.
 */
export default async function LandingPage() {
  const [issues, stories] = await Promise.all([listRadarIssues(12), listStories()]);
  const now = issues.filter((i) => i.status !== "past").slice(0, 3);
  // 사주 칸(풀이 넷)과 높이가 맞게 넷 — 진행 중인 것 먼저, 모자라면 최근 사안으로 채운다
  const tracking = [
    ...stories.filter((s) => s.status === "ongoing"),
    ...stories.filter((s) => s.status !== "ongoing"),
  ].slice(0, 4);

  return (
    <>
      <Nav />
      {/* 모바일은 한 줄(480px), PC 는 정치·사주를 나란히 (위아래로 길게 늘어서면 한눈에 안 들어온다) */}
      <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-4 pb-20 pt-24 md:max-w-[1040px] md:px-8 md:pt-28">
        <header className="mb-6 md:mb-8">
          <h1 className="m-0 text-[24px] font-extrabold leading-[1.35] tracking-[-0.02em] text-white md:text-[28px]">
            정치는 기록으로, 사주는 계산으로
          </h1>
          <p className="m-0 mt-2 text-body leading-[1.7] text-fg-2">
            보고 싶은 쪽을 골라 들어가세요. 둘 다 가입 없이 볼 수 있어요.
          </p>
        </header>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-5">
          {/* 정치 */}
          <section aria-labelledby="home-politics" className={`${CARD} px-6 pb-6 pt-6`} style={GLOW_LEFT}>
            <h2 id="home-politics" className="m-0 text-[22px] font-bold tracking-[-0.015em] text-white">정치</h2>
            <p className="m-0 mt-1.5 text-meta leading-[1.65] text-fg-2">
              진행 중인 사안을 처음부터 순서대로, 기소·판결·징계 같은 공식 기록과 함께 봐요.
            </p>
            {tracking.length > 0 && (
              <div className="mt-5 flex-1">
                <p className="m-0 text-caption font-semibold text-fg-3">최근 사안</p>
                <ul className="m-0 mt-1 flex list-none flex-col divide-y divide-line p-0">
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
            <Link href="/politics" className={`${CARD_BUTTON} mt-5`}>
              정치 전체 보기
            </Link>
          </section>

          {/* 사주 */}
          <section aria-labelledby="home-saju" className={`${CARD} px-6 pb-6 pt-6`} style={GLOW_RIGHT}>
            <div className="flex items-start gap-4">
              <div className="min-w-0 flex-1">
                <h2 id="home-saju" className="m-0 flex items-center gap-2 text-[22px] font-bold tracking-[-0.015em] text-white">
                  사주
                  {SAJU_FREE && (
                    <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-caption font-semibold text-accent">무료</span>
                  )}
                </h2>
                <p className="m-0 mt-1.5 text-meta leading-[1.65] text-fg-2">
                  생년월일과 태어난 시각으로 원국을 계산하고, 그 계산을 근거로 풀어 드려요.
                </p>
              </div>
              {/* 일월오봉도 금니화 — 사주 첫 화면의 그림과 같은 화풍. 장식이라 작게 */}
              <div className="relative hidden h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl border border-line sm:block">
                <SajuArt kind="today" eager sizes="72px" position="50% 70%" style={{ position: "absolute", inset: 0 }} />
              </div>
            </div>
            <div className="mt-5 flex-1">
              <p className="m-0 text-caption font-semibold text-fg-3">볼 수 있는 풀이</p>
              <ul className="m-0 mt-1 flex list-none flex-col divide-y divide-line p-0">
                {SAJU_MENU.map((m) => (
                  <li key={m.href}>
                    <Link href={m.href} className="group flex items-baseline justify-between gap-3 py-3">
                      <span className="min-w-0">
                        <span className="block text-body font-semibold leading-[1.45] text-white group-hover:underline">{m.label}</span>
                        <span className="mt-0.5 block text-caption text-fg-3">{m.desc}</span>
                      </span>
                      <span aria-hidden className="shrink-0 text-meta text-fg-3 group-hover:text-white">→</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <Link href="/saju" className={`${CARD_BUTTON} mt-5`}>
              내 사주 보기
            </Link>
          </section>
        </div>

        {/* 지금 뜨는 이슈 — 메인 아래, 언제 일인지와 함께 */}
        {now.length > 0 && (
          <section className="mt-10 md:mt-14">
            <div className="mb-1 flex items-end justify-between gap-4 px-1">
              <div>
                <h2 className="m-0 text-lg font-bold tracking-[-0.01em] text-white">지금 뜨는 이슈</h2>
                <p className="m-0 mt-0.5 text-caption text-fg-3">정치 밖까지, 오늘 여러 언론이 한꺼번에 다루기 시작한 일</p>
              </div>
              <Link href="/now" className="shrink-0 text-meta text-fg-2 hover:text-white">전체 보기 →</Link>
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
