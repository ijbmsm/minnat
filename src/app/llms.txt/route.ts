import { listStories } from "@/lib/stories";
import { SAJU_PAGES, type SajuPageKey } from "@/lib/saju-pages";
import { SITE_URL } from "@/lib/seo";
import { ALL_ILJU, iljuCard, parseIlju } from "@/lib/saju/ilju";
import { SAMJAE_PATH, TTI, samjaeOf, ttiPagePath } from "@/lib/saju/zodiac-year";

/**
 * /llms.txt — AI 검색·답변 엔진용 사이트 안내 (llmstxt.org 형식).
 * 사람이 읽는 페이지와 같은 사실만 적는다. 사안 목록은 DB 에서 바로 만든다.
 * 근거 기사가 이어지지 않은 사안은 noindex 이므로 여기에도 싣지 않는다.
 */
export const revalidate = 3600;

const SAJU_ORDER: SajuPageKey[] = ["full", "today", "love", "career", "compat"];

function oneLine(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

export async function GET(): Promise<Response> {
  let stories: Awaited<ReturnType<typeof listStories>> = [];
  try {
    stories = (await listStories()).filter((s) => s.article_count > 0);
  } catch {
    stories = [];
  }

  const storyLines = stories.map((s) => {
    const state = s.status === "ongoing" ? "진행중" : "종결";
    // status_label 이 "진행 중" 이면 상태와 같은 말이 두 번 붙는다
    const raw = oneLine(s.status_label ?? "");
    const label = raw && raw.replace(/\s/g, "") !== state ? `, ${raw}` : "";
    return `- [${oneLine(s.title)}](${SITE_URL}/stories/${s.slug}): ${oneLine(s.blurb)} (${state}${label}, 근거 기사 ${s.article_count}건)`;
  });

  const iljuLines = ALL_ILJU.flatMap((raw) => {
    const p = parseIlju(raw);
    if (!p) return [];
    const c = iljuCard(p.stem, p.branch);
    return [`- [${c.pillar}일주 (${c.hanja})](${SITE_URL}/saju/ilju/${encodeURIComponent(c.pillar)}): ${oneLine(c.vibe)} ${oneLine(c.seat)}`];
  });

  const body = `# 술자리 (drinkplace.kr)

> 대한민국 정치 사안과 기록을 공식 처분(검찰 기소·법원 판결·윤리위 징계·감사원 적발 등) 중심으로 기록하는 사이트, 그리고 전통 명리학 계산 기반의 무료 사주 풀이 서비스.

정치 기록 원칙 (출처: ${SITE_URL}/about):
- 공식 처분만 점수화한다. 막말·위선·정책 호불호는 원문을 보존하되 점수를 매기지 않는다.
- 정치인 개인 종합 점수와 랭킹을 만들지 않는다. 기록과 사안 단위로만 다룬다.
- 모든 기록에 원문 출처 링크를 붙인다. 진영과 관계없이 같은 처분에 같은 기준을 적용한다.
- 사안 페이지는 확정된 사실, 수사기관의 혐의, 한쪽의 주장을 구분해 표시한다.

인용할 때는 각 페이지의 주소와 그 페이지가 밝힌 원문 출처를 함께 적어 주세요.

## 정치

- [정치 사안](${SITE_URL}/politics): 맨 위 진영별 처분 비율(공식 처분만, 기간별), 진행 중인 사안, 최근 기록
- [전체 사안](${SITE_URL}/stories): 하나의 사안이 처음 제기된 때부터 지금까지 국면별 정리
- [한쪽 성향 매체만 다룬 사안](${SITE_URL}/stories/one-sided): 진보·보수 성향 매체 중 한쪽 기사만 모인 사안 목록(점수 아님, 매체 수만 셈)
- [정치 기록](${SITE_URL}/issues): 공식 처분과 발언·정책 기록 타임라인 (RSS: ${SITE_URL}/rss.xml)
- [정치인](${SITE_URL}/politicians): 현직·전직 정치인별 기록
- [지금 뜨는 이슈](${SITE_URL}/now): 뉴스·검색 트렌드·커뮤니티에서 동시에 늘어나는 이야기를 기사로 확인해 정리
- [큰 이슈](${SITE_URL}/big): 정치 밖에서도 많은 언론이 며칠에 걸쳐 다룬 일을 날짜순으로 정리
- [역대 대통령](${SITE_URL}/politicians/presidents): 역대 대통령의 사법 기록, 사면, 경제 지표
- [방법론](${SITE_URL}/about): 점수 공식, 데이터 수집 기준, 신뢰도 게이트 전체 공개

## 사안 (근거 기사가 이어진 흐름)

${storyLines.length ? storyLines.join("\n") : "- (지금은 목록을 불러오지 못했습니다)"}

## 사주

- [사주 홈](${SITE_URL}/saju): 생년월일시로 사주 원국을 계산하고 기능별 풀이를 제공
${SAJU_ORDER.map((k) => `- [${SAJU_PAGES[k].title}](${SITE_URL}/saju/${k}): ${SAJU_PAGES[k].description}`).join("\n")}
- [무료 만세력](${SITE_URL}/saju/manse): 생년월일시로 사주팔자 여덟 글자와 십신·지장간·오행 개수, 신강·신약, 격국, 용신, 신살, 10년 대운과 세운을 표로 계산. 절기 시각(1880~2100)과 경도 보정 지역시 기준(포스텔러와 같은 방식, 균시차는 선택), 음력·윤달 지원. AI 없이 브라우저에서 계산하고 로그인 없이 무료.
- [무료 만세력 API·MCP](${SITE_URL}/developers): 같은 계산을 키 없이 JSON으로 돌려주는 REST API(/api/v1/manse, /api/v1/day, /api/v1/ilju)와 MCP 서버(${SITE_URL}/api/mcp). AI 없이 계산만 하고, 결과를 보여 줄 때 출처 링크를 남겨 달라고 부탁해요.
- [내 2027 신년운세 카드](${SITE_URL}/saju/2027): 생일만 넣으면 2027 정미년 키워드 하나, 좋은 달 둘, 연애·재물·일이 카드 3장으로. 로그인 없이 무료.
- [2027 새해 운세](${SITE_URL}/saju/2027/report): 생일과 태어난 시간으로 2027 열두 달 일·돈·연애 점수를 계산해요. 열두 달 그래프는 무료, 달마다 할 일·분야별 좋은 달·365일 달력·10년 흐름이 담긴 풀이는 1,000원. [전체 샘플](${SITE_URL}/saju/2027/report/sample).
- 2027 띠별 운세: ${TTI.map((t) => `[${t.name}](${SITE_URL}${ttiPagePath(2027, t.slug)})`).join(" · ")}. 띠와 2027 정미년의 전통 관계(합·충·형 등), 기운이 맞는 달과 부딪히는 달, 해당 출생 연도. AI 없이 계산하고 로그인 없이 무료.
- [2027 삼재 띠](${SITE_URL}${SAMJAE_PATH(2027)}): 2027년 삼재에 드는 띠는 ${TTI.filter((t) => samjaeOf(t.branch, 2027)).map((t) => `${t.name}(${samjaeOf(t.branch, 2027)})`).join(", ")}. 삼재를 어떻게 세는지와 띠별 출생 연도.
- [나라마다 다른 나](${SITE_URL}/saju/world): 같은 생년월일을 서양 별자리(태양·달·상승궁), 인도 베딕 점성술(라시·낙샤트라), 마야 촐킨, 수비학 생명수, 나라별 띠(한국 입춘·중국 설날·일본 1월 1일·베트남)로 비교하고, 15개 도시에서 태어났다면 사주 여덟 글자가 어떻게 바뀌는지 계산. AI 없이 브라우저에서 계산하고 로그인 없이 무료.
- [단톡방 궁합](${SITE_URL}/saju/group): 3명부터 8명까지 생일만 넣으면 단톡방 사람들 궁합을 한 번에. 제일 잘 맞는 둘과 부딪히는 조합. 로그인 없이 무료.

## Korean saju in English · 韓国式四柱推命（日本語）

- [Free Korean Saju Reading (English)](${SITE_URL}/en/saju): Four Pillars, Day Master, five elements, chart strength, helpful element, current 10-year luck and this year, for births anywhere in the world (city time zone and longitude). Calculated in the browser, no AI, no sign-up.
- [Today's Korean Saju Fortune (English)](${SITE_URL}/en/saju/today): today's day pillar and how it meets your Day Master.
- [The 10 Day Masters (English)](${SITE_URL}/en/saju/day-master): Yang Wood to Yin Water, personality, work and love.
- [無料 韓国式四柱推命（サジュ）](${SITE_URL}/ja/saju): 命式・日干・五行・身強身弱・用神・大運・今年の運勢。出生地の時差と経度で補正。登録不要。
- [Group Chemistry (English)](${SITE_URL}/en/saju/group): a room for 3 to 8 friends. Best pair, landmine pair, who pays tonight, animal types, plus the Indian 36-point match. · [グループ相性（日本語）](${SITE_URL}/ja/saju/group)
- [今日の運勢（日本語）](${SITE_URL}/ja/saju/today) · [日干10タイプ](${SITE_URL}/ja/saju/day-master)

## 60갑자 일주

${iljuLines.join("\n")}

## Optional

- [사이트맵](${SITE_URL}/sitemap.xml)
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
