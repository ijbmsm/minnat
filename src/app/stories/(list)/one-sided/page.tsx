import Link from "next/link";
import { Nav } from "@/components/nav";
import { BreadcrumbJsonLd, ItemListJsonLd } from "@/components/json-ld";
import { StoryCard } from "@/components/story-card";
import { listOneSidedStories } from "@/lib/stories";
import { COVERAGE_MIN, LEAN_LABEL, type Lean } from "@/lib/media-coverage";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "한쪽 성향 매체만 다룬 사안",
  description:
    "진보 성향 또는 보수 성향 매체 한쪽에서만 기사가 모인 정치 사안을 모았습니다. 어느 쪽이 옳다는 뜻이 아니라, 다른 쪽 보도가 아직 없다는 사실만 보여 줍니다.",
  path: "/stories/one-sided",
  kicker: "사안",
});

export const revalidate = 3600;

const SIDES: { missing: Lean; covered: Lean }[] = [
  { missing: "conservative", covered: "progressive" },
  { missing: "progressive", covered: "conservative" },
];

export default async function Page() {
  const all = await listOneSidedStories();

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "술자리", url: "https://drinkplace.kr" },
          { name: "사안", url: "https://drinkplace.kr/stories" },
          { name: "한쪽 성향 매체만 다룬 사안", url: "https://drinkplace.kr/stories/one-sided" },
        ]}
      />
      <ItemListJsonLd
        name="한쪽 성향 매체만 다룬 사안"
        url="https://drinkplace.kr/stories/one-sided"
        items={all.map(({ story }) => ({ name: story.title, url: `https://drinkplace.kr/stories/${story.slug}` }))}
      />
      <Nav />
      <main className="min-h-screen bg-canvas px-5 pb-28 text-fg">
        <div className="mx-auto w-full max-w-[680px] pt-28">
          <p className="m-0 text-meta text-fg-3">
            <Link href="/stories" className="hover:text-fg-2">전체 사안</Link> ·
          </p>
          <h1 className="m-0 mt-2 text-[32px] font-extrabold tracking-[-0.025em] text-white">
            한쪽 성향 매체만 다룬 사안
          </h1>
          <p className="mt-3 text-body leading-[1.8] text-fg-2">
            진보 성향이나 보수 성향 매체 한쪽에서만 기사가 {COVERAGE_MIN}건 이상 모이고, 반대쪽 매체 기사는 아직 없는 사안이에요.
            어느 쪽이 옳다는 뜻이 아니라, 다른 쪽에서 어떻게 다루는지 아직 볼 수 없다는 사실만 보여 줍니다.
          </p>
          <p className="mt-2 text-caption leading-[1.7] text-fg-3">
            매체 성향은 이 사이트가 나눈 분류예요. 법원·검찰 같은 기관과 분류에 없는 매체 기사는 세지 않았어요.
          </p>

          {all.length === 0 && (
            <p className="mt-10 text-body text-fg-3">지금은 한쪽 매체만 다룬 사안이 없어요.</p>
          )}

          {SIDES.map(({ missing, covered }) => {
            const list = all
              .filter((x) => x.coverage.missing === missing)
              .sort((a, b) => b.coverage.counts[covered] - a.coverage.counts[covered]);
            if (list.length === 0) return null;
            return (
              <section key={missing} className="mt-10">
                <h2 className="m-0 text-title font-bold text-fg">
                  {LEAN_LABEL[missing]} 매체 기사가 없는 사안{" "}
                  <span className="font-normal tabular-nums text-fg-3">{list.length}</span>
                </h2>
                <div className="mt-4 flex flex-col gap-3">
                  {list.map(({ story, coverage }) => (
                    <div key={story.slug}>
                      <StoryCard s={story} />
                      <p className="m-0 mt-1.5 px-1 text-meta tabular-nums text-fg-3">
                        {LEAN_LABEL[covered]} 매체 {coverage.counts[covered]}건 · 중도 {coverage.counts.center}건 ·{" "}
                        <span className="text-fg-2">{LEAN_LABEL[missing]} 0건</span>
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </main>
    </>
  );
}
