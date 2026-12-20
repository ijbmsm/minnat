import type { FlowBeat, FlowDay, StoryArticle, StoryFlow } from "@/types";
import { echoCoverage } from "./echo";

/**
 * 사안 흐름 — "언제 누가 뭘 했고, 누가 어떻게 받았나".
 *
 * 2026-12-14 DMZ 지뢰 사안(기사 76건)을 두고 "언제 뭐가 있었고 이런 반응이었구나,
 * 그 다음엔 이랬구나가 이해돼야 하는데 하나도 안 된다"는 말을 들었다. 장(章)이
 * 하나뿐이라 세 문단 요약이 76건을 뭉개서 말했고, 날짜가 한 번도 나오지 않았다.
 *
 * 크롤러(storyline_flow.py)가 쓴 흐름(storylines.flow)이 있으면 그걸 쓰고,
 * 없으면 기사 보도일과 행위자로 기계적인 흐름을 만든다. 어느 쪽이든 날짜가 앞에 선다.
 *
 * 서버 접속이 없는 순수 계산이다 — 클라이언트 컴포넌트도 가져다 쓸 수 있다.
 */

/** DB 의 storylines.flow (크롤러가 쓴 그대로) */
export interface RawFlow {
  version?: number;
  summary?: {
    what?: string;
    what_date?: string;
    sides?: { who?: string; party?: string; says?: string }[];
    now?: string;
    as_of?: string;
  } | null;
  beats?: {
    date?: string;
    kind?: string;
    who?: string;
    party?: string;
    text?: string;
    reacts_to?: number;
    issue_ids?: string[];
  }[];
  off_topic?: string[];
}

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** ISO 시각 → 한국 날짜(YYYY-MM-DD). 날짜만 온 값은 그대로. UTC 로 자르면 아침 기사가 전날이 된다 */
export function kstDate(iso: string | null | undefined): string {
  if (!iso) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return iso.slice(0, 10);
  return new Date(t + KST_OFFSET_MS).toISOString().slice(0, 10);
}

/** "2026-09-24" → "9월 24일 (수)" */
export function dayLabel(date: string, withYear = false): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return date;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  const wd = "일월화수목금토"[d.getUTCDay()];
  return `${withYear ? `${+m[1]}년 ` : ""}${+m[2]}월 ${+m[3]}일 (${wd})`;
}

/** 올해(KST)가 아닌 날짜인가 — 지난해 사안은 날짜에 연도를 붙인다 */
export function notThisYear(date: string | null | undefined, now: Date = new Date()): boolean {
  return !!date && /^\d{4}/.test(date) && date.slice(0, 4) !== kstDate(now.toISOString()).slice(0, 4);
}

/** "2026-09-24" → "9.24" */
function dateAlreadySaid(text: string, date: string): boolean {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(date);
  return !!m && text.slice(0, 24).includes(`${+m[1]}월 ${+m[2]}일`);
}

export function shortDate(date: string): string {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(date);
  return m ? `${+m[1]}.${+m[2]}` : date;
}

/** 소속 → 점 색. 진영을 판정하지 않는다 — 누가 말했는지 눈으로 구분하게만 한다 */
export function partyColor(party: string | undefined): string {
  switch (party) {
    case "더불어민주당":
    case "민주당":
      return "#3b82f6";
    case "국민의힘":
      return "#ef4444";
    case "조국혁신당":
      return "#1d6fd6";
    case "개혁신당":
      return "#f97316";
    case "진보당":
      return "#d946ef";
    case "대통령실":
    case "정부":
      return "#a3a3a3";
    case "국회":
      return "#8b8b8b";
    case "검찰·경찰":
    case "법원":
    case "수사기관·법원":
      return "#c9a25a";
    // 큰 이슈(정치 아님)의 주체 구분
    case "기업":
    case "업계·단체":
      return "#22a39a";
    case "전문가":
    case "언론":
      return "#8b7cf6";
    case "시민·이용자":
      return "var(--fg-2)"; // 테마 따라 바뀌는 밝은 회색
    case "해외 정부":
    case "국제기구":
      return "#e0884b";
    case "국회·정당":
    case "지자체":
      return "#8b8b8b";
    default:
      return "#5f5f5f";
  }
}

