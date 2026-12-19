import { describe, expect, it } from 'vitest';
import raw from '../data/ilju-celebs.json';
import { ALL_ILJU } from '../ilju';
import { celebCount, celebsOfIlju, iljuOfDate } from '../ilju-celebs';

const people = (raw as { people: Array<{ id: string; name: string; born: string; job: string; links: number }> }).people;

describe('iljuOfDate', () => {
  it('2024-01-01 은 갑자일', () => {
    expect(iljuOfDate('2024-01-01')).toBe('갑자');
  });
  it('알려진 날짜의 일진과 같다', () => {
    // 1900-01-01 甲戌, 2000-01-01 戊午 (만세력 기준값)
    expect(iljuOfDate('1900-01-01')).toBe('갑술');
    expect(iljuOfDate('2000-01-01')).toBe('무오');
  });
  it('흐름 탭 달력(dayPillarOf)과 같은 값 — 하루씩 다음 갑자로 넘어간다', () => {
    const order = ['갑자', '을축', '병인', '정묘'];
    ['2024-01-01', '2024-01-02', '2024-01-03', '2024-01-04'].forEach((d, i) => expect(iljuOfDate(d)).toBe(order[i]));
  });
  it('형식이 틀리면 null', () => {
    expect(iljuOfDate('1990-13-01')).toBeNull();
    expect(iljuOfDate('1990/01/01')).toBeNull();
  });
});

describe('유명인 데이터', () => {
  it('비어 있지 않고 모든 줄이 형식을 지킨다', () => {
    expect(people.length).toBeGreaterThan(500);
    for (const p of people) {
      expect(p.id).toMatch(/^Q\d+$/);
      expect(p.name).toMatch(/[가-힣]/);
      expect(iljuOfDate(p.born), p.name).not.toBeNull();
      expect(p.job.length).toBeGreaterThan(0);
    }
  });
  it('같은 사람이 두 번 나오지 않는다', () => {
    expect(new Set(people.map((p) => p.id)).size).toBe(people.length);
  });
  it('60개 일주 모두 한 명 이상 있다', () => {
    const empty = ALL_ILJU.filter((x) => celebCount(x) === 0);
    expect(empty).toEqual([]);
  });
  it('celebsOfIlju 는 그 일주 사람만, 알려진 순으로', () => {
    for (const x of ALL_ILJU) {
      const list = celebsOfIlju(x, 12);
      expect(list.length).toBeLessThanOrEqual(12);
      for (const p of list) expect(iljuOfDate(p.born)).toBe(x);
      for (let i = 1; i < list.length; i++) expect(list[i - 1].links).toBeGreaterThanOrEqual(list[i].links);
    }
  });
  it('정치인으로 알려진 직업은 없다', () => {
    expect(people.filter((p) => /정치|의원|장관|대통령/.test(p.job))).toEqual([]);
  });
});
