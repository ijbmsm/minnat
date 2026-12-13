import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import path from 'path';
import { tokens, sameWord, queryTerms, relateIssues, type RelItem } from '../relations';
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
