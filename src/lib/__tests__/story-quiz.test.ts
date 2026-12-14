import { describe, it, expect } from 'vitest';
import { buildQuiz, buildOrderQuestion, buildWhoQuestions } from '../story-quiz';
import type { FlowBeat, FlowDay } from '@/types';

let n = 0;
const beat = (date: string, who: string, party: string, text: string, articles = 1, reacts = false): FlowBeat => ({
  id: `b${++n}`,
  date,
  kind: 'act',
  who,
  party,
  text,
  reacts_to: reacts ? { who: 'x', text: 'y', date } : null,
  articles: Array.from({ length: articles }, (_, i) => ({ id: `a${n}-${i}` })) as FlowBeat['articles'],
});

const days: FlowDay[] = [
  { date: '2026-11-23', beats: [beat('2026-11-23', '이재명 대통령', '대통령실', '한 의원을 행안부 장관 후보자로 지명했다', 2)] },
  { date: '2026-11-26', beats: [beat('2026-11-26', '한준호 후보자', '더불어민주당', '사무실로 첫 출근해 청문회 준비에 들어갔다')] },
  { date: '2026-12-09', beats: [
    beat('2026-12-09', '국민의힘 행안위원들', '국민의힘', '기자회견을 열고 지명자를 비판했다', 3),
    beat('2026-12-09', '조국혁신당', '조국혁신당', '학력 의혹을 받는 지명자에게 사퇴를 요구했다'),
  ] },
  { date: '2026-12-13', beats: [beat('2026-12-13', '정점식 원내대표', '국민의힘', '인사청문보고서 채택에 협조하지 않겠다고 밝혔다', 2)] },
  { date: '2026-12-14', beats: [
    beat('2026-12-14', '이재명 대통령·한준호 후보자', '대통령실', 'SNS에 글을 올렸다'),
    beat('2026-12-14', '이재명 대통령', '대통령실', '순방 중 장관 임명안을 재가했다', 6, true),
  ] },
];

describe('buildOrderQuestion', () => {
  it('서로 다른 날 네 줄을 뽑고 정답은 날짜순', () => {
    const q = buildOrderQuestion(days, 'story-1')!;
    expect(q.items).toHaveLength(4);
    const dates = q.answer.map((id) => q.items.find((i) => i.id === id)!.date);
    expect([...dates].sort()).toEqual(dates);
    expect(new Set(dates).size).toBe(4);
  });

  it('섞인 순서가 정답과 같지 않다', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const q = buildOrderQuestion(days, seed)!;
      expect(q.items.map((i) => i.id)).not.toEqual(q.answer);
    }
  });

  it('같은 씨앗이면 같은 문제', () => {
    expect(buildOrderQuestion(days, 's')).toEqual(buildOrderQuestion(days, 's'));
  });

  it('주체가 둘 섞인 줄은 쓰지 않는다', () => {
    const q = buildOrderQuestion(days, 'x')!;
    expect(q.items.some((i) => i.who.includes('·'))).toBe(false);
  });

  it('날이 셋보다 적으면 없음', () => {
    expect(buildOrderQuestion(days.slice(0, 2), 'x')).toBeNull();
  });
});

describe('buildWhoQuestions', () => {
  it('오답 보기는 정답과 소속이 다르다', () => {
    const qs = buildWhoQuestions(days, 'seed', new Set(), 3);
    expect(qs.length).toBeGreaterThan(0);
    const partyOf = new Map(days.flatMap((d) => d.beats).map((b) => [b.who, b.party]));
    for (const q of qs) {
      expect(q.options).toContain(q.answer);
      expect(q.options).toHaveLength(3);
      for (const o of q.options) if (o !== q.answer) expect(partyOf.get(o)).not.toBe(partyOf.get(q.answer));
    }
  });

  it('문장에 보기 이름이 들어 있으면 내지 않는다', () => {
    const qs = buildWhoQuestions(days, 'seed', new Set(), 5);
    for (const q of qs) for (const o of q.options) expect(q.item.text.includes(o.split(' ')[0])).toBe(false);
  });
});

describe('buildQuiz', () => {
  it('두 문제 이상일 때만 낸다', () => {
    expect(buildQuiz(days, 'x').length).toBeGreaterThanOrEqual(2);
    expect(buildQuiz(days.slice(0, 1), 'x')).toEqual([]);
  });
});
