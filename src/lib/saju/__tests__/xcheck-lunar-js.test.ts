/**
 * 독립 구현(lunar-javascript, 6tail)과 교차 검증.
 * 연·월주 = 같은 UTC 순간(베이징시로 넣음), 일·시주 = 우리 진태양시 날짜·시각을 넣고 夜子時는 당일(sect 2).
 * 무작위 출생 400건에서 4주·대운 방향·대운 간지가 전부 같아야 한다.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, it, expect } from 'vitest';
// @ts-expect-error — 타입 선언 없음
import { Solar } from 'lunar-javascript';
import { buildSeolgiIndex } from '../seolgi-loader';
import { computeFourPillars, fromKST, type Pillar } from '../engine';
import { STEM_DATA, BRANCH_DATA } from '../constants';

const INDEX = buildSeolgiIndex(JSON.parse(readFileSync(join(process.cwd(), 'public', 'seolgi.json'), 'utf-8')));
const hz = (p: Pillar | null) => p ? STEM_DATA[p.stem].hanja + BRANCH_DATA[p.branch].hanja : '-';

describe('lunar-javascript 교차 검증', () => {
  it('무작위 400건: 연·월·일·시주, 대운 방향·간지 일치', () => {
    let seed = 20261216;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const bad: string[] = [];
    for (let i = 0; i < 400; i++) {
      const y = 1930 + Math.floor(rnd() * 110), m = 1 + Math.floor(rnd() * 12), d = 1 + Math.floor(rnd() * 28);
      const h = Math.floor(rnd() * 24), mi = Math.floor(rnd() * 60);
      const sex = rnd() < 0.5 ? 'male' : 'female';
      const b = fromKST(y, m, d, h, mi, 127.0, 'midnight');
      const fp = computeFourPillars(INDEX, b, sex);
      const bj = new Date(b.birthUTC.getTime() + 8 * 3600_000);
      const e1 = Solar.fromYmdHms(bj.getUTCFullYear(), bj.getUTCMonth() + 1, bj.getUTCDate(), bj.getUTCHours(), bj.getUTCMinutes(), bj.getUTCSeconds()).getLunar().getEightChar();
      const e2 = Solar.fromYmdHms(b.solarDate.year, b.solarDate.month, b.solarDate.day, b.solarTime!.hour, b.solarTime!.minute, 0).getLunar().getEightChar();
      e2.setSect(2);
      const yun = e1.getYun(sex === 'male' ? 1 : 0);
      const ours = [hz(fp.year), hz(fp.month), hz(fp.day), hz(fp.hour), fp.daeun.slice(0, 8).map(x => hz(x.pillar)).join(',')].join(' ');
      const ref = [e1.getYear(), e1.getMonth(), e2.getDay(), e2.getTime(), yun.getDaYun().slice(1, 9).map((x: { getGanZhi(): string }) => x.getGanZhi()).join(',')].join(' ');
      if (ours !== ref) bad.push(`${y}-${m}-${d} ${h}:${mi} ${sex}: ${ours} ≠ ${ref}`);
    }
    expect(bad).toEqual([]);
  });
});

describe('대운 시작 연도', () => {
  it('시작 연도 = 출생 + (절기까지 일수 ÷ 3)년의 실제 날짜 (1월생도 달력 출생 연도 기준)', () => {
    // 2002-04-18 여: 역행, 4년 6개월여 → 2006년 가을 시작 (예전: 2002+5 = 2007)
    const a = computeFourPillars(INDEX, fromKST(2002, 4, 18, 23, 40), 'female');
    expect(a.daeun[0].startYear).toBe(2006);
    // 1994-02-20 남 (입춘 뒤, 甲戌년 양남 순행) 4년 7개월 → 1998
    const b = computeFourPillars(INDEX, fromKST(1994, 2, 20, 12, 0), 'male');
    expect(b.daeun[0].startYear).toBe(1998);
    // 대운은 10개, 10년 간격
    expect(a.daeun).toHaveLength(10);
    expect(a.daeun[9].startYear - a.daeun[0].startYear).toBe(90);
  });
  it('1월생: trace.birthYear 는 달력 연도, sajuYear 는 전년', () => {
    const fp = computeFourPillars(INDEX, fromKST(1990, 1, 20, 10, 0), 'male');
    expect(fp.trace.sajuYear).toBe(1989);
    expect(fp.trace.birthYear).toBe(1990);
  });
});
