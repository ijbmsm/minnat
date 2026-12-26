import { ALL_ILJU } from "@/lib/saju/ilju";
import { intlSitemapEntries, koAlternates } from "@/lib/saju/intl/sitemap";
import type { MetadataRoute } from "next";
import { getPoliticians, getPresidents } from "@/lib/data";
import { listStories } from "@/lib/stories";
import { listBigStories } from "@/lib/big-stories";
import { listRadarIssues } from "@/lib/radar";
import { createPublicClient } from "@/lib/supabase/public";
import { canonicalMap } from "@/lib/duplicates";
import { isGoogleThin } from "@/lib/index-policy";
import { SAMJAE_PATH, TTI, ttiPagePath } from "@/lib/saju/zodiac-year";
import { memoTTL } from "@/lib/memo-ttl";

const SITEMAP_LEAD_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * 사이트맵용 이슈 목록 — id·created_at 만, 1000행씩 끊어서 전부.
 * getIssues() 를 쓰면 PostgREST 기본 상한(1000행)에 걸려 3천여 건 중 1000건만 들어갔다 (2026-11-02).
 */
type IssueStamp = {
  id: string;
  created_at: string;
  actor_name: string | null;
  title: string | null;
  summary: string | null;
  category: string | null;
};

async function allIssueStamps(): Promise<IssueStamp[]> {
  const supabase = createPublicClient();
  const PAGE = 1000;
  const out: IssueStamp[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("issues")
      .select("id, created_at, actor_name, title, summary, category")
      .order("created_at", { ascending: false })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < PAGE) return out;
  }
}

/**
 * 사건 추적에 묶인 이슈 id — 이런 기사는 오래돼도 색인한다 (lib/index-policy)
 *
 * 기사 페이지(getStoryForIssue)와 같은 기준이어야 한다: 연결이 살아 있고(hidden=false) 사안도 내려가지 않은 것만.
 * 내려간 사안에만 묶인 기사까지 넣었더니, 페이지는 구글에 noindex 인데 sitemap.xml 에는 실려
 * 서치 콘솔이 "제출된 사이트맵의 페이지가 noindex 로 제외됨"을 알렸다 (2026-12-17, 244건).
 */
async function issueIdsInStories(): Promise<Set<string>> {
  const supabase = createPublicClient();
  const PAGE = 1000;
  const visible = new Set<string>();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("storylines")
      .select("id")
      .eq("hidden", false)
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw error;
    for (const r of data ?? []) visible.add(r.id as string);
    if (!data || data.length < PAGE) break;
  }
  const out = new Set<string>();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("storyline_articles")
      .select("issue_id, storyline_id")
      .eq("hidden", false)
      .not("issue_id", "is", null)
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw error;
    for (const r of data ?? []) if (visible.has(r.storyline_id as string)) out.add(r.issue_id as string);
    if (!data || data.length < PAGE) return out;
  }
}

/**
 * 사이트맵 항목을 두 묶음으로 나눠 돌려준다.
 * - core: 첫 화면·목록·사안·정치인·사주 같은 착지 페이지 (수백 개)
 * - issues: 개별 이슈 기사 (수천 개)
 * sitemap.xml 은 둘 다, sitemap-core.xml 은 core 만 싣는다. 서치 콘솔에서 core 를 따로 제출하면
 * "중요한 페이지가 색인되는지"를 이슈 수천 건과 섞지 않고 볼 수 있다 (2026-12-14: 3,855건이 '발견됨 - 색인 안 됨',
 * /politicians 목록조차 한 번도 크롤링되지 않음).
 */
type SitemapParts = { core: MetadataRoute.Sitemap; issues: MetadataRoute.Sitemap };

/**
 * 사이트맵 한 벌을 만드는 데 기사 전체(약 4MB)를 읽는다. sitemap.xml 과 sitemap-core.xml 이 따로 부르고,
 * 배포(미리보기 포함)마다 빌드에서도 만들어 하루 100번 넘게 읽었다 (2026-12-23 Supabase 전송량 초과).
 * - 한 서버 인스턴스 안에서는 1시간에 한 번만 만든다 (두 사이트맵이 같은 결과를 나눠 쓴다)
 * - 미리보기 배포는 구글이 읽지 않으니 기사 목록을 읽지 않는다
 * DB 조회가 실패한 결과는 저장하지 않는다 — 정적 페이지만 든 사이트맵이 1시간 굳지 않게.
 */
const SITEMAP_TTL_MS = 60 * 60 * 1000;
let lastDegraded: SitemapParts | null = null;
const sitemapMemo = memoTTL<SitemapParts>(async () => {
  const r = await buildSitemapPartsOnce();
  if (r.ok) return r.parts;
  lastDegraded = r.parts;
  return null;
}, SITEMAP_TTL_MS);

export async function buildSitemapParts(): Promise<SitemapParts> {
  return (await sitemapMemo()) ?? lastDegraded ?? { core: [], issues: [] };
}

