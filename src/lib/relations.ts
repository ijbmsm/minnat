/**
 * 기사 사이의 관계 — "같은 일의 앞선 흐름 / 이후 흐름 / 다른 쪽 반응".
 *
 * 2026-12 감사에서 기존 표시가 틀렸던 이유:
 *  - 이슈 라인은 "같은 인물 + 같은 분류" 로 묶인 클러스터라 한동훈의 제명 소송과
 *    조희대 탄핵 비난이 한 줄에 섞였다(김민석 논란 발언 142건이 한 사건).
 *  - 맞불 구도는 제목·요약에 이름이 나오기만 하면 진영별로 갈랐다. 곽상언의
 *    "반대편" 이 후원회장 기사였다.
 *  - 앞선 보도는 클러스터 안에서만 찾아서, 같은 일인데 분류가 다른 기사
 *    (최민희 징계 원인 발언, 김상욱 10.03 발언)가 빠졌다.
 *
 * 그래서 여기서는 관계마다 눈에 보이는 근거를 요구한다.
 *  - 날짜 순서 (앞선/이후)
 *  - 겹치는 말 — 인물 이름·흔한 정치 어휘를 뺀, 이 기사 묶음 안에서 드문 낱말
 *  - 다른 쪽 반응은 진영이 반대이고 14일 안이어야 한다
 * 점수가 문턱을 넘지 못하면 아무것도 보여주지 않는다. 틀린 연결보다 빈칸이 낫다.
 *
 * 순수 함수만 둔다. 화면(issue-detail-page)과 회귀 평가(__tests__/relations-eval)가
 * 같은 코드를 쓴다.
 */

export interface RelItem {
  id: string;
  title: string;
  summary?: string | null;
  /** ISO 날짜 또는 시각 */
  published_at: string;
  actor_name: string | null;
  camp?: "blue" | "red" | null;
}

export type RelKind = "earlier" | "later" | "other_side";

export interface Relation<T extends RelItem = RelItem> {
  item: T;
  kind: RelKind;
  /** 화면에 근거로 보여줄 겹치는 말 (지금 기사 쪽 표기) */
  shared: string[];
  /** 지금 기사 기준 날짜 차이 (음수 = 앞선 기사) */
  days: number;
  score: number;
  /** 같은 날 같은 내용으로 보이는 다른 매체 보도 (이 항목 하나로 합쳐 보여준다) */
  copies: T[];
  /** 겹치는 말 대신 판정(크롤러 Sonnet 5.5)으로 이은 연결이면, 두 기사에서 그대로 인용한 근거 */
  judged?: { quote: string | null; relatedQuote: string | null };
}

export interface Relations<T extends RelItem = RelItem> {
  /** 지금 기사와 같은 내용의 다른 보도 (같은 인물·하루 안·제목이 거의 같음) */
  sameReport: T[];
  earlier: Relation<T>[];
  later: Relation<T>[];
  otherSide: Relation<T>[];
}

export const REL_DEFAULTS = {
  /** 같은 인물의 앞선/이후 기사를 찾는 범위 */
  sameActorDays: 120,
  /** 다른 사람 기사를 같은 일로 이을 수 있는 범위 */
  otherActorDays: 60,
  /** 다른 쪽 반응으로 볼 수 있는 범위 */
  otherSideDays: 14,
  /** 관계로 인정하는 최소 근거 점수 (세 글자 이상 제목 낱말 하나 = 1.5, 두 글자 = 1.0) */
  minScore: 1.5,
  /** 다른 사람 기사는 더 엄격하게 */
  minScoreOtherActor: 2.0,
  /**
   * 같은 인물의 먼 기사(지금 기사와 genericGapDays 넘게 떨어진 것) 중 이 비율 넘게 나오는 말은
   * 그 사람의 단골 어휘(김상욱의 "울산시장")라 근거로 약하다. 가까운 기사에 몰린 말은 사건 어휘다.
   */
  genericShare: 0.15,
  genericGapDays: 30,
  /** 요약에서만 나온 말의 무게 (제목 말 = 1) */
  summaryWeight: 0.8,
  /** 같은 보도로 합치는 제목 유사도 */
  sameReportJaccard: 0.5,
  maxPerKind: 6,
};

export type RelOptions = Partial<typeof REL_DEFAULTS>;

const DAY = 86_400_000;

