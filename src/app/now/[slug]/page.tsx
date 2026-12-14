import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Nav } from "@/components/nav";
import { ShareBar } from "@/components/share-bar";
import { ArticleJsonLd, BreadcrumbJsonLd } from "@/components/json-ld";
import { pageMeta, ogImageUrl, SITE_URL } from "@/lib/seo";
import {
  STATUS_LABEL,
  ago,
  getRadarIssue,
  kstTime,
  type RadarArticle,
  type RadarHour,
  type RadarSentence,
  type RadarSignals,
} from "@/lib/radar";

interface Props {
  params: Promise<{ slug: string }>;
}

export const revalidate = 120;

export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const got = await getRadarIssue(slug);
  if (!got) return { title: "이슈를 찾을 수 없습니다" };
  const { issue } = got;
  const headline = issue.explain.headline || issue.title;
  return pageMeta({
    title: `${headline} — 무슨 일이고 왜 화제인가`,
    description: issue.explain.summary || issue.explain.what.map((s) => s.text).join(" ").slice(0, 150),
    path: `/now/${slug}`,
    type: "article",
    kicker: "지금 뜨는 이슈",
    publishedTime: issue.first_seen_at,
    modifiedTime: issue.explained_at || issue.updated_at,
  });
}

function Cites({ cites }: { cites: number[] }) {
  return (
    <>
      {cites.map((c) => (
        <a
          key={c}
          href={`#a${c}`}
          className="ml-0.5 align-super text-[11px] font-semibold tabular-nums text-fg-3 no-underline hover:text-white"
          aria-label={`근거 기사 ${c}`}
        >
          [{c}]
        </a>
      ))}
    </>
  );
}

function Sentences({ items }: { items: RadarSentence[] }) {
  return (
    <div className="mt-3 flex flex-col gap-2.5">
      {items.map((s, i) => (
        <p key={i} className="m-0 text-body leading-[1.85] text-fg [text-wrap:pretty]">
          {s.text}
          <Cites cites={s.cites} />
          {s.outlets === 1 && (
            <span className="ml-1.5 rounded border border-line px-1 py-px align-middle text-[11px] text-fg-3">
              한 곳 보도
            </span>
          )}
        </p>
      ))}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="m-0 text-[19px] font-bold tracking-[-0.02em] text-white">{title}</h2>
      {children}
    </section>
  );
}

const KIND_LABEL = { news: "뉴스", community: "커뮤니티", trend: "구글 트렌드" } as const;

function SpreadChart({ hours }: { hours: RadarHour[] }) {
  const tot = hours.map((h) => h.news + h.community + h.trend);
  const max = Math.max(1, ...tot);
  const hourOf = (h: string) => `${Number(h.slice(11, 13))}시`;
  return (
    <figure className="m-0 mt-4">
      <div className="flex h-24 items-end gap-[3px]" role="img" aria-label="최근 24시간 시간대별 언급 수">
        {hours.map((h, i) => (
          <div key={h.h} className="flex flex-1 flex-col-reverse overflow-hidden rounded-sm" style={{ height: `${(tot[i] / max) * 100}%` }}>
            <div style={{ flex: h.news, backgroundColor: "var(--fg-3)" }} />
            <div style={{ flex: h.community, backgroundColor: "var(--accent)" }} />
            <div style={{ flex: h.trend, backgroundColor: "var(--fg-2)" }} />
          </div>
        ))}
      </div>
      <figcaption className="mt-2 flex justify-between text-caption text-fg-3">
        <span>{hourOf(hours[0].h)}</span>
        <span className="flex gap-3">
          <span><span className="mr-1 inline-block h-2 w-2 rounded-sm" style={{ backgroundColor: "var(--fg-3)" }} />뉴스</span>
          <span><span className="mr-1 inline-block h-2 w-2 rounded-sm" style={{ backgroundColor: "var(--accent)" }} />커뮤니티</span>
          <span><span className="mr-1 inline-block h-2 w-2 rounded-sm" style={{ backgroundColor: "var(--fg-2)" }} />트렌드</span>
        </span>
        <span>{hourOf(hours[hours.length - 1].h)}</span>
      </figcaption>
    </figure>
  );
}

