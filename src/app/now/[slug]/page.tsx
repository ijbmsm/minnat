import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import { Nav } from "@/components/nav";
import { ShareBar } from "@/components/share-bar";
import { ArticleJsonLd, BreadcrumbJsonLd } from "@/components/json-ld";
import { pageMeta, ogImageUrl, SITE_URL } from "@/lib/seo";
import { RadarPoll } from "@/components/radar-poll";
import { GlossaryProvider, GlossTextFirst } from "@/components/glossary";
import { glossaryForTexts } from "@/lib/glossary-data";
import { buildMatcher, segment } from "@/lib/glossary";
import { dayLabel, shortDate } from "@/lib/story-flow";
import {
  STATUS_LABEL,
  ago,
  freshQuotes,
  getRadarIssue,
  mergedTarget,
  kstClock,
  kstDay,
  kstTime,
  sourceLine,
  type RadarArticle,
  type RadarExplain,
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

/** 첫 문장 앞부분에 이미 "14일" 이 있으면 날짜 머리를 붙이지 않는다 */
function dateSaid(text: string, iso: string): boolean {
  const d = Number(kstDay(iso).slice(8, 10));
  return new RegExp(`(^|[^0-9])${d}일`).test(text.slice(0, 30));
}

/** 수집을 그만둔 게시판(AI 수집 거부) 이름은 예전 신호에 남아 있어도 보이지 않게 */
const DROPPED_BOARDS = new Set(["instiz", "theqoo", "dcbest", "인스티즈", "더쿠", "디시"]);

function Label({ children }: { children: React.ReactNode }) {
  return <p className="m-0 text-caption font-bold tracking-[0.06em] text-accent">{children}</p>;
}

/** 문장들을 한 문단으로 — 번호 없이 이어 읽히게. 한 곳만 보도한 문장은 그 자리에 작게 표시 */
function Prose({ items, className, firsts }: { items: RadarSentence[]; className: string; firsts?: Map<string, string[]> }) {
  return (
    <p className={`m-0 ${className}`}>
      {items.map((x, i) => (
        <span key={i}>
          {i > 0 && " "}
          <GlossTextFirst text={x.text} only={firsts?.get(x.text) ?? []} />
          {x.outlets === 1 && <span className="ml-1 text-meta font-normal text-fg-3">(한 곳 보도)</span>}
        </span>
      ))}
    </p>
  );
}

/** 문단 끝 근거 한 줄 — "매일경제 외 1곳 · 기사 2건" */
function Sources({ refs, byRef }: { refs: number[]; byRef: Map<number, RadarArticle> }) {
  const line = sourceLine(refs, byRef);
  if (!line) return null;
  return <p className="m-0 mt-2 text-meta text-fg-3">{line}</p>;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="section-title">{title}</h2>
      {children}
    </section>
  );
}

function Fold({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="group mt-4 rounded-xl border border-line bg-card">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3.5 text-small text-fg-2 [&::-webkit-details-marker]:hidden">
        <span className="flex-1">{title}</span>
        <span aria-hidden className="text-fg-3 transition-transform group-open:rotate-90">›</span>
      </summary>
      <div className="border-t border-line px-2 py-2">{children}</div>
    </details>
  );
}

