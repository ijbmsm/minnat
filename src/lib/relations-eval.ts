/**
 * 관계 표시 회귀 평가 — 사람이 라벨 붙인 실제 화면 표본으로 정밀도·재현율을 잰다.
 * 표본: __tests__/fixtures/relations-sample.json (2026-12-13 drinkplace.kr 에서 수집)
 *
 * 정답 규칙: 두 기사가 같은 사안 라벨(matters)을 하나라도 공유하면 관련.
 *  - 앞선 흐름 정답 = 관련 && 날짜가 지금 기사보다 앞섬
 *  - 다른 쪽 반응 정답 = 관련 && 다른 인물 && 반대 진영 && 14일 안
 * unsure 인 기사는 채점에서 뺀다.
 */
import { relateIssues, queryTerms, REL_DEFAULTS, type RelItem, type RelOptions } from "./relations";

export interface SampleItem extends RelItem {
  gid: number;
  matters: string[];
  unsure: boolean;
}
export interface Sample {
  items: SampleItem[];
  issues: { current: number; old_line: number[]; old_line_hidden: number; old_stance: number[] }[];
}

export interface Tally { hit: number; total: number }
const t = (): Tally => ({ hit: 0, total: 0 });
export const rate = (x: Tally) => (x.total ? x.hit / x.total : NaN);

export interface EvalResult {
  old: { line: Tally; stanceStrict: Tally; stanceLoose: Tally; earlierRecall: Tally };
  new: { earlier: Tally; later: Tally; otherSide: Tally; earlierRecall: Tally; otherSideRecall: Tally; shownIssues: number };
  perIssue: { current: string; wrong: string[]; missedEarlier: string[] }[];
}

const day = (s: string) => s.slice(0, 10);
const sameDayCopy = (a: SampleItem, b: SampleItem) =>
  a.actor_name === b.actor_name && day(a.published_at) === day(b.published_at) &&
  a.title.replace(/\s+/g, "") === b.title.replace(/\s+/g, "");

/** DB 검색 흉내: 같은 인물 ±120일, 또는 검색어가 제목에 들어간 기사 ±60일 */
export function retrieve(cur: SampleItem, items: SampleItem[], o = REL_DEFAULTS): SampleItem[] {
  const names = new Set(items.map((i) => i.actor_name ?? "").filter(Boolean));
  // 다른 사람이 이 인물을 부른 기사 + 이 기사의 구체적인 말이 들어간 기사
  const q = [cur.actor_name ?? "", ...queryTerms(cur, names)].filter((w) => w.length >= 2);
  const d = (x: SampleItem) => Math.abs(new Date(x.published_at).getTime() - new Date(cur.published_at).getTime()) / 864e5;
  return items.filter((x) =>
    x.gid !== cur.gid &&
    ((x.actor_name === cur.actor_name && d(x) <= o.sameActorDays) ||
      (d(x) <= o.otherActorDays && q.some((w) => x.title.replace(/\s+/g, "").includes(w)))),
  );
}

export function evaluate(sample: Sample, opts: RelOptions = {}, which?: (index: number) => boolean): EvalResult {
  const byGid = new Map(sample.items.map((i) => [i.gid, i]));
  const r: EvalResult = {
    old: { line: t(), stanceStrict: t(), stanceLoose: t(), earlierRecall: t() },
    new: { earlier: t(), later: t(), otherSide: t(), earlierRecall: t(), otherSideRecall: t(), shownIssues: 0 },
    perIssue: [],
  };
  const o = { ...REL_DEFAULTS, ...opts };

  sample.issues.forEach((iss, idx) => {
    if (which && !which(idx)) return;
    const cur = byGid.get(iss.current)!;
    const related = (x: SampleItem) => x.matters.some((m) => cur.matters.includes(m));
    const judged = (x: SampleItem) => !x.unsure && x.gid !== cur.gid;
    const before = (x: SampleItem) => day(x.published_at) < day(cur.published_at);
    const gap = (x: SampleItem) => Math.abs(new Date(x.published_at).getTime() - new Date(cur.published_at).getTime()) / 864e5;
    const otherSide = (x: SampleItem) =>
      related(x) && x.actor_name !== cur.actor_name && !!x.camp && !!cur.camp && x.camp !== cur.camp && gap(x) <= o.otherSideDays;

    const goldEarlier = sample.items.filter((x) => judged(x) && related(x) && before(x));
    const goldOther = sample.items.filter((x) => judged(x) && otherSide(x));

    // ── 예전 화면 ──
    const oldLine = iss.old_line.map((g) => byGid.get(g)!).filter(judged);
    for (const x of oldLine) { r.old.line.total++; if (related(x)) r.old.line.hit++; }
    const oldStance = iss.old_stance.map((g) => byGid.get(g)!).filter(judged);
    for (const x of oldStance) {
      r.old.stanceStrict.total++; r.old.stanceLoose.total++;
      if (otherSide(x)) r.old.stanceStrict.hit++;
      if (related(x)) r.old.stanceLoose.hit++;
    }
    const oldEarlier = new Set(oldLine.filter(before).map((x) => x.gid));
    for (const x of goldEarlier) { r.old.earlierRecall.total++; if (oldEarlier.has(x.gid)) r.old.earlierRecall.hit++; }

    // ── 새 규칙 ──
    const pool = retrieve(cur, sample.items, o);
    const rel = relateIssues(cur, pool, opts);
    const wrong: string[] = [];
    const reached = new Set<number>();
    const judge = (list: typeof rel.earlier, tally: Tally, ok: (x: SampleItem) => boolean) => {
      for (const it of list) {
        for (const c of [it.item, ...it.copies]) reached.add(c.gid);
        if (!judged(it.item)) continue;
        tally.total++;
        if (ok(it.item)) tally.hit++;
        else wrong.push(`${day(it.item.published_at)} ${it.item.actor_name} | ${it.item.title} [${it.shared.join("·")}]`);
      }
    };
    judge(rel.earlier, r.new.earlier, related);
    judge(rel.later, r.new.later, related);
    judge(rel.otherSide, r.new.otherSide, otherSide);
    for (const x of rel.sameReport) reached.add(x.gid);
    if (rel.earlier.length + rel.later.length + rel.otherSide.length > 0) r.new.shownIssues++;

    const missed: string[] = [];
    for (const x of goldEarlier) {
      r.new.earlierRecall.total++;
      if (reached.has(x.gid) || pool.some((p) => p.gid === x.gid && sameDayCopy(p, cur))) r.new.earlierRecall.hit++;
      else missed.push(`${day(x.published_at)} ${x.actor_name} | ${x.title}`);
    }
    for (const x of goldOther) { r.new.otherSideRecall.total++; if (reached.has(x.gid)) r.new.otherSideRecall.hit++; }
    r.perIssue.push({ current: `${cur.actor_name} | ${cur.title}`, wrong, missedEarlier: missed });
  });
  return r;
}