function SignalFacts({ s }: { s: RadarSignals }) {
  const rows: [string, string][] = [];
  if (s.articles) rows.push(["기사", `48시간 ${s.articles}건, 언론사 ${s.outlets ?? 0}곳`]);
  if (s.board_names?.length) rows.push(["커뮤니티", s.board_names.join(", ")]);
  if (s.trend) rows.push(["구글 트렌드", `'${s.trend.keyword}' 검색 ${s.trend.traffic.toLocaleString()}회 이상`]);
  if (s.wiki) rows.push(["위키백과", `'${s.wiki.title}' 어제 ${s.wiki.views.toLocaleString()}회 조회`]);
  if (!rows.length) return null;
  return (
    <dl className="m-0 mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-meta">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-fg-3">{k}</dt>
          <dd className="m-0 text-fg-2">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function ArticleItem({ a }: { a: RadarArticle }) {
  return (
    <li id={`a${a.ref}`} className="scroll-mt-20 text-meta leading-[1.6]">
      <span className="mr-1.5 tabular-nums text-fg-3">[{a.ref}]</span>
      <a href={a.url} target="_blank" rel="noopener noreferrer nofollow" className="text-fg-2 hover:text-white">
        {a.title}
      </a>
      <span className="ml-1.5 text-fg-3">
        {a.outlet ? `${a.outlet} · ` : ""}
        {kstTime(a.published_at)}
      </span>
    </li>
  );
}

/** 본문에 인용된 기사를 먼저, 나머지는 접어 둔다 — 휴대폰에서 목록이 화면 여러 장을 차지했다 */
function ArticleList({ articles, cited }: { articles: RadarArticle[]; cited: Set<number> }) {
  const main = articles.filter((a) => cited.has(a.ref));
  const rest = articles.filter((a) => !cited.has(a.ref));
  return (
    <>
      <ol className="m-0 mt-4 flex list-none flex-col gap-2 p-0">
        {main.map((a) => (
          <ArticleItem key={a.ref} a={a} />
        ))}
      </ol>
      {rest.length > 0 && (
        <details className="mt-3">
          <summary className="cursor-pointer text-meta text-fg-3 hover:text-white">같은 일을 다룬 기사 {rest.length}건 더 보기</summary>
          <ol className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
            {rest.map((a) => (
              <ArticleItem key={a.ref} a={a} />
            ))}
          </ol>
        </details>
      )}
    </>
  );
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const got = await getRadarIssue(slug);
  if (!got) notFound();
  const { issue, articles } = got;
  const ex = issue.explain;
  const s = issue.signals ?? {};
  const headline = ex.headline || issue.title;
  const url = `${SITE_URL}/now/${slug}`;
  const byRef = new Map(articles.map((a) => [a.ref, a]));
  const cited = new Set([
    ...[...ex.what, ...ex.why, ...ex.next].flatMap((x) => x.cites),
    ...ex.trail.map((t) => t.ref),
  ]);

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "술자리", url: SITE_URL },
          { name: "지금 뜨는 이슈", url: `${SITE_URL}/now` },
          { name: headline, url },
        ]}
      />
      <ArticleJsonLd
        title={headline}
        description={ex.summary}
        datePublished={issue.first_seen_at}
        dateModified={issue.explained_at || issue.updated_at}
        url={url}
        image={ogImageUrl(`${headline} — 무슨 일이고 왜 화제인가`, "지금 뜨는 이슈")}
        section={issue.section}
        about={[]}
        citations={articles.slice(0, 20).map((a) => ({
          title: a.title,
          url: a.url,
          publisher: a.outlet ?? undefined,
          date: a.published_at,
        }))}
      />
      <Nav />
      <main className="min-h-screen bg-canvas px-5 pb-28 text-fg">
        <article className="mx-auto w-full max-w-[680px] pt-24">
          <Link href="/now" className="text-meta text-fg-3 hover:text-white">
            ← 지금 뜨는 이슈
          </Link>
          <div className="mt-5 flex flex-wrap items-center gap-2.5 text-meta">
            <span className="inline-flex items-center gap-1.5 text-fg-2">
              <span
                aria-hidden
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: issue.status === "rising" ? "var(--accent)" : "var(--fg-3)" }}
              />
              {STATUS_LABEL[issue.status]}
            </span>
            <span className="text-fg-4">·</span>
            <span className="text-fg-3">{issue.section}</span>
            <span className="text-fg-4">·</span>
            <span className="text-fg-3">처음 잡힘 {kstTime(issue.first_seen_at)}</span>
          </div>
          <h1 className="m-0 mt-3 text-[28px] font-extrabold leading-[1.3] tracking-[-0.025em] text-white [text-wrap:pretty]">
            {headline}
          </h1>
          {ex.summary && <p className="m-0 mt-3 text-body leading-[1.8] text-fg-2 [text-wrap:pretty]">{ex.summary}</p>}
          <div className="mt-5">
            <ShareBar url={url} title={headline} text={ex.summary} />
          </div>

          {ex.what.length > 0 && (
            <Section title="무슨 일인가">
              <Sentences items={ex.what} />
            </Section>
          )}

          {(ex.why.length > 0 || ex.trail.length > 0) && (
            <Section title="어떻게 시작됐나">
              {ex.why.length > 0 && <Sentences items={ex.why} />}
              {ex.trail.length > 0 && (
                <ol className="m-0 mt-5 flex list-none flex-col gap-0 border-l border-line p-0 pl-5">
                  {ex.trail.map((t, i) => (
                    <li key={i} className="relative pb-4 last:pb-0">
                      <span aria-hidden className="absolute -left-[23.5px] top-[7px] h-2 w-2 rounded-full bg-fg-3" />
                      <p className="m-0 text-caption tabular-nums text-fg-3">
                        {kstTime(t.at)}
                        {byRef.get(t.ref)?.outlet ? ` · ${byRef.get(t.ref)!.outlet}` : ""}
                      </p>
                      <p className="m-0 mt-0.5 text-body leading-[1.7] text-fg-2">
                        {t.text}
                        <Cites cites={[t.ref]} />
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </Section>
          )}

          {ex.next.length > 0 && (
            <Section title="다음은">
              <Sentences items={ex.next} />
            </Section>
          )}

          {ex.unclear.length > 0 && (
            <Section title="아직 확인되지 않은 것">
              <ul className="m-0 mt-3 flex list-disc flex-col gap-1.5 pl-5 text-body leading-[1.75] text-fg-2">
                {ex.unclear.map((u, i) => (
                  <li key={i}>{u}</li>
                ))}
              </ul>
            </Section>
          )}

          <Section title="어디서 얼마나 퍼졌나">
            {s.spread && s.spread.length > 0 && (
              <p className="m-0 mt-3 text-meta leading-[1.8] text-fg-2">
                {s.spread.map((x, i) => (
                  <span key={i}>
                    {i > 0 && <span className="text-fg-4"> → </span>}
                    {KIND_LABEL[x.kind]}({x.source}) {kstTime(x.at)}
                  </span>
                ))}
              </p>
            )}
            {s.hourly && s.hourly.some((h) => h.news + h.community + h.trend > 0) && <SpreadChart hours={s.hourly} />}
            <SignalFacts s={s} />
          </Section>

          {issue.related && (issue.related.story || issue.related.big) && (
            <Section title="이어서 보기">
              <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0 text-body">
                {issue.related.story && (
                  <li>
                    <Link href={`/stories/${issue.related.story.slug}`} className="text-fg-2 underline decoration-line-strong underline-offset-4 hover:text-white">
                      사건 추적: {issue.related.story.title}
                    </Link>
                  </li>
                )}
                {issue.related.big && (
                  <li>
                    <Link href={`/big/${issue.related.big.slug}`} className="text-fg-2 underline decoration-line-strong underline-offset-4 hover:text-white">
                      큰 이슈: {issue.related.big.title}
                    </Link>
                  </li>
                )}
              </ul>
            </Section>
          )}

          {articles.length > 0 && (
            <Section title={`근거 기사 ${articles.length}건`}>
              <ArticleList articles={articles} cited={cited} />
            </Section>
          )}

          <p className="mt-12 border-t border-line pt-5 text-caption leading-[1.8] text-fg-3 [text-wrap:pretty]">
            이 정리는 위 기사의 제목과 요약만 보고 AI가 쓴 뒤, 문장마다 근거 기사와 맞춰 보고 맞지 않는 문장을 지운
            것입니다
            {ex.checked && ex.checked.dropped > 0 ? ` (이번에 ${ex.checked.dropped}문장 지움)` : ""}. 기사가 늘면 다시
            씁니다. 마지막 정리 {issue.explained_at ? ago(issue.explained_at) : ""}. 커뮤니티는 게시판 이름과 글 수만 셉니다.
          </p>
          <div className="mt-6">
            <ShareBar url={url} title={headline} text={ex.summary} />
          </div>
        </article>
      </main>
    </>
  );
}
