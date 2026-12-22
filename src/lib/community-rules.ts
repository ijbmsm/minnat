/**
 * 커뮤니티 반응 (038) — 화면 규칙. 크롤러 community_reactions.py 와 같은 소스·같은 문턱을 쓴다.
 *
 * 원칙: 글 제목은 싣지 않는다(각 사이트 약관이 복제를 막는다). 숫자, 우리가 쓴 요약, 원문 링크만.
 * 성향은 "판정한 글 N개 가운데 몇 %" 로만 보이고, 표본이 작으면 보이지 않는다.
 * 한 커뮤니티를 "어느 쪽" 이라고 못박는 말은 쓰지 않는다.
 */

export type CommunitySource =
  | "ruliweb"
  | "bobaedream"
  | "82cook"
  | "inven"
  | "ilbe"
  | "ppomppu"
  | "paxnet"
  | "clien";

export interface CommunitySourceMeta {
  name: string;
  board: string;
  /** AI 로 성향·요약을 내는 곳. 클리앙은 robots 가 AI 봇을 막아 두어 글 수만 셀 수 있었다 (2026-12-22 끔) */
  ai: boolean;
}

export const COMMUNITY_SOURCES: Record<CommunitySource, CommunitySourceMeta> = {
  ruliweb: { name: "루리웹", board: "정치유머", ai: true },
  bobaedream: { name: "보배드림", board: "정치", ai: true },
  "82cook": { name: "82쿡", board: "자유게시판", ai: true },
  inven: { name: "인벤", board: "오픈이슈갤러리", ai: true },
  ilbe: { name: "일베저장소", board: "정치", ai: true },
  ppomppu: { name: "뽐뿌", board: "정치자유", ai: true },
  paxnet: { name: "팍스넷", board: "시사게시판", ai: true },
  clien: { name: "클리앙", board: "모두의공원", ai: false },
};

// 크롤러 SOURCE_ORDER 와 같게 둔다. 뽐뿌는 정치자유게시판에 2026년 2월 이후 새 글이 없어 쉬고,
// 일베는 수집기에서 꺼 두었다(켤지 운영자 판단). 켜면 여기에도 넣는다.
// 클리앙은 성향을 잴 수 없어(AI 처리 막음) 글 수만 보였는데, "의미가 없다" 는 운영자 판단으로 2026-12-22 뺐다
export const COMMUNITY_ORDER: CommunitySource[] = ["ruliweb", "bobaedream", "82cook", "inven", "paxnet"];

// 2026-12-22 다시 점검 (크롤러 EXCLUDED 와 같게)
export const COMMUNITY_EXCLUDED: { name: string; why: string }[] = [
  { name: "클리앙·인스티즈·디시인사이드·개드립·이토랜드·디미토리", why: "AI 처리를 막아 두어 성향을 잴 수 없음" },
  { name: "에펨코리아·엠엘비파크·딴지일보·가생이·네이트판·사커라인", why: "robots.txt 가 수집을 막음" },
  { name: "블라인드·오르비·에브리타임·코인판", why: "robots.txt 를 열 수 없거나 로그인해야 볼 수 있음" },
  { name: "오늘의유머·SLR클럽", why: "해외에서 접속이 되지 않음" },
  { name: "다모앙·아카라이브·더쿠·PGR21·퀘이사존", why: "자동 접속에 사람 확인 화면이 뜸" },
  { name: "뽐뿌", why: "정치 게시판에 2026년 2월 이후 새 글이 없음" },
  { name: "네이버·다음 댓글", why: "공식 API 가 없고 대량 수집을 금지" },
  { name: "X(트위터)", why: "글 읽기가 유료 API" },
  { name: "유튜브 댓글", why: "준비 중" },
];

/** 크롤러 STANCE_MIN·LEAN_MIN 과 같아야 한다 */
export const STANCE_MIN = 5;
export const LEAN_MIN = 30;

export interface CommunityLink {
  url: string;
  posted_at: string | null;
  comments: number;
}

export interface CommunityReaction {
  source: CommunitySource;
  post_count: number;
  comment_count: number;
  judged_count: number;
  pro_gov: number;
  pro_opp: number;
  neutral: number;
  show_stance: boolean;
  summary: string | null;
  links: CommunityLink[];
  updated_at: string;
}

export interface CommunityLean {
  source: CommunitySource;
  n: number;
  pro_gov: number;
  pro_opp: number;
  neutral: number;
  show: boolean;
  days: number;
}

export interface CommunityBlock {
  reactions: CommunityReaction[];
  leans: CommunityLean[];
}