// 한자 약칭 — 사람 이름(曺·李·尹 등)은 누구인지 단정할 수 없어 지우고, 뜻이 하나인 것만 바꾼다
const HANJA: [RegExp, string][] = [
  [/與/g, " 여당 "], [/野/g, " 야당 "], [/檢/g, " 검찰 "], [/北/g, " 북한 "],
  [/美/g, " 미국 "], [/中/g, " 중국 "], [/日/g, " 일본 "], [/韓/g, " 한국 "],
];

const JOSA = [
  "하겠다고", "했다고", "한다고", "하겠다", "했으며", "에서는", "으로는", "에게서", "이라며", "이라고", "이라는",
  "하는", "했고", "하고",
  "에서", "에게", "으로", "까지", "부터", "처럼", "보다", "이나", "이며", "라며", "라고", "라는",
  "해야", "하라", "한다", "했다", "하자", "된다", "됐다", "이다", "였다", "이냐", "인가", "하며",
  "은", "는", "이", "가", "을", "를", "의", "에", "로", "와", "과", "도", "만", "께",
];

/**
 * 근거로 쓰지 않는 말. 거의 모든 정치 기사에 나오거나, 무엇에 대한 기사인지 말해 주지 않는다.
 * 사람 이름은 따로 뺀다(같은 인물이라는 사실은 근거가 아니라 조건이다).
 */
const STOP = new Set([
  "민주당", "더불어민주당", "민주", "국민의힘", "국힘", "여당", "야당", "여야", "정부", "당정", "당청",
  "대통령", "의원", "위원장", "대표", "최고위원", "원내대표", "장관", "후보자", "시장", "지사",
  "수석대변인", "대변인", "전", "현", "前", "무소속",
  "발언", "비판", "주장", "논란", "반박", "촉구", "추진", "지적", "언급", "입장", "요구", "제기",
  "강조", "우려", "공방", "규탄", "대응", "검토", "지시", "예정", "관련", "의혹", "해명", "평가",
  "제안", "공개", "직격", "표명", "의지", "약속", "개최", "참석", "발표", "설명", "논의", "처리",
  "국회", "기자회견", "브리핑", "서면", "페이스북", "sns", "엑스", "유튜브", "칼럼", "보도", "팩트체크",
  "오늘", "내일", "어제", "이번", "다시", "재차", "또", "첫", "등", "것", "수", "더", "왜", "안", "못",
  "사실", "문제", "책임", "정치", "국민", "사과", "필요", "가능", "중단", "진행", "결정", "의결",
  "통과", "발의", "상정", "법안", "개정안", "특별법", "이번엔", "대해", "위해", "통해", "따라",
  "위한", "대한", "모두", "그는", "그가", "이날", "당시", "상태", "경과", "가능성", "활동", "방향", "요청",
  "신청", "긴밀히", "협력", "사건", "혐의", "내용", "이후", "앞서", "최근", "관계자",
]);

function stripJosa(tok: string): string {
  let t = tok;
  for (const j of JOSA) {
    if (t.length - j.length >= 2 && t.endsWith(j)) { t = t.slice(0, -j.length); break; }
  }
  // "추진하"·"설명하" 처럼 남은 "하" 는 떼어 낸다
  if (t.length >= 3 && t.endsWith("하")) t = t.slice(0, -1);
  return t;
}

/** 요약 문장에서 나오는 서술어·군말 — 제목에는 거의 없다 */
const PREDICATE = /(다|다고|으며|며|었고|였고|았고)$/;

/** 제목·요약에서 근거가 될 수 있는 낱말들 (중복 제거, 순서 유지). predicates=false 면 서술어처럼 끝나는 말을 버린다 */
export function tokens(text: string, names: Iterable<string> = [], predicates = true): string[] {
  let s = ` ${text ?? ""} `;
  for (const [re, rep] of HANJA) s = s.replace(re, rep);
  const drop = new Set<string>();
  for (const n of names) if (n) drop.add(n.replace(/\s+/g, ""));
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of s.split(/[^0-9A-Za-z가-힣]+/)) {
    if (!raw) continue;
    if (/[0-9]/.test(raw)) continue;            // 날짜·숫자는 사건을 가리키지 않는다
    if (drop.has(raw)) continue;                 // 이름을 조사 떼기 전에 본다 ("한병도" → "한병" 방지)
    if (!predicates && PREDICATE.test(raw)) continue;
    let t = stripJosa(raw.toLowerCase());
    // 이름이 붙어 쓰인 경우("곽상언의원") 이름을 떼어 낸다
    for (const n of drop) if (t.startsWith(n) && t.length > n.length) t = stripJosa(t.slice(n.length));
    if (t.length < 2 || STOP.has(t) || drop.has(t)) continue;
    if (seen.has(t)) continue;
    seen.add(t);
    out.push(t);
  }
  return out;
}

