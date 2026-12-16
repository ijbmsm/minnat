import { describe, it, expect } from 'vitest';
import { luckyFor, weakestElement } from '../lucky';
import { SIPSHIN, type Element } from '../constants';
import {
  SEUN_PHRASE, DAEUN_PLAIN, SIPSHIN_PLAIN, SINSAL_PLAIN, RELATION_SINSAL,
  relationSinsal, uniqueSinsal, yearFlow,
} from '../plain-flow';

describe('luckyFor — 용신 오행 → 색·숫자·방향', () => {
  // features/natal.ts 의 처방 지시와 같은 표여야 한다 (AI 글과 그림이 같은 말을 하게)
  const cases: [Element, string, [number, number], string][] = [
    ['목', '초록', [3, 8], '동쪽'],
    ['화', '빨강', [2, 7], '남쪽'],
    ['토', '노랑', [5, 10], '가운데'],
    ['금', '흰색', [4, 9], '서쪽'],
    ['수', '검정', [1, 6], '북쪽'],
  ];
  it.each(cases)('%s → %s / %j / %s', (el, color, nums, dir) => {
    const c = luckyFor(el)!;
    expect(c.element).toBe(el);
    expect(c.source).toBe('yongsin');
    expect(c.color).toBe(color);
    expect(c.numbers).toEqual(nums);
    expect(c.direction).toBe(dir);
    expect(c.colorHex).toMatch(/^#[0-9a-f]{6}$/i);
    expect(c.plainLine.length).toBeGreaterThan(10);
  });

  it('용신이 있으면 점수는 무시한다', () => {
    expect(luckyFor('화', { 목: 0, 화: 9, 토: 9, 금: 9, 수: 9 })!.element).toBe('화');
  });

  it('중화(null)면 가장 약한 오행으로', () => {
    const c = luckyFor(null, { 목: 3, 화: 2.5, 토: 1.2, 금: 4, 수: 2 })!;
    expect(c.element).toBe('토');
    expect(c.source).toBe('weakest');
  });

  it('중화인데 점수도 없으면 null', () => {
    expect(luckyFor(null)).toBeNull();
    expect(luckyFor(undefined, null)).toBeNull();
    expect(luckyFor(null, {})).toBeNull();
  });

  it('weakestElement — 동점이면 목화토금수 순서로 앞의 것, NaN 은 건너뛴다', () => {
    expect(weakestElement({ 목: 1, 화: 1, 토: 2, 금: 2, 수: 2 })).toBe('목');
    expect(weakestElement({ 목: NaN, 화: 3, 토: 2 })).toBe('토');
  });

  it('겁주는 말이 없다', () => {
    for (const el of ['목', '화', '토', '금', '수'] as Element[]) {
      const weak = luckyFor(null, { 목: 1, 화: 1, 토: 1, 금: 1, 수: 1, [el]: 0 })!;
      expect(weak.element).toBe(el);
      for (const s of [luckyFor(el)!.plainLine, weak.plainLine]) {
        expect(s).not.toMatch(/반드시|불행|재앙|흉/);
      }
    }
  });
});

describe('plain-flow — 화면용 쉬운 말 표', () => {
  it('십신 10개가 모든 표에 빠짐없이 있다', () => {
    for (const ss of SIPSHIN) {
      expect(SEUN_PHRASE[ss]).toBeTruthy();
      expect(DAEUN_PLAIN[ss]).toBeTruthy();
      expect(SIPSHIN_PLAIN[ss]).toBeTruthy();
    }
    expect(SEUN_PHRASE.정관).toBe('규칙과 자리가 생기는 해');
  });

  it('신살 문구는 겁주지 않는다', () => {
    const all = [...Object.values(SINSAL_PLAIN), ...Object.values(SEUN_PHRASE), ...Object.values(DAEUN_PLAIN)];
    for (const s of all) expect(s).not.toMatch(/반드시|불행|재앙|흉|망한|사고/);
    for (const n of RELATION_SINSAL) expect(SINSAL_PLAIN[n]).toBeTruthy();
  });

  it('chart.ts 가 내는 신살 이름은 모두 쉬운 한 줄이 있다', () => {
    const names = ['역마살', '도화살', '천을귀인', '양인살', '화개살', '백호대살', '원진살', '귀문관살',
      '겁살', '재살', '천살', '지살', '망신살', '장성살', '반안살', '육해살'];
    for (const n of names) expect(SINSAL_PLAIN[n]).toBeTruthy();
  });

  it('relationSinsal — 중복 제거·관계용만·정해진 순서·최대 n 개', () => {
    const list = [
      { name: '원진살', desc: '', branches: ['자', '미'] as never },
      { name: '겁살', desc: '', branches: ['해'] as never },
      { name: '원진살', desc: '', branches: ['인', '유'] as never },
      { name: '도화살', desc: '', branches: ['묘'] as never },
      { name: '역마살', desc: '', branches: ['신'] as never },
    ];
    expect(uniqueSinsal(list).map(s => s.name)).toEqual(['원진살', '겁살', '도화살', '역마살']);
    expect(relationSinsal(list).map(s => s.name)).toEqual(['도화살', '역마살', '원진살']);
    expect(relationSinsal(list, 1)).toHaveLength(1);
    expect(relationSinsal([])).toEqual([]);
  });

  it('yearFlow — 2024 갑진년, 병화 일간이면 천간 편인', () => {
    const y = yearFlow('병', 2024);
    expect(`${y.stem}${y.branch}`).toBe('갑진');
    expect(y.sipshinStem).toBe('편인');
    expect(y.phrase).toBe(SEUN_PHRASE.편인);
    expect(y.stemElement).toBe('목');
    expect(y.branchElement).toBe('토');
  });
});
