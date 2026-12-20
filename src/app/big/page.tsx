import Link from "next/link";
import { IssueTabs } from "@/components/issue-tabs";
import { Nav } from "@/components/nav";
import { BreadcrumbJsonLd, ItemListJsonLd } from "@/components/json-ld";
import { listBigStories, listNearBigStories } from "@/lib/big-stories";
import { pageMeta } from "@/lib/seo";
import { shortDate } from "@/lib/story-flow";

export const metadata = pageMeta({
  title: "큰 이슈",
  description:
    "정치 말고도 많은 언론이 며칠에 걸쳐 다룬 일을 모아, 무슨 일이 있었고 어떻게 흘러왔는지 날짜순으로 정리합니다.",
  path: "/big",
  kicker: "큰 이슈",
});

export const revalidate = 300;

export default async function Page() {
  const stories = await listBigStories();
  const near = stories.length === 0 ? await listNearBigStories() : [];

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "술자리", url: "https://drinkplace.kr" },
          { name: "큰 이슈", url: "https://drinkplace.kr/big" },
        ]}
      />
      <ItemListJsonLd
        name="큰 이슈"
        url="https://drinkplace.kr/big"
        items={stories.map((s) => ({ name: s.title, url: `https://drinkplace.kr/big/${s.slug}` }))}
      />
      <Nav />
      <main className="min-h-screen bg-canvas px-5 pb-28 text-fg">
        <div className="mx-auto w-full max-w-[680px] pt-28">
          <IssueTabs active="big" />
          <h1 className="m-0 text-[32px] font-extrabold tracking-[-0.025em] text-white">큰 이슈</h1>
          <p className="mt-3 text-body leading-[1.8] text-fg-2">
            정치가 아니어도 많은 언론이 며칠에 걸쳐 다룬 일을 모읍니다. 무슨 일이 있었고 어떻게 흘러왔는지
            날짜순으로 정리합니다.
          </p>
          <p className="mt-2 text-meta leading-[1.7] text-fg-3">
            고르는 기준은 보도량입니다. 최근 7일 기사 60건 이상, 주요 언론 10곳 이상, 그리고 주요 언론이 이틀 넘게
            다룬 일만 올립니다. 하루 반짝한 소식은 넣지 않습니다.
          </p>

          <div className="mt-8 flex flex-col gap-3">
            {stories.map((s) => (
              <Link
                key={s.slug}
                href={`/big/${s.slug}`}
                className="group rounded-2xl border border-line bg-card px-5 py-5 transition-colors hover:border-line-strong hover:bg-raised"
              >
                <div className="flex flex-wrap items-center gap-2.5 text-meta">
                  <span className="inline-flex items-center gap-1.5 text-fg-2">
                    <span
                      aria-hidden
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: s.status === "ongoing" ? "var(--accent)" : "var(--fg-3)" }}
                    />
                    {s.status === "ongoing" ? "진행 중" : "지난 일"}
                  </span>
                  <span className="text-fg-4">·</span>
                  <span className="text-fg-3">{s.category}</span>
                  {s.started_at && (
                    <>
                      <span className="text-fg-4">·</span>
                      <span className="tabular-nums text-fg-3">
                        {s.started_at === s.last_seen_at || !s.last_seen_at
                          ? shortDate(s.started_at)
                          : `${shortDate(s.started_at)} – ${shortDate(s.last_seen_at)}`}
                      </span>
                    </>
                  )}
                </div>
                <h2 className="m-0 mt-3 text-title font-bold leading-[1.35] tracking-[-0.02em] text-white">{s.title}</h2>
                {s.blurb && (
                  <p className="m-0 mt-2.5 text-body leading-[1.75] text-fg-2">{s.blurb}</p>
                )}
                {s.evidence.articles ? (
                  <p className="m-0 mt-3.5 text-meta tabular-nums text-fg-3">
                    기사 {s.evidence.articles.toLocaleString()}건 · 주요 언론 {s.evidence.major_outlets ?? 0}곳
                  </p>
                ) : null}
              </Link>
            ))}
          </div>

          {stories.length === 0 && near.length === 0 && (
            <p className="mt-8 rounded-2xl border border-line py-12 text-center text-small leading-[1.8] text-fg-3">
              지금 기준을 넘은 큰 이슈가 없습니다.
              <br />
              매시간 다시 잽니다.
            </p>
          )}

          {near.length > 0 && (
            <section className="mt-8">
              <h2 className="m-0 text-body font-bold tracking-[-0.015em] text-white">기준에 가까운 후보</h2>
              <p className="m-0 mt-1.5 text-meta leading-[1.7] text-fg-3">
                아직 기준을 넘은 큰 이슈는 없습니다. 많이 보도됐지만 아직 하루짜리인 소식들입니다. 매시간 다시 재고,
                기준을 넘으면 흐름을 정리해 위에 올립니다.
              </p>
              <ul className="m-0 mt-4 flex list-none flex-col gap-2.5 p-0">
                {near.map((n) => (
                  <li key={n.title} className="rounded-2xl border border-dashed border-line px-5 py-4">
                    {n.category && <span className="text-caption text-fg-3">{n.category}</span>}
                    <p className="m-0 mt-1 text-body font-semibold leading-[1.45] tracking-[-0.015em] text-fg">{n.title}</p>
                    <p className="m-0 mt-2 text-meta tabular-nums text-fg-3">
                      기사 {(n.evidence.articles ?? 0).toLocaleString()}건 · 주요 언론 {n.evidence.major_outlets ?? 0}곳 ·
                      주요 언론이 다룬 날 {n.evidence.active_days ?? 0}일
                    </p>
                    <p className="m-0 mt-1 text-meta text-accent-muted">남은 기준: {n.missing.join(", ")}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </main>
    </>
  );
}