/** 기사 소속 표기를 흐름 표기로 */
export function normParty(party: string | null | undefined): string {
  const p = (party ?? "").trim();
  if (p === "민주당") return "더불어민주당";
  return p;
}

/** "경향신문 외 2곳" — 같은 일을 여러 곳이 보도했을 때 */
export function outletLine(articles: StoryArticle[]): string {
  const names = [...new Set(articles.map((a) => a.source_name).filter(Boolean))];
  if (names.length === 0) return "";
  return names.length === 1 ? names[0] : `${names[0]} 외 ${names.length - 1}곳`;
}

function byDate(a: StoryArticle, b: StoryArticle) {
  return a.published_at.localeCompare(b.published_at) || a.title.localeCompare(b.title);
}

function groupDays(beats: FlowBeat[]): FlowDay[] {
  const days: FlowDay[] = [];
  for (const b of beats) {
    const last = days[days.length - 1];
    if (last && last.date === b.date) last.beats.push(b);
    else days.push({ date: b.date, beats: [b] });
  }
  return days;
}

function statsOf(articles: StoryArticle[]): StoryFlow["stats"] {
  const dates = articles.map((a) => a.published_at).filter(Boolean).sort();
  return {
    articles: articles.length,
    outlets: new Set(articles.map((a) => a.source_name).filter(Boolean)).size,
    first: dates[0] ?? "",
    last: dates[dates.length - 1] ?? "",
  };
}

/**
 * 기사만으로 만든 흐름. 같은 날 같은 사람 기사는 한 줄로 합친다 —
 * 언론사 다섯 곳이 같은 말을 받아 쓴 것을 다섯 줄로 늘어놓으면 흐름이 안 보인다.
 */
export function flowFromArticles(articles: StoryArticle[]): FlowBeat[] {
  const sorted = [...articles].sort(byDate);
  const groups = new Map<string, StoryArticle[]>();
  for (const a of sorted) {
    const key = `${a.published_at}|${a.actor?.trim() || a.title}`;
    const g = groups.get(key);
    if (g) g.push(a);
    else groups.set(key, [a]);
  }
  return [...groups.values()].map((g, i) => {
    // 제목이 가장 짧은 기사가 대개 사실만 담는다
    const lead = [...g].sort((a, b) => a.title.length - b.title.length)[0];
    return {
      id: `b${i}`,
      date: g[0].published_at,
      kind: "보도",
      who: g[0].actor?.trim() ?? "",
      party: normParty(g[0].party),
      text: lead.title,
      reacts_to: null,
      articles: g,
    };
  });
}

/**
 * 사안 흐름을 만든다.
 *
 * @param raw       storylines.flow (없으면 null)
 * @param articles  사안의 기사 전부 (issue_id 가 있어야 흐름 줄과 이어진다)
 * @param lead      예전 원고의 요약 문단 — 흐름이 없을 때 '무슨 일'에 쓴다
 */