/** 붙어 쓰이면 같은 말로 보는 꼬리 — "탄핵"·"탄핵안"·"탄핵소추", "특검법"·"특검법안" */
const TAILS = ["안", "법", "법안", "소추", "심판", "권", "론", "설"];

/**
 * 두 낱말을 같은 말로 볼지. "행정수도특별법"·"행정수도" 처럼 세 글자 이상 말이 앞머리에 그대로 있으면 같고,
 * 두 글자 말은 정해 둔 꼬리만 허용한다 ("조작"·"조작기소" 는 다른 말이다).
 */
export function sameWord(a: string, b: string): boolean {
  if (a === b) return true;
  const [s, l] = a.length <= b.length ? [a, b] : [b, a];
  if (!l.startsWith(s)) return false;
  if (s.length >= 3) return true;
  return s.length === 2 && TAILS.includes(l.slice(2));
}

function days(a: string, b: string): number {
  return (new Date(a).getTime() - new Date(b).getTime()) / DAY;
}

function jaccard(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  const bs = new Set(b);
  const inter = a.filter((t) => bs.has(t)).length;
  return inter / (new Set([...a, ...b]).size);
}

/**
 * DB 에서 후보를 더 모을 때 쓸 검색어 — 지금 기사에서 가장 구체적인 말 몇 개.
 * (같은 인물 기사는 이름으로 따로 모은다)
 */
export function queryTerms(current: RelItem, otherNames: Iterable<string> = [], max = 4): string[] {
  const names = new Set([...otherNames].filter((n) => n && n !== current.actor_name));
  const title = tokens(current.title, [current.actor_name ?? ""]);
  const summary = tokens(current.summary ?? "", [current.actor_name ?? ""], false).filter((t) => !title.includes(t));
  // 긴 말일수록 구체적이다. 제목 말이 같은 길이면 앞선다
  const words = [...title, ...summary]
    .map((t, i) => ({ t, i, named: names.has(t) }))
    .sort((a, b) => Number(b.named) - Number(a.named) || b.t.length - a.t.length || a.i - b.i)
    .map((x) => x.t);
  const out: string[] = [];
  for (const w of words) if (!out.some((x) => sameWord(x, w))) out.push(w);
  return out.slice(0, max);
}