export interface StanceSplit {
  gov: number;
  opp: number;
  neutral: number;
}

/** 세 칸 백분율 — 반올림해도 합이 100 이 되게 가장 큰 나머지에 더한다 */
export function stanceSplit(gov: number, opp: number, neutral: number): StanceSplit | null {
  const n = gov + opp + neutral;
  if (n <= 0) return null;
  const raw = [gov, opp, neutral].map((v) => (v / n) * 100);
  const floor = raw.map(Math.floor);
  let rest = 100 - floor.reduce((a, b) => a + b, 0);
  const order = raw.map((v, i) => [v - floor[i], i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (rest <= 0) break;
    floor[i] += 1;
    rest -= 1;
  }
  return { gov: floor[0], opp: floor[1], neutral: floor[2] };
}

const isSource = (s: unknown): s is CommunitySource =>
  typeof s === "string" && (COMMUNITY_ORDER as string[]).includes(s);

/** 안전한 원문 링크만 — 각 사이트 자기 주소, https */
const LINK_HOSTS: Record<CommunitySource, string> = {
  ruliweb: "bbs.ruliweb.com",
  bobaedream: "www.bobaedream.co.kr",
  "82cook": "www.82cook.com",
  inven: "www.inven.co.kr",
  ilbe: "www.ilbe.com",
  ppomppu: "www.ppomppu.co.kr",
  paxnet: "www.paxnet.co.kr",
  clien: "www.clien.net",
};

export function safeLinks(source: CommunitySource, raw: unknown): CommunityLink[] {
  if (!Array.isArray(raw)) return [];
  const out: CommunityLink[] = [];
  for (const l of raw) {
    if (!l || typeof l !== "object") continue;
    const url = (l as { url?: unknown }).url;
    if (typeof url !== "string") continue;
    try {
      const u = new URL(url);
      if (u.protocol !== "https:" || u.host !== LINK_HOSTS[source]) continue;
    } catch {
      continue;
    }
    const posted = (l as { posted_at?: unknown }).posted_at;
    const comments = Number((l as { comments?: unknown }).comments) || 0;
    out.push({ url, posted_at: typeof posted === "string" ? posted : null, comments });
  }
  return out.slice(0, 3);
}

/** DB 행 → 화면 값. 모르는 소스·글 0개는 버리고, 정해진 순서로 */
export function normalizeReactions(rows: unknown[]): CommunityReaction[] {
  const out: CommunityReaction[] = [];
  for (const r of rows) {
    if (!r || typeof r !== "object") continue;
    const row = r as Record<string, unknown>;
    if (!isSource(row.source)) continue;
    const meta = COMMUNITY_SOURCES[row.source];
    const n = (k: string) => Math.max(0, Number(row[k]) || 0);
    const judged = n("pro_gov") + n("pro_opp") + n("neutral");
    if (n("post_count") <= 0) continue;
    out.push({
      source: row.source,
      post_count: n("post_count"),
      comment_count: n("comment_count"),
      judged_count: judged,
      pro_gov: n("pro_gov"),
      pro_opp: n("pro_opp"),
      neutral: n("neutral"),
      // 문턱은 화면에서도 다시 건다
      show_stance: meta.ai && Boolean(row.show_stance) && judged >= STANCE_MIN,
      summary: meta.ai && typeof row.summary === "string" && row.summary.trim() ? row.summary.trim() : null,
      links: safeLinks(row.source, row.links),
      updated_at: typeof row.updated_at === "string" ? row.updated_at : "",
    });
  }
  return out.sort((a, b) => COMMUNITY_ORDER.indexOf(a.source) - COMMUNITY_ORDER.indexOf(b.source));
}

export function normalizeLeans(rows: unknown[]): CommunityLean[] {
  const out: CommunityLean[] = [];
  for (const r of rows) {
    if (!r || typeof r !== "object") continue;
    const row = r as Record<string, unknown>;
    if (!isSource(row.source) || !COMMUNITY_SOURCES[row.source].ai) continue;
    const v = (k: string) => Math.max(0, Number(row[k]) || 0);
    const n = v("pro_gov") + v("pro_opp") + v("neutral");
    out.push({
      source: row.source,
      n,
      pro_gov: v("pro_gov"),
      pro_opp: v("pro_opp"),
      neutral: v("neutral"),
      show: Boolean(row.show) && n >= LEAN_MIN,
      days: v("days") || 30,
    });
  }
  return out.sort((a, b) => COMMUNITY_ORDER.indexOf(a.source) - COMMUNITY_ORDER.indexOf(b.source));
}
