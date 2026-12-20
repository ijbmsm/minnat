import Link from "next/link";
import { Nav } from "@/components/nav";
import { BreadcrumbJsonLd, ItemListJsonLd } from "@/components/json-ld";
import { listStories } from "@/lib/stories";
import { campBalance } from "@/lib/story-format";
import { StoryCard } from "@/components/story-card";
import { StoryMore } from "@/components/story-more";
import { CAMP_COLORS } from "@/lib/constants";
import { pageMeta } from "@/lib/seo";
import { ContinueStories } from "@/components/story-memory";

export const metadata = pageMeta({
  title: "정치 사안",
  description:
    "하나의 사안이 처음 제기된 시점부터 지금까지 어떻게 이어졌는지를 국면별로 정리합니다. 확정된 사실과 수사기관의 혐의, 한쪽의 주장을 구분해 표시합니다.",
  path: "/stories",
  kicker: "사안",
});

export const revalidate = 300;

/**
 * 첫 화면에 그리는 사안 수. 164건을 전부 그리면 HTML 219KB + 같은 내용의 RSC 319KB 였다.
 * 정렬이 진행중 → 근거 기사 수 순이라 앞쪽이 큰 사안이다. 나머지는 "더 보기" 가 /api/stories 로 받는다.
 */
const FIRST_PAGE = 30;

export default async function Page() {
  const stories = await listStories();
  const balance = campBalance(stories);

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "술자리", url: "https://drinkplace.kr" },
          { name: "사안", url: "https://drinkplace.kr/stories" },
        ]}
      />
      {/* 첫 화면은 30건만 그리고 나머지는 "더 보기"로 받는다 — 근거 기사가 있는 사안 전체를 크롤러에 알린다 */}
      <ItemListJsonLd
        name="정치 사안"
        url="https://drinkplace.kr/stories"
        items={stories
          .filter((s) => s.article_count > 0)
          .map((s) => ({ name: s.title, url: `https://drinkplace.kr/stories/${s.slug}` }))}
      />
      <Nav />
      <main className="min-h-screen bg-canvas px-5 pb-28 text-fg">
        <div className="mx-auto w-full max-w-[680px] pt-28">
          <h1 className="m-0 text-[32px] font-extrabold tracking-[-0.025em] text-white">전체 사안</h1>
          <p className="mt-3 text-body leading-[1.8] text-fg-2">
            하나의 사안이 처음 제기된 시점부터 지금까지 어떻게 이어졌는지를 국면별로 정리합니다.
            확정된 사실과 수사기관의 혐의, 한쪽의 주장을 색으로 구분합니다.
          </p>

          {/* 다시 온 사람에게만 — 이 브라우저에서 본 사안의 새 기사 */}
          <ContinueStories where="stories" className="mt-8" />

          {/* 진영 균형 — 한쪽만 잘 정리돼 있으면 그 자체가 편향이다. 숨기지 않고 드러낸다 */}
          <div className="mt-6 rounded-xl border border-line bg-card px-4 py-3.5">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-meta">
              <span className="text-fg-3">정리된 사안</span>
              {(["blue", "red"] as const).map((c) => (
                <span key={c} className="inline-flex items-center gap-1.5" style={{ color: CAMP_COLORS[c].glow }}>
                  <span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: CAMP_COLORS[c].primary }} />
                  {CAMP_COLORS[c].label} {balance[c]}건
                </span>
              ))}
              {balance.both > 0 && <span className="text-fg-2">양측 {balance.both}건</span>}
            </div>
            <div aria-hidden className="mt-3 flex h-1 gap-0.5 overflow-hidden rounded-full bg-card">
              <span className="h-full" style={{ flexGrow: balance.blue, backgroundColor: "#2563eb" }} />
              <span className="h-full" style={{ flexGrow: balance.both, backgroundColor: "var(--fg-4)" }} />
              <span className="h-full" style={{ flexGrow: balance.red, backgroundColor: "#dc2626" }} />
            </div>
            <p className="m-0 mt-2.5 text-caption leading-[1.7] text-fg-3">
              건수는 어느 진영의 잘못이 많다는 뜻이 아니라, 우리가 어느 쪽을 덜 정리했는지를 보여주는 숫자입니다.
            </p>
          </div>

          <p className="m-0 mt-3 text-meta text-fg-3">
            <Link href="/stories/one-sided" className="text-fg-2 underline decoration-dotted underline-offset-2 hover:text-fg">
              한쪽 성향 매체만 다룬 사안 보기
            </Link>
            <span> — 반대쪽 매체 보도가 아직 없는 이야기</span>
          </p>

          <div className="mt-8 flex flex-col gap-3">
            {stories.slice(0, FIRST_PAGE).map((s) => (
              <StoryCard key={s.slug} s={s} />
            ))}
            {stories.length > FIRST_PAGE && <StoryMore offset={FIRST_PAGE} total={stories.length} />}
          </div>

          {stories.length === 0 && (
            <p className="mt-8 rounded-2xl border border-line py-12 text-center text-small text-fg-3">
              아직 정리된 사안이 없습니다.
            </p>
          )}
        </div>
      </main>
    </>
  );
}
