import { describe, it, expect } from 'vitest';
import { emptyDogam, addDraw, streakOf, badgesOf, parseDogam, shiftDate, daysToMyDay, collectionOf } from '../dogam';
import { hourFlow, flowInputFromChart, gzIndex, dayPillarOf } from '../flow';
import { getSeolgiIndex } from '../server';
import { computeFourPillars, fromKST } from '../engine';
import { analyzeChart } from '../chart';

const rec = (date: string, gz: number, tone: '대길' | '길' | '평' | '주의' = '평') => ({ date, gz, score: 50, tone });

describe('도감 상태', () => {
  it('하루 한 번만 기록된다', () => {
    let s = addDraw(emptyDogam(), rec('2026-12-16', 0));
    s = addDraw(s, rec('2026-12-16', 5));
    expect(Object.keys(s.draws)).toHaveLength(1);
    expect(s.draws['2026-12-16'].gz).toBe(0);
  });

  it('날짜 넘김 (월말·윤년)', () => {
    expect(shiftDate('2028-02-28', 1)).toBe('2028-02-29');
    expect(shiftDate('2027-01-01', -1)).toBe('2026-12-31');
  });

  it('연속 기록: 오늘 아직 안 뽑아도 어제까지 이어진 기록은 살아 있다', () => {
    let s = emptyDogam();
    for (const d of ['2026-12-10', '2026-12-13', '2026-12-14', '2026-12-15']) s = addDraw(s, rec(d, 1));
    expect(streakOf(s, '2026-12-16')).toEqual({ current: 3, best: 3, drawnToday: false });
    expect(streakOf(s, '2026-12-17').current).toBe(0);
    s = addDraw(s, rec('2026-12-16', 2));
    expect(streakOf(s, '2026-12-16')).toEqual({ current: 4, best: 4, drawnToday: true });
  });

  it('배지: 황금 카드·나의 날·오행', () => {
    let s = emptyDogam();
    s = addDraw(s, rec('2026-12-01', 0, '대길'));  // 갑자 (목)
    s = addDraw(s, rec('2026-12-02', 2));          // 병인 (화)
    s = addDraw(s, rec('2026-12-03', 4));          // 무진 (토)
    s = addDraw(s, rec('2026-12-04', 6));          // 경오 (금)
    s = addDraw(s, rec('2026-12-05', 8));          // 임신 (수)
    const bs = Object.fromEntries(badgesOf(s, '2026-12-05', 4).map(b => [b.id, b.unlocked]));
    expect(bs.first && bs.golden && bs.myday && bs.five && bs.streak3).toBe(true);
    expect(bs.streak7 || bs.dex10).toBe(false);
    expect(collectionOf(s).golden.size).toBe(1);
  });

  it('깨진 저장값은 빈 상태로, 잘못된 항목은 버린다', () => {
    expect(parseDogam('not json')).toEqual(emptyDogam());
    const s = parseDogam(JSON.stringify({ v: 1, draws: { '2026-12-01': { gz: 3, score: 60, tone: '길' }, bad: { gz: 99 } }, flags: { flowSeen: true } }));
    expect(Object.keys(s.draws)).toEqual(['2026-12-01']);
    expect(s.flags.flowSeen).toBe(true);
  });

  it('나의 날까지 남은 날', () => {
    expect(daysToMyDay(10, 10)).toBe(0);
    expect(daysToMyDay(59, 0)).toBe(1);
    expect(daysToMyDay(0, 59)).toBe(59);
  });
});

describe('시진 흐름', () => {
  it('열두 시진, 시주는 오서둔 (갑일 자시 = 갑자)', () => {
    const fp = computeFourPillars(getSeolgiIndex(), fromKST(1994, 2, 20, 12, 0, 127), 'male');
    const inp = flowInputFromChart(analyzeChart(fp), 'male');
    // 2026-12-16 은 갑자일
    expect(gzIndex(dayPillarOf(2026, 12, 16).stem, dayPillarOf(2026, 12, 16).branch)).toBe(0);
    const hs = hourFlow(inp, 2026, 12, 16);
    expect(hs).toHaveLength(12);
    expect(`${hs[0].stem}${hs[0].branch}`).toBe('갑자');
    expect(`${hs[2].stem}${hs[2].branch}`).toBe('병인');
  });
});
