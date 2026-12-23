import { Suspense } from "react";
import { IssueDetailPage } from "@/components/issue-detail-page";
import { ArticleJsonLd, BreadcrumbJsonLd } from "@/components/json-ld";
import { SimilarCasesLoader } from "@/components/similar-cases-loader";
import { SimilarCasesSkeleton } from "@/components/similar-cases-section";
import { getIssueById, getEventByIssueId, getCreditsForEvent, getIssueFlow, getIssueFigures } from "@/lib/data";
import { getStoryForIssue, getPersonNowStory } from "@/lib/stories";
import { pickAfter, strongFlowLater, strongFlow, daysBetween } from "@/lib/issue-after";
import { PERSON_NOW_MIN_DAYS } from "@/lib/person-now";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { pageMeta, ogImageUrl } from "@/lib/seo";
import { canonicalIssueId } from "@/lib/duplicates";
import { isGoogleThin } from "@/lib/index-policy";
import { cleanEasy } from "@/lib/glossary";
import { glossaryForTexts } from "@/lib/glossary-data";
import { StoryRemember } from "@/components/story-memory";

interface Props {
  params: Promise<{ id: string }>;
}

// 기사 화면은 크롤러가 바꿀 때만 달라진다. 5분마다 다시 그리면 그때마다 Supabase 를 십여 번 읽어
// 무료 전송량을 넘겼다 (2026-12-23) — 1시간마다로 늘렸다.
export const revalidate = 3600;

// 빈 배열 = 빌드 때 아무것도 미리 만들지 않고, 처음 요청된 주소부터 revalidate 주기로 캐시한다(on-demand ISR).
// 이게 없으면 revalidate 를 적어도 매 요청 동적 렌더된다 (2026-11-06 빌드 출력 ƒ 확인).
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const issue = await getIssueById(id);
  if (!issue) return { title: "기록을 찾을 수 없습니다" };
  // 같은 소식을 다른 언론사가 쓴 이슈면 먼저 올라온 대표 이슈로 canonical 을 모은다 (lib/duplicates)
  const [root, story] = await Promise.all([canonicalIssueId(issue), getStoryForIssue(id)]);
  return pageMeta({
    title: issue.title,
    description: issue.summary,
    path: `/issues/${id}`,
    type: "article",
    kicker: "기록",
    publishedTime: issue.published_at,
    canonicalPath: root !== id ? `/issues/${root}` : undefined,
    // 오래된 한 줄 요약 기사는 구글에서만 뺀다 (lib/index-policy)
    googleNoindex: isGoogleThin(issue, story !== null),
  });
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  const issue = await getIssueById(id);
  if (!issue) notFound();

  // 병렬 로딩: 이벤트 + 감경 + 앞뒤 흐름
  const [event, credits, rawFlow, story] = await Promise.all([
    getEventByIssueId(id),
    issue.event_id ? getCreditsForEvent(issue.event_id) : Promise.resolve([]),
    getIssueFlow(issue).catch(() => null),
    getStoryForIssue(id, { after: issue.published_at }).catch(() => null),   // 027 미적용이어도 기사는 열려야 한다
  ]);
  // 말 하나만 겹친 다른 사람 기사는 흐름에서 뺀다 (lib/issue-after strongFlow, 2026-12-20 UX 점검)
  const flow = strongFlow(issue, rawFlow);
  // 사안에 안 든 옛 기사 — 제목에 나온 사람의 진행 중 사안을 '지금은'으로 (lib/person-now)
  const old = daysBetween(issue.published_at, new Date().toISOString()) >= PERSON_NOW_MIN_DAYS;
  const personNow = !story && old ? await getPersonNowStory(issue).catch(() => null) : null;
  // 등장 정치인은 흐름에 나온 사람에서 뽑으므로 그 다음
  const figures = await getIssueFigures(issue, flow);
  const after = pickAfter({ issue, storyLater: story?.later, flowLater: strongFlowLater(flow?.later, issue.actor_name) });
  const easy = cleanEasy(issue.easy);
  const glossary = await glossaryForTexts([issue.summary ?? "", easy?.one_line ?? "", easy?.why ?? "", easy?.next ?? ""]).catch(() => []);

  return (
    <>
      <ArticleJsonLd
        title={issue.title}
        description={issue.summary}
        datePublished={issue.published_at}
        url={`https://drinkplace.kr/issues/${id}`}
        image={ogImageUrl(issue.title, "기록")}
        section="정치"
        about={issue.politician?.name ? [{ name: issue.politician.name }] : undefined}
        citations={issue.source_url ? [{
          title: issue.title,
          url: issue.source_url,
          publisher: issue.source_name,
          date: issue.published_at,
        }] : undefined}
      />
      <BreadcrumbJsonLd
        items={[
          { name: "술자리", url: "https://drinkplace.kr" },
          { name: "기록", url: "https://drinkplace.kr/issues" },
          { name: issue.title, url: `https://drinkplace.kr/issues/${id}` },
        ]}
      />
      {/* 이 기사가 든 사안을 이 브라우저의 "본 사안"으로 적는다 — 다음에 오면 첫 화면에 새 기사 수가 뜬다 */}
      {story && <StoryRemember slug={story.slug} title={story.title} />}
      <IssueDetailPage
        issue={issue}
        event={event}
        credits={credits}
        flow={flow}
        figures={figures}
        story={story}
        easy={easy}
        after={after}
        personNow={personNow}
        glossary={glossary}
        similarCasesSlot={
          event ? (
            <Suspense fallback={<SimilarCasesSkeleton />}>
              <SimilarCasesLoader eventId={event.id} actor={issue.actor_name} stage={issue.criminal_stage} />
            </Suspense>
          ) : null
        }
      />
    </>
  );
}
