import { describe, it, expect } from 'vitest';
import {
  DAILY_QUIZ_SIZE, bestStreak, emptyState, kstDate, parseState, pickDailyQuiz, recordPlay, shareText, storyOrder, streak,
  type QuizStory,
} from '../daily-quiz';
import type { FlowBeat, FlowDay } from '@/types';

let n = 0;
const beat = (date: string, who: string, party: string, text: string, articles = 1): FlowBeat => ({
  id: `b${++n}`, date, kind: 'act', who, party, text, reacts_to: null,
  articles: Array.from({ length: articles }, (_, i) => ({ id: `a${n}-${i}` })) as FlowBeat['articles'],
});

function storyDays(k: number): FlowDay[] {
  return [
    { date: '2026-11-01', beats: [beat('2026-11-01', `가인물${k}`, '더불어민주당', '법안 처리를 다음 회기로 미루자고 제안했다', 3)] },
    { date: '2026-11-05', beats: [beat('2026-11-05', `나인물${k}`, '국민의힘', '본회의 표결에 불참하겠다고 밝혔다', 2)] },
    { date: '2026-11-09', beats: [beat('2026-11-09', `다인물${k}`, '조국혁신당', '특검 도입을 공식 요구하고 나섰다', 1)] },
    { date: '2026-11-12', beats: [beat('2026-11-12', `라인물${k}`, '대통령실', '관련 수석을 교체한다고 발표했다', 4)] },
  ];
}

const stories: QuizStory[] = Array.from({ length: 8 }, (_, k) => ({ slug: `s${k}`, title: `사안 ${k}`, days: storyDays(k) }));

describe('오늘의 정치 퀴즈', () => {
  it('같은 날이면 늘 같은 문제, 다른 날이면 다른 사안 순서', () => {
    const a = pickDailyQuiz(storyOrder(stories, '2026-12-20'), '2026-12-20');
    const b = pickDailyQuiz(storyOrder(stories, '2026-12-20'), '2026-12-20');
    expect(a).toEqual(b);
    const order1 = storyOrder(stories, '2026-12-20').map((s) => s.slug).join();
    const order2 = storyOrder(stories, '2026-12-21').map((s) => s.slug).join();
    expect(order1).not.toBe(order2);
  });

  it('5문제, 사안마다 한 문제, 순서 문제는 많아야 하나이고 첫 문제가 아니다', () => {
    const qs = pickDailyQuiz(stories, '2026-12-20');
    expect(qs).toHaveLength(DAILY_QUIZ_SIZE);
    expect(new Set(qs.map((q) => q.story.slug)).size).toBe(qs.length);
    expect(qs.filter((q) => q.q.kind === 'order').length).toBeLessThanOrEqual(1);
    expect(qs[0].q.kind).toBe('who');
  });

  it('누가 문제의 보기에는 정답과 소속이 다른 사람만 들어간다', () => {
    for (const { q } of pickDailyQuiz(stories, '2026-12-20')) {
      if (q.kind !== 'who') continue;
      expect(q.options).toContain(q.answer);
      expect(new Set(q.options).size).toBe(q.options.length);
    }
  });

  it('문제가 3개보다 적게 모이면 내지 않는다', () => {
    expect(pickDailyQuiz(stories.slice(0, 2), '2026-12-20')).toEqual([]);
    expect(pickDailyQuiz([], '2026-12-20')).toEqual([]);
  });

  it('한국 시간 날짜 — UTC 15시가 넘으면 다음 날', () => {
    expect(kstDate(new Date('2026-12-20T14:59:00Z'))).toBe('2026-12-20');
    expect(kstDate(new Date('2026-12-20T15:00:00Z'))).toBe('2026-12-21');
  });
});

describe('언론사는 문제에 넣지 않는다', () => {
  it('보도 줄·언론사 주체·그 기사를 실은 언론사 이름은 뺀다', async () => {
    const { quizDays } = await import('../daily-quiz');
    const media = beat('2026-11-02', '세계일보', '', '현안이 놓였다고 짚었다');
    const report = { ...beat('2026-11-03', '연합뉴스', '', '보도했다'), kind: '보도' };
    const self = beat('2026-11-04', '오마이', '', '단독 보도했다');
    self.articles = [{ id: 'x', source_name: '오마이' }] as FlowBeat['articles'];
    const keep = beat('2026-11-05', '한병도', '더불어민주당', '의원총회를 열겠다고 밝혔다');
    const out = quizDays([
      { date: '2026-11-02', beats: [media] },
      { date: '2026-11-03', beats: [report] },
      { date: '2026-11-04', beats: [self] },
      { date: '2026-11-05', beats: [keep] },
    ]);
    expect(out.flatMap((d) => d.beats.map((b) => b.who))).toEqual(['한병도']);
  });
});

describe('연속 기록', () => {
  it('오늘 아직 안 풀었어도 어제까지의 연속은 살아 있다', () => {
    let s = emptyState();
    s = recordPlay(s, '2026-12-18', [true]);
    s = recordPlay(s, '2026-12-19', [false]);
    expect(streak(s, '2026-12-20')).toBe(2);
    s = recordPlay(s, '2026-12-20', [true]);
    expect(streak(s, '2026-12-20')).toBe(3);
    expect(streak(s, '2026-12-22')).toBe(0);
  });

  it('최고 기록은 끊긴 구간 중 가장 긴 것', () => {
    let s = emptyState();
    for (const d of ['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-05', '2026-12-06']) s = recordPlay(s, d, [true]);
    expect(bestStreak(s)).toBe(4);
  });

  it('저장된 값을 믿지 않는다', () => {
    expect(parseState('{bad')).toEqual(emptyState());
    expect(parseState(JSON.stringify({ v: 2, plays: {} }))).toEqual(emptyState());
    const s = parseState(JSON.stringify({ v: 1, plays: { '2026-12-20': { marks: [true, 'x'] }, x: { marks: [true] }, '2026-12-19': { marks: [false, true] } } }));
    expect(Object.keys(s.plays)).toEqual(['2026-12-19']);
  });

  it('기록은 최근 120일만 남긴다', () => {
    let s = emptyState();
    const t = new Date('2026-01-01T00:00:00Z');
    for (let i = 0; i < 130; i++) {
      s = recordPlay(s, t.toISOString().slice(0, 10), [true]);
      t.setUTCDate(t.getUTCDate() + 1);
    }
    expect(Object.keys(s.plays)).toHaveLength(120);
  });

  it('공유 문구는 결과만 — 정답 문장은 넣지 않는다', () => {
    const t = shareText('2026-12-20', [true, false, true, true, true], 3);
    expect(t).toBe('술자리 오늘의 정치 퀴즈 12월 20일\n🟩🟥🟩🟩🟩 4/5 · 3일 연속');
    expect(shareText('2026-12-20', [true], 1)).not.toContain('연속');
  });
});
