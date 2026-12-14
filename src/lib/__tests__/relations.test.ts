import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import path from 'path';
import { tokens, sameWord, queryTerms, relateIssues, mergeJudged, type RelItem, type JudgedRow } from '../relations';
import { evaluate, rate, type Sample } from '../relations-eval';

const sample: Sample = JSON.parse(
  readFileSync(path.join(__dirname, 'fixtures', 'relations-sample.json'), 'utf8'),
);

describe('tokens', () => {
  it('이름은 조사를 떼기 전에 빼서 "한병도"가 "한병"으로 남지 않는다', () => {
    expect(tokens('한병도 원내대표, 조희대 탄핵 추진', ['한병도'])).not.toContain('한병');
    expect(tokens('한병도 원내대표, 조희대 탄핵 추진', ['한병도'])).toContain('조희대');
  });

  it('한자 약칭을 풀고 숫자가 든 말은 버린다', () => {
    const t = tokens('檢, 2027년 예산안 수사 착수', []);
    expect(t).toContain('검찰');
    expect(t.some((w) => /\d/.test(w))).toBe(false);
  });

  it('요약에서는 서술어("밝혔다")를 버린다', () => {
    expect(tokens('특검 연장 방침을 밝혔다', [], false)).not.toContain('밝혔다');
    expect(tokens('특검 연장 방침을 밝혔다', [], false)).toContain('특검');
  });
});

describe('sameWord', () => {
  it('세 글자 이상이 앞을 공유하면 같은 말', () => {
    expect(sameWord('조희대', '조희대는')).toBe(true);
  });
  it('두 글자는 정해진 꼬리만 허용한다 — "조작"과 "조작기소"는 다른 일', () => {
    expect(sameWord('탄핵', '탄핵안')).toBe(true);
    expect(sameWord('조작', '조작기소')).toBe(false);
  });
});

describe('queryTerms', () => {
  it('이름을 먼저, 그 다음 긴 말을 고른다', () => {
    const cur: RelItem = { id: 'a', title: '김상욱, 한동훈 제명 결정 비판', published_at: '2026-11-01', actor_name: '김상욱' };
    const q = queryTerms(cur, ['김상욱', '한동훈']);
    expect(q[0]).toBe('한동훈');
    expect(q).toContain('제명');
  });
});

describe('relateIssues', () => {
  const cur: RelItem = { id: 'c', title: '정청래, 조희대 대법원장 탄핵소추안 발의', published_at: '2026-11-10', actor_name: '정청래', camp: 'blue' };

  it('겹치는 말이 없으면 같은 인물이라도 잇지 않는다', () => {
    const r = relateIssues(cur, [
      { id: 'x', title: '정청래, 추석 귀성 인사', published_at: '2026-10-01', actor_name: '정청래', camp: 'blue' },
    ]);
    expect(r.earlier).toHaveLength(0);
  });

  it('같은 일의 앞선 기사는 근거(겹치는 말)와 함께 잇는다', () => {
    const r = relateIssues(cur, [
      { id: 'e', title: '정청래, 조희대 대법원장 사퇴 요구', published_at: '2026-10-20', actor_name: '정청래', camp: 'blue' },
    ]);
    expect(r.earlier.map((x) => x.item.id)).toEqual(['e']);
    expect(r.earlier[0].shared).toContain('조희대');
    expect(r.earlier[0].days).toBeLessThan(0);
  });

  it('반대 진영의 같은 일 반응만 "다른 쪽"으로 둔다', () => {
    const r = relateIssues(cur, [
      { id: 'o', title: '장동혁, 정청래 조희대 탄핵소추 추진 규탄', published_at: '2026-11-11', actor_name: '장동혁', camp: 'red' },
      { id: 'n', title: '장동혁, 정청래 대표 회동 제안', published_at: '2026-11-11', actor_name: '장동혁', camp: 'red' },
    ]);
    expect(r.otherSide.map((x) => x.item.id)).toEqual(['o']);
  });

  it('같은 날 거의 같은 제목은 같은 보도로 묶는다', () => {
    const r = relateIssues(cur, [
      { id: 's', title: '정청래 조희대 대법원장 탄핵소추안 발의', published_at: '2026-11-10', actor_name: '정청래', camp: 'blue' },
    ]);
    expect(r.sameReport.map((x) => x.id)).toEqual(['s']);
  });
});

