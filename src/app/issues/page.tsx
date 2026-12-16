import { Suspense } from "react";
import { IssuesPage } from "@/components/issues-page";
import { getEvents } from "@/lib/data";
import { Nav } from "@/components/nav";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "정치 기록",
  description:
    "검찰·법원·윤리위·감사원·팩트체크 기관의 공식 처분과 정치인 발언·정책 기록을 시간순으로 모았습니다.",
  path: "/issues",
  kicker: "정치 기록",
});

export const revalidate = 300;

function IssuesSkeleton() {
  return (
    <>
      <Nav />
      <main className="mx-auto max-w-5xl px-5 pt-32 pb-24 md:px-8">
        <div className="mb-2 h-9 w-48 animate-pulse rounded-lg bg-raised" />
        <div className="mb-8 h-5 w-72 animate-pulse rounded bg-card" />
        <div className="mb-8 h-10 w-80 animate-pulse rounded-lg bg-raised" />
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-card" />
          ))}
        </div>
      </main>
    </>
  );
}

async function IssuesContent() {
  const events = await getEvents();
  return <IssuesPage events={events} />;
}

export default function Page() {
  return (
    <Suspense fallback={<IssuesSkeleton />}>
      <IssuesContent />
    </Suspense>
  );
}
