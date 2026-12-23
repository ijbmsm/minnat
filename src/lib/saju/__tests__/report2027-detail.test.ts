import { describe, expect, it } from 'vitest';
import { twelveStage, dayLine } from '../report2027-detail';
import { report2027Chart } from '../report2027-server';
import { SAMPLE_BIRTH } from '../report2027-sample';

describe('twelveStage', () => {
  it('양간은 순행, 음간은 역행', () => {
    expect(twelveStage('갑', '해')).toBe('장생');
    expect(twelveStage('갑', '묘')).toBe('제왕');
    expect(twelveStage('을', '오')).toBe('장생');
    expect(twelveStage('을', '인')).toBe('제왕');
    expect(twelveStage('경', '사')).toBe('장생');
  });
});

describe('report2027Detail (샘플 사주)', () => {
  const c = report2027Chart({ ...SAMPLE_BIRTH, dayBoundaryRule: 'midnight' });
  const d = c.detail!;

  it('기둥 넷, 시·일·월·년 순, 일주 천간은 나', () => {
    expect(d.pillars.map(p => p.palace)).toEqual(['시', '일', '월', '년']);
    expect(d.pillars[1].sipshinStem).toBeNull();
    expect(d.pillars.every(p => p.hidden.length >= 2)).toBe(true);
  });

  it('십신 다섯 갈래 합은 글자 수와 같다', () => {
    expect(d.tenGods.reduce((n, t) => n + t.count, 0)).toBe(8);
  });

  it('대운 중 하나만 2027 을 품는다', () => {
    expect(d.daeun.filter(r => r.now)).toHaveLength(1);
  });

  it('달력은 365일, 달마다 좋은 날 셋·조심할 날 둘', () => {
    expect(d.calendar).toHaveLength(12);
    expect(d.calendar.reduce((n, m) => n + m.days.length, 0)).toBe(365);
    for (const m of d.calendar) {
      expect(m.days.filter(x => x.mark === 'good')).toHaveLength(3);
      expect(m.days.filter(x => x.mark === 'bad')).toHaveLength(2);
      const good = Math.min(...m.days.filter(x => x.mark === 'good').map(x => x.score));
      const bad = Math.max(...m.days.filter(x => x.mark === 'bad').map(x => x.score));
      expect(good).toBeGreaterThanOrEqual(bad);
    }
    // 2027-01-01 은 금요일
    expect(d.calendar[0].days[0].weekday).toBe(5);
  });

  it('날 한 줄은 문장으로 끝나고 달마다 같은 말만 되풀이하지 않는다', () => {
    for (const m of d.calendar) {
      expect(m.days.every(x => /요\.$/.test(x.line))).toBe(true);
      expect(new Set(m.days.map(x => x.line)).size).toBeGreaterThan(10);
    }
  });
});

describe('dayLine', () => {
  it('표시가 있으면 한 마디를 붙인다', () => {
    expect(dayLine('정인', 60, ['귀인'])).toBe('도와주는 사람이 나타나는 날이에요. 필요할 때 도와줄 사람이 가까이 있어요.');
    expect(dayLine('편재', 40, [])).toBe('충동구매를 조심할 날이에요.');
  });
});