/** 날짜별 흐름 — 사건 추적과 같은 모양: 날짜 머리, 줄마다 매체·시각, 누르면 원문 */
function Trail({ trail, byRef }: { trail: RadarExplain["trail"]; byRef: Map<number, RadarArticle> }) {
  const days: { day: string; rows: RadarExplain["trail"] }[] = [];
  for (const t of trail) {
    const day = kstDay(t.at);
    const last = days[days.length - 1];
    if (last?.day === day) last.rows.push(t);
    else days.push({ day, rows: [t] });
  }
  return (
    <ol className="m-0 list-none px-2 pb-1 pt-3">
      {days.map((d) => (
        <li key={d.day} className="relative pb-6 pl-6 last:pb-2">
          <span aria-hidden className="absolute bottom-0 left-[5px] top-[10px] w-px bg-line" />
          <span aria-hidden className="absolute left-0 top-[6px] h-[11px] w-[11px] rounded-full border-2 border-accent bg-canvas" />
          <p className="m-0 text-small font-bold tabular-nums text-accent">{dayLabel(d.day)}</p>
          <ul className="m-0 mt-1.5 flex list-none flex-col gap-1 p-0">
            {d.rows.map((t, i) => {
              const a = byRef.get(t.ref);
              const body = (
                <>
                  <span className="block text-body leading-[1.65] text-fg-2">{t.text}</span>
                  <span className="mt-0.5 block text-meta tabular-nums text-fg-3">
                    {a?.outlet ? `${a.outlet} · ` : ""}
                    {kstClock(t.at)}
                    {a && <span aria-hidden className="ml-1 text-fg-4">›</span>}
                  </span>
                </>
              );
              return (
                <li key={i}>
                  {a ? (
                    <a href={a.url} target="_blank" rel="noopener noreferrer nofollow" className="-ml-2 block rounded-lg px-2 py-2 hover:bg-raised">
                      {body}
                    </a>
                  ) : (
                    <div className="py-2">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ol>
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
  const boards = (s.board_names ?? []).filter((b) => !DROPPED_BOARDS.has(b));
  if (boards.length) rows.push(["커뮤니티", boards.join(", ")]);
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

function ArticleList({ articles }: { articles: RadarArticle[] }) {
  return (
    <ul className="m-0 flex list-none flex-col p-0">
      {articles.map((a) => (
        <li key={a.ref}>
          <a href={a.url} target="_blank" rel="noopener noreferrer nofollow" className="block rounded-lg px-2.5 py-2.5 hover:bg-raised">
            <span className="block text-small leading-[1.55] text-fg-2">{a.title}</span>
            <span className="mt-0.5 block text-meta tabular-nums text-fg-3">
              {a.outlet ? `${a.outlet} · ` : ""}
              {kstTime(a.published_at)}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const got = await getRadarIssue(slug);
  if (!got) {
    const to = await mergedTarget(slug);
    if (to) permanentRedirect(`/now/${to}`);
    notFound();
  }
  const { issue, articles } = got;
  const ex = issue.explain;
  const s = issue.signals ?? {};
  const headline = ex.headline || issue.title;
  const url = `${SITE_URL}/now/${slug}`;
  const byRef = new Map(articles.map((a) => [a.ref, a]));
  const cited = new Set([
    ...[...ex.what, ...ex.why, ...ex.next].flatMap((x) => x.cites),
    ...(ex.quotes ?? []).flatMap((q) => q.cites),
    ...ex.trail.map((t) => t.ref),
  ]);
  const quotes = freshQuotes(ex);
  const whatRefs = ex.what.flatMap((x) => x.cites);
  // 첫 문단 날짜 — 그 문단 근거 기사 가운데 가장 최근 보도일
  const ledeAt = whatRefs.map((r) => byRef.get(r)?.published_at).filter((x): x is string => !!x).sort().pop();
  const days = articles.map((a) => kstDay(a.published_at)).sort();
  const range = days.length
    ? days[0] === days[days.length - 1]
      ? shortDate(days[0])
      : `${shortDate(days[0])} – ${shortDate(days[days.length - 1])}`
    : "";
  const ordered = [...articles.filter((a) => cited.has(a.ref)), ...articles.filter((a) => !cited.has(a.ref))];
  const hasTrail = ex.trail.length > 0;
  const question = ex.question && ex.question.text && ex.question.choices?.length >= 2 ? ex.question : null;
  // 어려운 낱말 밑줄 — 기록·사안 화면과 같은 사전. 화면 위에서부터 낱말마다 처음 나온 곳에만 친다
  const glossTexts = [...ex.what, ...ex.next, ...ex.why].map((x) => x.text);
  const glossary = await glossaryForTexts(glossTexts).catch(() => []);
  const firsts = new Map<string, string[]>();
  if (glossary.length > 0) {
    const matcher = buildMatcher(glossary);
    const used = new Set<string>();
    for (const t of glossTexts) {
      firsts.set(t, segment(t, matcher, used).flatMap((x) => (x.term ? [x.term] : [])));
    }
  }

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
      <GlossaryProvider glossary={glossary}>
      <main className="min-h-screen bg-canvas px-5 pb-28 text-fg">
        {/* PC(lg 이상)에서 날짜별 흐름이 있으면 오른쪽 칸에 붙여 따라오게 한다 (2026-12-17).
            칸이 화면 높이를 넘으면 칸 안에서 따로 스크롤된다. 휴대폰은 예전처럼 본문 안에 접혀 있다. */}
        <div
          className={`mx-auto w-full max-w-[680px] pt-28 ${
            hasTrail ? "lg:grid lg:max-w-[1120px] lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-x-12 xl:grid-cols-[minmax(0,680px)_400px] xl:justify-between" : ""
          }`}
        >
        <article className="min-w-0">
          <div>
            <Link href="/now" className="text-meta text-fg-3 transition-colors hover:text-white">
              ← 지금 뜨는 이슈
            </Link>
          </div>

          <header className="pt-6">
            <p className="m-0 flex items-center gap-2 text-meta text-fg-3">
              <span
                aria-hidden
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: issue.status === "rising" ? "var(--accent)" : "var(--fg-3)" }}
              />
              {STATUS_LABEL[issue.status]} · {issue.section}
            </p>
            <h1
              className="m-0 mt-3 font-extrabold leading-[1.3] tracking-[-0.03em] text-fg"
              style={{ fontSize: "clamp(26px, 6.4vw, 36px)" }}
            >
              {headline}
            </h1>
            <p className="m-0 mt-3 text-meta tabular-nums text-fg-3">
              {range && <>{range} · </>}기사 {s.articles ?? articles.length}건 · 언론사 {s.outlets ?? 0}곳
            </p>
            <div className="mt-4">
              <ShareBar url={url} title={headline} text={ex.summary} />
            </div>
          </header>

          {/* 핵심 — 가장 새로운 전개부터, 그다음 주요 발언.
              이름은 2026-12-21 사용자 의견("무슨 일·다음은·어떻게 여기까지 왔나가 어색해")으로 뉴스 앱에서 쓰는 짧은 말로 바꿨다 */}
          {ex.what.length > 0 && (
            <section className="mt-8 rounded-2xl border border-line bg-card px-5 py-5">
              <Label>핵심</Label>
              <p className="m-0 mt-1.5 text-lead font-semibold leading-[1.6] tracking-[-0.01em] text-white">
                {ledeAt && !dateSaid(ex.what[0]?.text ?? "", ledeAt) && <span className="mr-1.5 text-accent">{dayLabel(kstDay(ledeAt)).replace(/ \(.\)$/, "")}</span>}
                {ex.what.map((x, i) => (
                  <span key={i}>
                    {i > 0 && " "}
                    <GlossTextFirst text={x.text} only={firsts.get(x.text) ?? []} />
                    {x.outlets === 1 && <span className="ml-1 text-meta font-normal text-fg-3">(한 곳 보도)</span>}
                  </span>
                ))}
              </p>
              <Sources refs={whatRefs} byRef={byRef} />

              {quotes.length > 0 && (
                <div className="mt-5">
                  <Label>주요 발언</Label>
                  <ul className="m-0 mt-2 flex list-none flex-col gap-3 p-0">
                    {quotes.map((q, i) => (
                      <li key={i} className="rounded-xl bg-card px-4 py-3">
                        <p className="m-0 text-body leading-[1.7] text-white">“{q.quote}”</p>
                        <p className="m-0 mt-1 text-meta text-fg-3">
                          <span className="font-semibold text-fg-2">{q.speaker}</span>
                          {q.context && <> · {q.context}</>}
                          {sourceLine(q.cites, byRef) && <> · {sourceLine(q.cites, byRef)}</>}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {ex.next.length > 0 && (
                <div className="mt-5 border-t border-line pt-4">
                  <Label>앞으로</Label>
                  <Prose items={ex.next} firsts={firsts} className="mt-1.5 text-body leading-[1.75] text-fg-2" />
                </div>
              )}
            </section>
          )}

          {/* 배경 — 배경과 경과를 한 문단으로, 날짜별 줄은 접어 둔다 */}
          {(ex.why.length > 0 || ex.trail.length > 0) && (
            <Section title="배경">
              {ex.why.length > 0 && (
                <>
                  <Prose items={ex.why} firsts={firsts} className="mt-3 text-body leading-[1.85] text-fg" />
                  <Sources refs={ex.why.flatMap((x) => x.cites)} byRef={byRef} />
                </>
              )}
              {hasTrail && (
                <div className="lg:hidden">
                  <Fold title={`날짜별로 보기 · ${ex.trail.length}줄`}>
                    <Trail trail={ex.trail} byRef={byRef} />
                  </Fold>
                </div>
              )}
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

          {question && issue.id && <RadarPoll issueId={issue.id} question={question.text} choices={question.choices} />}

          <Section title="어디서 얼마나 퍼졌나">
            {s.spread && s.spread.length > 0 && (
              <p className="m-0 mt-3 text-meta leading-[1.8] text-fg-2">
                {s.spread.filter((x) => !DROPPED_BOARDS.has(x.source)).map((x, i) => (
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
                      사안: {issue.related.story.title}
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

          {ordered.length > 0 && (
            <div className="mt-12">
              <Fold title={`근거 기사 ${ordered.length}건`}>
                <ArticleList articles={ordered} />
              </Fold>
            </div>
          )}

          <p className="mt-12 border-t border-line pt-5 text-caption leading-[1.8] text-fg-3">
            기사 제목과 요약만 보고 AI가 쓴 뒤, 문장마다 근거 기사와 맞춰 보고 맞지 않는 문장은 지웠습니다
            {ex.checked && ex.checked.dropped > 0 ? ` (이번에 ${ex.checked.dropped}문장 지움)` : ""}. 인용은 기사에 그대로
            실린 말만 옮깁니다. 기사가 늘면 다시 씁니다{issue.explained_at ? ` · 마지막 정리 ${ago(issue.explained_at)}` : ""}.
          </p>
          <div className="mt-6">
            <ShareBar url={url} title={headline} text={ex.summary} />
          </div>
        </article>

        {hasTrail && (
          <aside
            aria-label="날짜별 흐름"
            className="hidden lg:sticky lg:top-[73px] lg:flex lg:max-h-[calc(100dvh_-_93px)] lg:flex-col lg:self-start"
          >
            <h2 className="section-title">날짜별 흐름</h2>
            <p className="m-0 mt-1 text-meta text-fg-3">{ex.trail.length}줄 · 누르면 기사 원문으로 갑니다.</p>
            <div className="story-rail-scroll -mr-3 mt-2 min-h-0 flex-1 overflow-y-auto pb-10 pr-3">
              <Trail trail={ex.trail} byRef={byRef} />
            </div>
          </aside>
        )}
        </div>
      </main>
      </GlossaryProvider>
    </>
  );
}
