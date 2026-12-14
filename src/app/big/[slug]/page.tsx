import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { BigStoryPage } from "@/components/big-story-page";
import { ArticleJsonLd, BreadcrumbJsonLd } from "@/components/json-ld";
import { pageMeta, ogImageUrl } from "@/lib/seo";
import { evidenceLine, getBigStory } from "@/lib/big-stories";

interface Props {
  params: Promise<{ slug: string }>;
}

export const revalidate = 300;

export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const got = await getBigStory(slug);
  if (!got) return { title: "이슈를 찾을 수 없습니다" };
  const { story } = got;
  return pageMeta({
    title: `${story.title} — 무슨 일이 있었나`,
    description: story.blurb,
    path: `/big/${slug}`,
    type: "article",
    kicker: "큰 이슈",
    publishedTime: story.started_at || undefined,
    modifiedTime: story.updated_at,
  });
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const got = await getBigStory(slug);
  if (!got) notFound();
  const { story, summary } = got;
  const url = `https://drinkplace.kr/big/${slug}`;

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "술자리", url: "https://drinkplace.kr" },
          { name: "큰 이슈", url: "https://drinkplace.kr/big" },
          { name: story.title, url },
        ]}
      />
      <ArticleJsonLd
        title={story.title}
        description={story.blurb}
        datePublished={story.started_at || story.updated_at || ""}
        dateModified={story.updated_at}
        url={url}
        image={ogImageUrl(`${story.title} — 무슨 일이 있었나`, "큰 이슈")}
        section={summary.category}
        about={[]}
        citations={story.flow.days
          .flatMap((d) => d.beats.flatMap((b) => b.articles))
          .filter((a) => a.source_url)
          .slice(0, 20)
          .map((a) => ({ title: a.title, url: a.source_url!, publisher: a.source_name, date: a.published_at || undefined }))}
      />
      <BigStoryPage story={story} category={summary.category} evidence={evidenceLine(summary.evidence)} />
    </>
  );
}
