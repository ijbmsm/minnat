import Link from "next/link";
import { IssueTabs } from "@/components/issue-tabs";
import { Nav } from "@/components/nav";
import { BreadcrumbJsonLd, ItemListJsonLd } from "@/components/json-ld";
import { STATUS_LABEL, ago, kstClock, kstDay, listRadarIssues, signalChips } from "@/lib/radar";
import { dayLabel } from "@/lib/story-flow";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "지금 뜨는 이슈",
  description:
    "뉴스·구글 트렌드·커뮤니티 인기글에서 동시에 늘어나는 이야기를 30분마다 찾아, 무슨 일이고 왜 화제인지 기사로 확인해 정리합니다.",
  path: "/now",
  kicker: "지금 뜨는 이슈",
});

export const revalidate = 120;

export default async function Page() {
  const issues = await listRadarIssues();
  const live = issues.filter((i) => i.status !== "past");
  const past = issues.filter((i) => i.status === "past").slice(0, 10);

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "술자리", url: "https://drinkplace.kr" },
          { name: "지금 뜨는 이슈", url: "https://drinkplace.kr/now" },
        ]}
      />
      <ItemListJsonLd
        name="지금 뜨는 이슈"
        url="https://drinkplace.kr/now"
        items={live.map((i) => ({ name: i.explain.headline || i.title, url: `https://drinkplace.kr/now/${i.slug}` }))}
      />
      <Nav />
      <main className="min-h-screen bg-canvas px-5 pb-28 text-fg">
        <div className="mx-auto w-full max-w-[680px] pt-28">
          <IssueTabs active="now" />
          <h1 className="m-0 text-[32px] font-extrabold tracking-[-0.025em] text-white">지금 뜨는 이슈</h1>
          <ol className="m-0 mt-6 flex list-none flex-col gap-3 p-0">
            {live.map((i, n) => (
              <li key={i.slug}>
                <Link
                  href={`/now/${i.slug}`}
                  className="group block rounded-2xl border border-line bg-card px-5 py-5 transition-colors hover:border-line-strong hover:bg-raised"
                >
                  <div className="flex flex-wrap items-center gap-2.5 text-meta">
                    <span className="tabular-nums font-semibold text-fg-3">{n + 1}</span>
                    <span className="inline-flex items-center gap-1.5 text-fg-2">
                      <span
                        aria-hidden
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: i.status === "rising" ? "var(--accent)" : "var(--fg-3)" }}
                      />
                      {STATUS_LABEL[i.status]}
                    </span>
                    <span className="text-fg-4">·</span>
                    <span className="text-fg-3">{i.section}</span>
                    <span className="text-fg-4">·</span>
                    <time dateTime={i.first_seen_at} className="text-fg-3">{dayLabel(kstDay(i.first_seen_at))} {kstClock(i.first_seen_at)} ({ago(i.first_seen_at)})</time>
                  </div>
                  <h2 className="m-0 mt-3 text-title font-bold leading-[1.35] tracking-[-0.02em] text-white">
                    {i.explain.headline || i.title}
                  </h2>
                  {i.explain.summary && (
                    <p className="m-0 mt-2.5 text-body leading-[1.75] text-fg-2">{i.explain.summary}</p>
                  )}
                  <p className="m-0 mt-3.5 text-meta tabular-nums text-fg-3">{signalChips(i.signals).join(" · ")}</p>
                </Link>
              </li>
            ))}
          </ol>

          {live.length === 0 && (
            <p className="mt-8 rounded-2xl border border-line py-12 text-center text-small leading-[1.8] text-fg-3">
              지금 기준을 넘은 이슈가 없습니다.
              <br />
              30분마다 다시 찾습니다.
            </p>
          )}

          {past.length > 0 && (
            <section className="mt-12">
              <h2 className="m-0 text-body font-bold tracking-[-0.015em] text-white">최근에 떴던 이슈</h2>
              <ul className="m-0 mt-3 flex list-none flex-col gap-1 p-0">
                {past.map((i) => (
                  <li key={i.slug}>
                    <Link
                      href={`/now/${i.slug}`}
                      className="flex items-baseline justify-between gap-4 rounded-xl px-1 py-2.5 text-body text-fg-2 hover:text-white"
                    >
                      <span>{i.explain.headline || i.title}</span>
                      <span className="shrink-0 text-meta text-fg-3">{ago(i.first_seen_at)}</span>
                    </Link>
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