export function relateIssues<T extends RelItem>(current: RelItem, pool: T[], opts: RelOptions = {}): Relations<T> {
  const o = { ...REL_DEFAULTS, ...opts };
  const actorNames = new Set<string>();
  for (const p of [current, ...pool]) if (p.actor_name) actorNames.add(p.actor_name);
  const own = [current.actor_name ?? ""];

  const curTitle = tokens(current.title, own);
  const curSummary = tokens(current.summary ?? "", own, false).filter((t) => !curTitle.some((c) => sameWord(c, t)));
  const cands = pool
    .filter((p) => p.id !== current.id)
    .map((p) => ({ p, t: tokens(p.title, [p.actor_name ?? "", current.actor_name ?? ""]) }));

  // 같은 인물의 먼 기사에도 자꾸 나오는 말(김상욱의 "울산시장")은 무슨 일인지 말해 주지 않는다
  const far = cands.filter(
    (c) => c.p.actor_name && c.p.actor_name === current.actor_name &&
      Math.abs(days(c.p.published_at, current.published_at)) > o.genericGapDays,
  );
  const share = (w: string) => (far.length < 4 ? 0 : far.filter((c) => c.t.some((x) => sameWord(x, w))).length / far.length);
  const weight = (w: string, inTitle: boolean) => {
    // 다른 사람 이름("이재명")은 어느 기사에나 나와 사건을 가리키지 못한다
    if (actorNames.has(w)) return 0.5;
    const g = share(w);
    const generic = g > o.genericShare * 2 ? 0 : g > o.genericShare ? 0.5 : 1;
    // 두 글자 말("제명"·"징계")도 이 사람의 먼 기사에 한 번도 없었다면 이번 일의 말이다
    const base = w.length >= 3 || (g === 0 && far.length >= 4) ? 1.5 : 1;
    return base * (inTitle ? 1 : o.summaryWeight) * generic;
  };
  const curTitleFlat = current.title.replace(/\s+/g, "");

  const sameReport: T[] = [];
  const scored: Relation<T>[] = [];

  for (const { p, t } of cands) {
    const d = days(p.published_at, current.published_at);
    const sameActor = !!p.actor_name && p.actor_name === current.actor_name;
    if (Math.abs(d) > (sameActor ? o.sameActorDays : o.otherActorDays)) continue;

    if (sameActor && Math.abs(d) <= 1 && jaccard(curTitle, t) >= o.sameReportJaccard) {
      sameReport.push(p);
      continue;
    }

    const shared: string[] = [];
    let score = 0;
    for (const [list, inTitle] of [[curTitle, true], [curSummary, false]] as const) {
      for (const ct of list) {
        if (!t.some((pt) => sameWord(pt, ct))) continue;
        const w = weight(ct, inTitle);
        if (w === 0) continue;
        shared.push(ct);
        score += w;
      }
    }
    if (shared.length === 0) continue;   // 겹치는 말이 없으면 이름만 같아도 잇지 않는다
    // 서로 이름을 직접 부르면 근거 하나로 친다 (명시적 언급) — 이름만으로는 잇지 않는다
    if (!sameActor) {
      const calls = !!current.actor_name && p.title.replace(/\s+/g, "").includes(current.actor_name);
      const called = !!p.actor_name && curTitleFlat.includes(p.actor_name);
      if (calls || called) score += 1;
    }
    if (score < (sameActor ? o.minScore : o.minScoreOtherActor)) continue;

    const opposite = !sameActor && !!p.camp && !!current.camp && p.camp !== current.camp;
    const kind: RelKind =
      opposite && Math.abs(d) <= o.otherSideDays ? "other_side" : d < 0 ? "earlier" : "later";
    scored.push({ item: p, kind, shared, days: Math.round(d), score: Math.round(score * 10) / 10, copies: [] });
  }

  // 같은 인물·같은 날·제목이 거의 같으면 매체만 다른 같은 보도로 보고 하나로 합친다
  const merged: Relation<T>[] = [];
  for (const r of scored.sort((a, b) => b.score - a.score)) {
    const dup = merged.find(
      (m) =>
        m.kind === r.kind &&
        m.item.actor_name === r.item.actor_name &&
        Math.abs(days(m.item.published_at, r.item.published_at)) < 1 &&
        jaccard(tokens(m.item.title, actorNames), tokens(r.item.title, actorNames)) >= o.sameReportJaccard,
    );
    if (dup) dup.copies.push(r.item);
    else merged.push(r);
  }

  const pick = (k: RelKind) =>
    merged
      .filter((r) => r.kind === k)
      .sort((a, b) => b.score - a.score)
      .slice(0, o.maxPerKind)
      .sort((a, b) => new Date(a.item.published_at).getTime() - new Date(b.item.published_at).getTime());

  return { sameReport, earlier: pick("earlier"), later: pick("later"), otherSide: pick("other_side") };
}

// ── 판정으로 이은 연결 덧붙이기 ─────────────────────────────────────────
//
// 규칙은 겹치는 말이 있어야만 잇는다. 말이 안 겹치는 원인→결과·반론은 크롤러가
// Sonnet 5.5 로 판정해 issue_relations 에 쌓는다(근거 인용·확신 high/medium·날짜 방향 검사를 통과한 것만).
// 여기서는 그 결과를 규칙 결과에 덧붙인다. 그리고 모델이 직접 "같은 일 아님"(said='none')이라고 본 쌍은
// 규칙이 겹치는 말로 이었더라도 지운다 — 2026-12-13 새 표본에서 규칙이 이은 15쌍 중 7쌍이 틀렸고
// ("TF" 가 겹친 다른 TF, 같은 당 이름만 겹친 다른 일 등), 모델은 그 7쌍을 전부 none 으로 봤다.

export interface JudgedRow<T extends RelItem = RelItem> {
  /** 판정할 때 기준이었던 기사 id */
  issue_id: string;
  related_id: string;
  kind: RelKind | "none";
  anchor_quote: string | null;
  related_quote: string | null;
  /** 모델이 실제로 한 답. kind 가 none 인데 said 가 관계면 게이트(확신·인용·날짜)에서 버린 것이다.
   *  said='same' 은 "같은 일을 다룬 다른 보도"다 — 앞뒤로 잇지 않고 같은 소식으로 묶는다 */
  said?: string | null;
  /** 상대 기사 — issue_id 와 related_id 중 지금 기사가 아닌 쪽 */
  item: T;
}

const FLIP: Record<RelKind, RelKind> = { earlier: "later", later: "earlier", other_side: "other_side" };