/**
 * 회귀 평가 — 2026-12-13 drinkplace.kr 실제 화면 17건, 사람이 사안 라벨을 붙인 298건.
 * 예전 화면: 갈래(같은 인물·범주 묶음) 정밀도 46%, 맞불 구도 엄밀 0%, 앞선 기사 재현율 7%.
 * 새 규칙은 틀린 연결을 보여주느니 안 보여준다 — 정밀도를 먼저 지킨다.
 */
describe('관계 회귀 평가 (라벨 표본)', () => {
  const r = evaluate(sample);

  it('새 연결은 종류마다 정밀도 90% 이상', () => {
    expect(r.new.earlier.total).toBeGreaterThan(10);
    expect(rate(r.new.earlier)).toBeGreaterThanOrEqual(0.9);
    expect(rate(r.new.later)).toBeGreaterThanOrEqual(0.9);
    expect(rate(r.new.otherSide)).toBeGreaterThanOrEqual(0.9);
  });

  it('예전 화면보다 정밀도·앞선 기사 재현율이 모두 높다', () => {
    expect(rate(r.new.earlier)).toBeGreaterThan(rate(r.old.line));
    expect(rate(r.new.otherSide)).toBeGreaterThan(rate(r.old.stanceLoose));
    expect(rate(r.new.earlierRecall)).toBeGreaterThan(rate(r.old.earlierRecall) + 0.3);
  });

  it('절반 넘는 기사에서 무언가를 보여준다 (아무것도 안 보이는 쪽으로 도망가지 않는다)', () => {
    expect(r.new.shownIssues).toBeGreaterThan(sample.issues.length / 2);
  });
});