async function buildSitemapPartsOnce(): Promise<{ parts: SitemapParts; ok: boolean }> {
  const baseUrl = "https://drinkplace.kr";
  const preview = process.env.VERCEL_ENV === "preview";

  let issues: IssueStamp[] = [];
  let presidents: Awaited<ReturnType<typeof getPresidents>> = [];
  let politicians: Awaited<ReturnType<typeof getPoliticians>> = [];
  let inStory = new Set<string>();
  let ok = true;

  try {
    [issues, presidents, politicians, inStory] = await Promise.all([
      preview ? Promise.resolve([] as IssueStamp[]) : allIssueStamps(),
      getPresidents(),
      getPoliticians(false),
      preview ? Promise.resolve(new Set<string>()) : issueIdsInStories().catch(() => new Set<string>()),
    ]);
  } catch (e) {
    ok = false;
    console.warn("sitemap: DB 조회 실패, 정적 페이지만 반환", e);
  }

  // 같은 소식을 여러 언론사가 쓴 이슈는 대표 한 건만 싣는다 (나머지 페이지는 canonical 로 대표를 가리킨다 — lib/duplicates)
  const roots = canonicalMap(issues);
  // 구글에서만 뺀 오래된 한 줄 요약 기사도 싣지 않는다 — 사이트맵에 noindex 페이지가 있으면 서치 콘솔이 경고한다
  // 구글은 사이트맵을 며칠 뒤에 읽고 그 뒤에 페이지를 가져간다. 29일째에 실린 기사가 31일째 크롤링되면
  // 그때는 noindex 라 같은 경고가 난다 — 사이트맵에서는 일주일 먼저 뺀다 (페이지 색인 기준은 그대로 30일).
  const now = Date.now() + SITEMAP_LEAD_MS;
  const issueUrls = issues
    .filter((issue) => roots.get(issue.id) === issue.id && !isGoogleThin(issue, inStory.has(issue.id), now))
    .map((issue) => ({
    url: `${baseUrl}/issues/${issue.id}`,
    lastModified: new Date(issue.created_at),
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  // 사안 페이지는 검색 유입의 실제 착지점이다 — 목록만 넣으면 개별 사안이 안 잡힌다
  const stories = await listStories();
  // listStories 는 실패하면 빈 배열이다 — 사안 없는 사이트맵을 1시간 저장하지 않게 실패로 친다
  if (stories.length === 0) ok = false;
  // 근거 기사가 없는 사안은 noindex 다 (stories/[slug]) — 사이트맵에도 넣지 않는다
  const storyUrls = stories.filter((s) => s.article_count > 0).map((s) => ({
    url: `${baseUrl}/stories/${s.slug}`,
    lastModified: s.updated_at ? new Date(s.updated_at) : undefined,
    changeFrequency: "weekly" as const,
    priority: 0.9,
  }));

  // 큰 이슈 (정치 아님)
  const bigStories = await listBigStories(200);
  const bigUrls = bigStories.map((s) => ({
    url: `${baseUrl}/big/${s.slug}`,
    lastModified: s.updated_at ? new Date(s.updated_at) : undefined,
    changeFrequency: "daily" as const,
    priority: 0.8,
  }));
  const bigStamps = bigStories.map((s) => s.updated_at).filter((t): t is string => !!t).sort();
  const latestBig = bigStamps.length ? new Date(bigStamps[bigStamps.length - 1]) : undefined;

  // 지금 뜨는 이슈 — 30분마다 바뀐다
  const radar = await listRadarIssues(100);
  const radarUrls = radar.map((i) => ({
    url: `${baseUrl}/now/${i.slug}`,
    lastModified: new Date(i.explained_at || i.updated_at),
    changeFrequency: "hourly" as const,
    priority: 0.8,
  }));
  const radarStamps = radar.map((i) => i.updated_at).sort();
  const latestRadar = radarStamps.length ? new Date(radarStamps[radarStamps.length - 1]) : undefined;

  // 정치인 페이지 — 사람 이름으로 묻는 검색·AI 질문의 착지점. 이슈 기록이 하나라도 있는 사람만 넣는다
  // (기록 없는 페이지는 politicians/[id] 에서 noindex). lastmod 는 그 사람 이슈 중 가장 최근 것.
  const lastIssueByActor = new Map<string, string>();
  for (const i of issues) {
    if (!i.actor_name) continue;
    const prev = lastIssueByActor.get(i.actor_name);
    if (!prev || i.created_at > prev) lastIssueByActor.set(i.actor_name, i.created_at);
  }
  const politicianUrls = politicians
    .filter((p) => lastIssueByActor.has(p.name))
    .map((p) => ({
      url: `${baseUrl}/politicians/${p.id}`,
      lastModified: new Date(lastIssueByActor.get(p.name)!),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }));

  const presidentUrls = presidents.map((p) => ({
    url: `${baseUrl}/politicians/presidents/${p.id}`,
    changeFrequency: "monthly" as const,
    priority: 0.8,
  }));

  // lastmod 는 실제로 바뀐 날짜만 준다. 매번 new Date() 를 주면 구글이 이 사이트의 lastmod 를 통째로 무시한다.
  // 목록 페이지는 가장 최근 항목 날짜, 내용이 고정인 페이지는 생략한다.
  const latestIssue = issues[0] ? new Date(issues[0].created_at) : undefined;
  // listStories 는 진행중·규모순 정렬이라 [0] 이 최신이 아니다 — 최댓값을 직접 구한다
  const storyStamps = stories.map((s) => s.updated_at).filter((t): t is string => !!t).sort();
  const latestStory = storyStamps.length ? new Date(storyStamps[storyStamps.length - 1]) : undefined;

  const core: MetadataRoute.Sitemap = [
    { url: baseUrl,                              lastModified: latestIssue, changeFrequency: "daily",   priority: 1.0 },
    { url: `${baseUrl}/saju`,                   changeFrequency: "daily",   priority: 0.9, alternates: koAlternates(baseUrl, "/saju") },
    // 사주 풀이 5종 — 검색 유입의 실제 착지 페이지다. /saju 만 넣으면 이 키워드들이 잡히지 않는다.
    { url: `${baseUrl}/saju/full`,              changeFrequency: "weekly",  priority: 0.9 },
    { url: `${baseUrl}/saju/today`,             changeFrequency: "daily",   priority: 0.9, alternates: koAlternates(baseUrl, "/saju/today") },
    { url: `${baseUrl}/saju/love`,              changeFrequency: "weekly",  priority: 0.9 },
    { url: `${baseUrl}/saju/career`,            changeFrequency: "weekly",  priority: 0.8 },
    { url: `${baseUrl}/saju/compat`,            changeFrequency: "weekly",  priority: 0.8 },
    // 무료 만세력 — "만세력" 검색의 착지 페이지. 오늘의 간지가 날마다 바뀐다
    { url: `${baseUrl}/saju/manse`,             changeFrequency: "daily",   priority: 0.8 },
    // 무료 만세력 API·MCP 문서 — 외부 서비스가 출처 링크를 남기는 곳
    { url: `${baseUrl}/developers`,             changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/saju/group`,             changeFrequency: "monthly", priority: 0.6, alternates: koAlternates(baseUrl, "/saju/group") },
    { url: `${baseUrl}/saju/2027`,              changeFrequency: "monthly", priority: 0.6 },
    // 2027 새해 운세 (유료, 1,000원) — 무료 열두 달 그래프가 입구, 샘플은 결제 전에 보는 전체 예시
    { url: `${baseUrl}/saju/2027/report`,       changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/saju/2027/report/sample`, changeFrequency: "monthly", priority: 0.5 },
    ...TTI.map((t) => ({ url: `${baseUrl}${ttiPagePath(2027, t.slug)}`, changeFrequency: "monthly" as const, priority: 0.6 })),
    { url: `${baseUrl}${SAMJAE_PATH(2027)}`, changeFrequency: "monthly", priority: 0.6 },
    // 세계 운세 — 서양 별자리·베딕·마야력·수비학, 다른 나라에서 태어났다면
    { url: `${baseUrl}/saju/world`,             changeFrequency: "monthly", priority: 0.6 },
    // 60갑자 일주 카드 — "갑자일주" 같은 검색어의 착지 페이지이자 공유 링크
    ...ALL_ILJU.map((p) => ({ url: `${baseUrl}/saju/ilju/${encodeURIComponent(p)}`, changeFrequency: "monthly" as const, priority: 0.6 })),
    // 영어·일본어 사주 (2026-12-21) — 해외에서 "korean saju", "韓国 四柱推命" 으로 들어오는 입구
    ...intlSitemapEntries(baseUrl),
    { url: `${baseUrl}/politics`,               lastModified: latestIssue, changeFrequency: "daily",   priority: 0.9 },
    { url: `${baseUrl}/issues`,                 lastModified: latestIssue, changeFrequency: "daily",   priority: 0.9 },
    { url: `${baseUrl}/stories`,                lastModified: latestStory, changeFrequency: "weekly",  priority: 0.9 },
    // 오늘의 정치 퀴즈 — 날마다 문제가 바뀐다
    { url: `${baseUrl}/politics/quiz`,         lastModified: latestStory, changeFrequency: "daily",   priority: 0.6 },
    { url: `${baseUrl}/stories/one-sided`,      lastModified: latestStory, changeFrequency: "daily",   priority: 0.6 },
    { url: `${baseUrl}/big`,                    lastModified: latestBig,   changeFrequency: "daily",   priority: 0.8 },
    { url: `${baseUrl}/now`,                    lastModified: latestRadar, changeFrequency: "hourly",  priority: 0.9 },
    { url: `${baseUrl}/politicians`,            changeFrequency: "weekly",  priority: 0.8 },
    { url: `${baseUrl}/politicians/presidents`, changeFrequency: "weekly",  priority: 0.8 },
    { url: `${baseUrl}/about`,                  changeFrequency: "monthly", priority: 0.7 },
    { url: `${baseUrl}/llms.txt`,               lastModified: latestStory, changeFrequency: "daily",   priority: 0.5 },
    ...storyUrls,
    ...bigUrls,
    ...radarUrls,
    ...politicianUrls,
    ...presidentUrls,
  ];
  return { parts: { core, issues: issueUrls }, ok };
}