export function mergeJudged<T extends RelItem>(
  current: RelItem,
  rules: Relations<T>,
  rows: JudgedRow<T>[],
  maxPerKind = REL_DEFAULTS.maxPerKind,
): Relations<T> {
  // 모델이 보고 "같은 일 아님"(none) 또는 "같은 일을 다룬 다른 보도"(same)라고 한 기사 — 앞뒤·반론에서 뺀다.
  // 2026-12-14 판정 연결 165개를 사람이 봤더니 51개(31%)가 틀렸고 그중 48개가 같은 날 같은 일을
  // 다룬 다른 매체 기사였다("순방 중 임명 재가" ↔ "4시간 만에 임명"을 '다른 쪽 반응'으로 잇는 식).
  // same 은 지우기만 하지 않고 '같은 소식' 묶음으로 옮긴다 — 사람이 보기엔 같은 기사의 다른 판이다.
  const vetoed = new Set(
    rows.filter((r) => r.kind === "none" && (r.said === "none" || r.said === "same")).map((r) => r.item.id),
  );
  // 모델이 관계를 확인한 쌍은 판정 쪽 자리를 따른다 — 규칙(겹치는 말 + 날짜 부호)이 '이전 일'로 놓은 것을
  // 판정이 '다른 쪽 반응'이라고 했으면 판정대로 옮긴다. 2026-12-14 사이트에 뜬 규칙 연결의 10%가 자리 틀림이었다.
  const overridden = new Set(rows.filter((r) => r.kind !== "none").map((r) => r.item.id));
  const keep = (list: Relation<T>[]) => list.filter((r) => !vetoed.has(r.item.id) && !overridden.has(r.item.id));
  const sameIds = new Set(rules.sameReport.map((x) => x.id));
  const moreSame = rows
    .filter((r) => r.kind === "none" && r.said === "same" && r.item.id !== current.id && !sameIds.has(r.item.id))
    .map((r) => r.item)
    .filter((it, i, all) => all.findIndex((x) => x.id === it.id) === i);
  rules = {
    ...rules,
    sameReport: [...rules.sameReport, ...moreSame],
    earlier: keep(rules.earlier),
    later: keep(rules.later),
    otherSide: keep(rules.otherSide),
  };
  const shown = new Set<string>([
    ...rules.sameReport.map((x) => x.id),
    ...[...rules.earlier, ...rules.later, ...rules.otherSide].flatMap((r) => [r.item.id, ...r.copies.map((c) => c.id)]),
  ]);
  const add: Record<RelKind, Relation<T>[]> = { earlier: [], later: [], other_side: [] };
  for (const row of rows) {
    if (row.kind === "none" || row.item.id === current.id || shown.has(row.item.id)) continue;
    // 판정은 issue_id 쪽에서 본 관계다. 지금 기사가 상대 쪽이면 앞뒤를 뒤집는다.
    const fromHere = row.issue_id === current.id;
    const kind = fromHere ? row.kind : FLIP[row.kind];
    const gap = days(row.item.published_at, current.published_at);
    // 날짜와 어긋나면 보여주지 않는다 (판정 뒤에 날짜가 고쳐졌을 수 있다)
    if ((kind === "earlier" && gap > 0) || (kind === "later" && gap < 0)) continue;
    shown.add(row.item.id);
    add[kind].push({
      item: row.item, kind, shared: [], days: Math.round(gap), score: 0, copies: [],
      judged: fromHere
        ? { quote: row.anchor_quote, relatedQuote: row.related_quote }
        : { quote: row.related_quote, relatedQuote: row.anchor_quote },
    });
  }
  const byDate = (a: Relation<T>, b: Relation<T>) =>
    new Date(a.item.published_at).getTime() - new Date(b.item.published_at).getTime();
  const fill = (base: Relation<T>[], extra: Relation<T>[]) => {
    // 모델이 확인한 연결이 먼저 자리를 차지하고(날짜가 가까운 순), 남는 자리를 규칙 결과로 채운다
    const judged = [...extra].sort((a, b) => Math.abs(a.days) - Math.abs(b.days)).slice(0, maxPerKind);
    const room = Math.max(0, maxPerKind - judged.length);
    return [...judged, ...base.slice(0, room)].sort(byDate);
  };
  return {
    sameReport: rules.sameReport,
    earlier: fill(rules.earlier, add.earlier),
    later: fill(rules.later, add.later),
    otherSide: fill(rules.otherSide, add.other_side),
  };
}
