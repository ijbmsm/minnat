import Link from "next/link";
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
      <main className="min-h-screen bg-[#0a0a0a] px-5 pb-28 text-[#e8e8e8]">
        <div className="mx-auto w-full max-w-[680px] pt-28">
          <h1 className="m-0 text-[32px] font-extrabold tracking-[-0.025em] text-white">큰 이슈</h1>
          <p className="mt-3 text-[15px] leading-[1.8] text-[#8a8a8a] [text-wrap:pretty]">
            정치가 아니어도 많은 언론이 며칠에 걸쳐 다룬 일을 모읍니다. 무슨 일이 있었고 어떻게 흘러왔는지
            날짜순으로 정리합니다.
          </p>
          <p className="mt-2 text-[12.5px] leading-[1.7] text-[#5f5f5f]">
            고르는 기준은 보도량입니다. 최근 7일 기사 60건 이상, 주요 언론 10곳 이상, 그리고 주요 언론이 이틀 넘게
            다룬 일만 올립니다. 하루 반짝한 소식은 넣지 않습니다.
          </p>

          <div className="mt-8 flex flex-col gap-3">
            {stories.map((s) => (
              <Link
                key={s.slug}
                href={`/big/${s.slug}`}
                className="group rounded-2xl border border-[#1c1c1f] bg-[#0e0e10] px-5 py-5 transition-colors hover:border-[#2c2c31] hover:bg-[#131316]"
              >
                <div className="flex flex-wrap items-center gap-2.5 text-[12.5px]">
                  <span className="inline-flex items-center gap-1.5 text-[#c8c8c8]">
                    <span
                      aria-hidden
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: s.status === "ongoing" ? "#d3a24a" : "#6f6f6f" }}
                    />
                    {s.status === "ongoing" ? "진행중" : "지난 일"}
                  </span>
                  <span className="text-[#5f5f5f]">·</span>
                  <span className="text-[#8a8a8a]">{s.category}</span>
                  {s.started_at && (
                    <>
                      <span className="text-[#5f5f5f]">·</span>
                      <span className="tabular-nums text-[#8a8a8a]">
                        {s.started_at === s.last_seen_at || !s.last_seen_at
                          ? shortDate(s.started_at)
                          : `${shortDate(s.started_at)} – ${shortDate(s.last_seen_at)}`}
                      </span>
                    </>
                  )}
                </div>
                <h2 className="m-0 mt-3 text-[21px] font-bold leading-[1.35] tracking-[-0.02em] text-white">{s.title}</h2>
                {s.blurb && (
                  <p className="m-0 mt-2.5 text-[15px] leading-[1.75] text-[#8f8f8f] [text-wrap:pretty]">{s.blurb}</p>
                )}
                {s.evidence.articles ? (
                  <p className="m-0 mt-3.5 text-[12.5px] tabular-nums text-[#5f5f5f]">
                    기사 {s.evidence.articles.toLocaleString()}건 · 주요 언론 {s.evidence.major_outlets ?? 0}곳
                  </p>
                ) : null}
              </Link>
            ))}
          </div>

          {stories.length === 0 && near.length === 0 && (
            <p className="mt-8 rounded-2xl border border-[#1c1c1f] py-12 text-center text-[14px] leading-[1.8] text-[#6f6f6f]">
              지금 기준을 넘은 큰 이슈가 없습니다.
              <br />
              매시간 다시 잽니다.
            </p>
          )}

          {near.length > 0 && (
            <section className="mt-8">
              <h2 className="m-0 text-[16px] font-bold tracking-[-0.015em] text-white">기준에 가까운 후보</h2>
              <p className="m-0 mt-1.5 text-[13px] leading-[1.7] text-[#6f6f6f]">
                아직 기준을 넘은 큰 이슈는 없습니다. 많이 보도됐지만 아직 하루짜리인 소식들입니다. 매시간 다시 재고,
                기준을 넘으면 흐름을 정리해 위에 올립니다.
              </p>
              <ul className="m-0 mt-4 flex list-none flex-col gap-2.5 p-0">
                {near.map((n) => (
                  <li key={n.title} className="rounded-2xl border border-dashed border-[#26262a] px-5 py-4">
                    {n.category && <span className="text-[12px] text-[#7a7a7a]">{n.category}</span>}
                    <p className="m-0 mt-1 text-[16px] font-semibold leading-[1.45] tracking-[-0.015em] text-[#dcdcdc]">{n.title}</p>
                    <p className="m-0 mt-2 text-[12.5px] tabular-nums text-[#6f6f6f]">
                      기사 {(n.evidence.articles ?? 0).toLocaleString()}건 · 주요 언론 {n.evidence.major_outlets ?? 0}곳 ·
                      주요 언론이 다룬 날 {n.evidence.active_days ?? 0}일
                    </p>
                    <p className="m-0 mt-1 text-[12.5px] text-[#8a7a5a]">남은 기준: {n.missing.join(", ")}</p>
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
