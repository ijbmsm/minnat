import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import { StoryPage } from "@/components/story-page";
import { ArticleJsonLd, BreadcrumbJsonLd } from "@/components/json-ld";
import { pageMeta, ogImageUrl } from "@/lib/seo";
import { findSuccessorSlug, getStory, resolveStoryAlias } from "@/lib/stories";
import { getDebateForStory } from "@/lib/debate";
import { getCommunityForStory } from "@/lib/community";
import { glossaryForStory } from "@/lib/glossary-data";

interface Props {
  params: Promise<{ slug: string }>;
}

export const revalidate = 300;

// 빈 배열 = 빌드 때 아무것도 미리 만들지 않고, 처음 요청된 주소부터 revalidate 주기로 캐시한다(on-demand ISR).
// 이게 없으면 revalidate 를 적어도 매 요청 동적 렌더된다 (2026-11-06 빌드 출력 ƒ 확인).
export async function generateStaticParams() {
  return [];
}

// 사안은 크롤러가 계속 만들고 바꾸므로 빌드 시점에 목록을 고정하지 않는다 (위 빈 generateStaticParams).

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const story = await getStory(slug);
  if (!story) return { title: "사안을 찾을 수 없습니다" };

  return pageMeta({
    title: `${story.title} — 전체 흐름`,
    description: story.blurb,
    path: `/stories/${slug}`,
    type: "article",
    kicker: "사안",
    publishedTime: story.started_at || undefined,
    modifiedTime: story.updated_at,
    // 근거 기사가 하나도 이어지지 않은 사안은 원문으로 확인할 길이 없다 — 검색·AI 답변에 싣지 않는다.
    // 페이지는 그대로 열리고, 기사가 이어지면 다음 재검증(5분) 때 색인 대상이 된다.
    noindex: story.chapters.every((c) => c.articles.length === 0),
  });
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const [story, debate, community] = await Promise.all([getStory(slug), getDebateForStory(slug), getCommunityForStory(slug)]);
  if (!story) {
    // 주소를 고친 사안이면 새 주소로 (supabase/054 별칭)
    const renamed = await resolveStoryAlias(slug).catch(() => null);
    if (renamed && renamed !== slug) permanentRedirect(`/stories/${renamed}`);
    // 묶음이 바뀌어 내려간 사안이면 이어받은 사안으로 보낸다 (검색 유입 보존)
    const next = await findSuccessorSlug(slug);
    if (next && next !== slug) permanentRedirect(`/stories/${next}`);
    notFound();
  }
  // 용어 풀이는 없어도 화면은 열린다
  const glossary = await glossaryForStory(story).catch(() => []);

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "술자리", url: "https://drinkplace.kr" },
          { name: "사안", url: "https://drinkplace.kr/stories" },
          { name: story.title, url: `https://drinkplace.kr/stories/${slug}` },
        ]}
      />
      <ArticleJsonLd
        title={story.title}
        description={story.blurb}
        datePublished={story.started_at || story.updated_at || ""}
        dateModified={story.updated_at}
        url={`https://drinkplace.kr/stories/${slug}`}
        image={ogImageUrl(`${story.title} — 전체 흐름`, "사안")}
        section="정치"
        about={story.people.slice(0, 10).map((p) => ({ name: p.name, role: p.role }))}
        citations={story.chapters
          .flatMap((c) => c.articles)
          .filter((a) => a.source_url)
          .slice(0, 20)
          .map((a) => ({
            title: a.title,
            url: a.source_url!,
            publisher: a.source_name,
            date: a.published_at || undefined,
          }))}
      />
      <StoryPage story={story} debate={debate} community={community} glossary={glossary} />
    </>
  );
}