describe("mergeJudged — 판정으로 이은 연결 덧붙이기", () => {
  const cur = { id: "a", title: "윤리심판원, 최민희 징계", summary: "", camp: "blue" as const, actor_name: "최민희", published_at: "2026-11-10T00:00:00Z" };
  const speech = { ...cur, id: "b", title: "최민희 '하이에나' 발언", published_at: "2026-10-28T00:00:00Z" };
  const appeal = { ...cur, id: "c", title: "최민희 재심 청구", published_at: "2026-11-20T00:00:00Z" };
  const empty = { sameReport: [], earlier: [], later: [], otherSide: [] };
  const row = (o: Partial<JudgedRow<typeof cur>> & { item: typeof cur }) =>
    ({ issue_id: "a", related_id: o.item.id, kind: "earlier" as const, anchor_quote: "징계", related_quote: "발언", ...o });

  it("판정 결과를 앞뒤로 나눠 붙이고 인용을 남긴다", () => {
    const r = mergeJudged(cur, empty, [row({ item: speech }), row({ item: appeal, kind: "later", related_quote: "재심 청구" })]);
    expect(r.earlier.map((x) => x.item.id)).toEqual(["b"]);
    expect(r.later.map((x) => x.item.id)).toEqual(["c"]);
    expect(r.earlier[0].judged).toEqual({ quote: "징계", relatedQuote: "발언" });
    expect(r.earlier[0].days).toBeLessThan(0);
  });

  it("지금 기사가 상대 쪽이면 앞뒤를 뒤집고 인용도 바꾼다", () => {
    // 발언 기사(b)를 기준으로 판정할 때 징계(a)는 later 였다. a 에서 보면 b 는 earlier.
    const r = mergeJudged(cur, empty, [{ issue_id: "b", related_id: "a", kind: "later", anchor_quote: "발언", related_quote: "징계", item: speech }]);
    expect(r.earlier.map((x) => x.item.id)).toEqual(["b"]);
    expect(r.earlier[0].judged).toEqual({ quote: "징계", relatedQuote: "발언" });
  });

  it("규칙이 보여주던 기사는 판정으로 바꿔 한 번만 넣고, none·날짜가 어긋난 판정은 넣지 않는다", () => {
    const rules = { ...empty, later: [{ item: appeal, kind: "later" as const, shared: ["재심"], days: 10, score: 1, copies: [] }] };
    const r = mergeJudged(cur, rules, [
      row({ item: appeal, kind: "later" }),
      row({ item: speech, kind: "none" }),
      row({ item: appeal, kind: "earlier" }),
    ]);
    expect(r.later).toHaveLength(1);
    expect(r.later[0].judged).toEqual({ quote: "징계", relatedQuote: "발언" });
    expect(r.earlier).toHaveLength(0);
    expect(mergeJudged(cur, empty, [row({ item: appeal, kind: "earlier" })]).earlier).toHaveLength(0);
  });

  it("모델이 '같은 일 아님'이라고 본 쌍은 규칙 연결이라도 지운다 — 게이트에서 버린 쌍은 지우지 않는다", () => {
    const rules = { ...empty, later: [{ item: appeal, kind: "later" as const, shared: ["최민희"], days: 10, score: 1, copies: [] }] };
    const vetoed = mergeJudged(cur, rules, [row({ item: appeal, kind: "none", said: "none" })]);
    expect(vetoed.later).toHaveLength(0);
    const gated = mergeJudged(cur, rules, [row({ item: appeal, kind: "none", said: "later" })]);
    expect(gated.later.map((x) => x.item.id)).toEqual(["c"]);
    const unknown = mergeJudged(cur, rules, [row({ item: appeal, kind: "none" })]);
    expect(unknown.later).toHaveLength(1);
  });

  it("모델이 '같은 일 다른 보도'(same)라고 본 쌍은 앞뒤·반론에서 빼고 같은 소식으로 옮긴다", () => {
    const twin = { ...cur, id: "d", title: "최민희 징계, 윤리심판원 결정", published_at: "2026-11-10T03:00:00Z" };
    const rules = { ...empty, otherSide: [{ item: twin, kind: "other_side" as const, shared: ["최민희"], days: 0, score: 1, copies: [] }] };
    const r = mergeJudged(cur, rules, [row({ item: twin, kind: "none", said: "same" }), row({ item: twin, kind: "none", said: "same", issue_id: "d", related_id: "a" })]);
    expect(r.otherSide).toHaveLength(0);
    expect(r.sameReport.map((x) => x.id)).toEqual(["d"]);
  });

  it("자리가 차면 모델이 확인한 연결이 먼저다", () => {
    const rule = (id: string, d: string) => ({ item: { ...speech, id, published_at: d }, kind: "earlier" as const, shared: ["x"], days: -1, score: 1, copies: [] });
    const rules = { ...empty, earlier: [rule("r1", "2026-11-01T00:00:00Z"), rule("r2", "2026-11-02T00:00:00Z")] };
    const r = mergeJudged(cur, rules, [row({ item: speech })], 2);
    expect(r.earlier.map((x) => x.item.id)).toEqual(["b", "r1"]);
  });

  it("규칙이 '이전 일'로 놓은 기사를 모델이 '다른 쪽 반응'이라고 하면 판정 쪽 자리로 옮긴다", () => {
    const reply = { ...cur, id: "e", title: "국민의힘, 최민희 징계에 '봐주기'", actor_name: "국민의힘", published_at: "2026-11-09T00:00:00Z" };
    const rules = { ...empty, earlier: [{ item: reply, kind: "earlier" as const, shared: ["최민희"], days: -1, score: 1, copies: [] }] };
    const r = mergeJudged(cur, rules, [row({ item: reply, kind: "other_side" })]);
    expect(r.earlier).toHaveLength(0);
    expect(r.otherSide.map((x) => x.item.id)).toEqual(["e"]);
  });
});