export function buildStoryFlow(raw: RawFlow | null | undefined, articles: StoryArticle[], lead: string[] = []): StoryFlow {
  // 같은 기사가 두 장에 붙어 두 번 오는 일이 있다 — issue_id 로 하나만
  const unique: StoryArticle[] = [];
  const seen = new Set<string>();
  for (const a of [...articles].sort(byDate)) {
    const key = a.issue_id ?? a.id;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(a);
  }
  const byIssue = new Map(unique.map((a) => [a.issue_id ?? a.id, a]));

  const offIds = new Set(raw?.off_topic ?? []);
  // 정치 사안은 issue_id 로, 큰 이슈는 기사 id 로 가리킨다
  const offTopic = unique.filter((a) => offIds.has(a.issue_id ?? a.id));
  const onTopic = unique.filter((a) => !offIds.has(a.issue_id ?? a.id));
  const stats = statsOf(onTopic.length ? onTopic : unique);

  const rawBeats = (raw?.beats ?? []).filter((b) => b.date && b.text);
  if (raw && rawBeats.length > 0) {
    const used = new Set<string>();
    const beats: FlowBeat[] = rawBeats.map((b, i) => {
      const arts = (b.issue_ids ?? [])
        .map((id) => byIssue.get(id))
        .filter((a): a is StoryArticle => Boolean(a) && !offIds.has(a!.issue_id ?? a!.id));
      arts.forEach((a) => used.add(a.issue_id ?? a.id));
      return {
        id: `b${i}`,
        date: b.date!,
        kind: b.kind ?? "",
        who: b.who ?? "",
        party: normParty(b.party),
        text: b.text!,
        reacts_to: null,
        articles: arts.sort(byDate),
      };
    });
    // 반응 대상은 앞선 줄만. 번호가 틀리면 버린다.
    // 근거가 약한 묶음도 버린다 — 김영진 의원의 지지율 발언이 '장동혁 대표 말에 대한 반응'으로 묶였다 (2026-12-20 UX 목록 개선 3)
    rawBeats.forEach((b, i) => {
      const t = b.reacts_to ?? -1;
      if (t >= 0 && t < i && reactsConfident(beats[i], beats[t])) {
        beats[i].reacts_to = { who: beats[t].who, text: beats[t].text, date: beats[t].date };
      }
    });
    const s = raw.summary;
    return {
      source: "ai",
      summary: s && s.what
        ? {
            what: s.what,
            // 본문 첫머리에 이미 그 날짜를 쓴 경우 앞에 또 붙이지 않는다 ("9월 21일 2026년 9월 21일 …")
            what_date: dateAlreadySaid(s.what ?? "", s.what_date ?? "") ? "" : s.what_date ?? "",
            sides: (s.sides ?? [])
              .filter((x) => x.who && x.says)
              .map((x) => ({ who: x.who!, party: normParty(x.party), says: x.says! })),
            now: s.now ?? "",
            as_of: s.as_of || stats.last,
          }
        : null,
      days: groupDays(beats),
      rest: onTopic.filter((a) => !used.has(a.issue_id ?? a.id)),
      off_topic: offTopic,
      stats,
    };
  }

  // 흐름이 아직 없다 — 기사로 만든다
  const beats = flowFromArticles(onTopic);
  const what = lead[0] ?? "";
  const now = lead.length > 1 ? lead[lead.length - 1] : "";
  return {
    source: "articles",
    summary: what ? { what, what_date: "", sides: [], now, as_of: stats.last } : null,
    days: groupDays(beats),
    rest: [],
    off_topic: offTopic,
    stats,
  };
}

/** 모달에서 앞뒤로 넘길 순서 — 흐름에 나온 순서 그대로, 그 뒤에 나머지 기사 */
export type ReadingGroup = "flow" | "rest" | "off";

export function readingOrder(
  flow: StoryFlow,
): { article: StoryArticle; beat: FlowBeat | null; group: ReadingGroup }[] {
  const out: { article: StoryArticle; beat: FlowBeat | null; group: ReadingGroup }[] = [];
  const seen = new Set<string>();
  for (const day of flow.days) {
    for (const beat of day.beats) {
      for (const a of beat.articles) {
        if (seen.has(a.id)) continue;
        seen.add(a.id);
        out.push({ article: a, beat, group: "flow" });
      }
    }
  }
  // 다른 일을 다룬 기사는 흐름 기사와 앞뒤로 이어 읽히지 않게 따로 묶는다
  for (const [list, group] of [[flow.rest, "rest"], [flow.off_topic, "off"]] as const) {
    for (const a of list) {
      if (seen.has(a.id)) continue;
      seen.add(a.id);
      out.push({ article: a, beat: null, group });
    }
  }
  return out;
}


/**
 * 한 줄을 앞선 줄의 '반응'으로 보여 줄 만큼 확실한가.
 * 같은 사람이 자기 말에 반응하는 건 묶지 않고, 반응하는 쪽 글에 상대 이름(첫 낱말)이나 상대 정당이
 * 나올 때만 묶는다. 이름이 없는 줄(기관·익명)은 말 자체가 많이 겹칠 때만 묶는다.
 */
export function reactsConfident(
  beat: { who: string; text: string },
  target: { who: string; text: string; party?: string },
): boolean {
  const name = (s: string) => (s.trim().split(/\s+/)[0] ?? "").replace(/[^가-힣A-Za-z0-9]/g, "");
  const me = name(beat.who);
  const them = name(target.who);
  if (them && me && them === me) return false;
  const party = target.party && target.party !== "기타" ? target.party : "";
  if (party && beat.text.includes(party)) return true;
  if (them.length >= 2) return beat.text.includes(them);
  return echoCoverage(target.text, beat.text) >= 0.3;
}
