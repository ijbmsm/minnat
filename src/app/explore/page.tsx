import { Suspense } from "react";
import { ExplorePage } from "@/components/explore-page";
import { getIssues, getEvents } from "@/lib/data";
import { Nav } from "@/components/nav";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "탐색",
  description:
    "정치 기록을 버블 맵·카테고리·타임라인으로 탐색",
  path: "/explore",
  kicker: "탐색",
});

export const revalidate = 300;

function ExploreSkeleton() {
  return (
    <>
      <Nav />
      <main className="mx-auto max-w-5xl px-5 pt-32 pb-24 md:px-8">
        <div className="mb-8 h-9 w-32 animate-pulse rounded-lg bg-raised" />
        <div className="mb-8 h-10 w-full animate-pulse rounded-lg bg-raised" />
        <div className="h-96 animate-pulse rounded-2xl bg-card" />
      </main>
    </>
  );
}

async function ExploreContent() {
  const [issues, events] = await Promise.all([
    getIssues({ limit: 500 }),
    getEvents({ limit: 300 }),
  ]);
  return <ExplorePage issues={issues} events={events} />;
}

export default function Page() {
  return (
    <Suspense fallback={<ExploreSkeleton />}>
      <ExploreContent />
    </Suspense>
  );
}
