/**
 * 지지의 십신은 본기 기준 (2026-12-27).
 * 겉 음양으로 계산하던 때 子·午·巳·亥 에서 정·편이 뒤집혀 있었다. 이 표가 다시 뒤집히지 않게 지킨다.
 */
import { describe, it, expect } from 'vitest';
import { STEMS, BRANCHES, BRANCH_MAIN_STEM, BRANCH_DATA, STEM_DATA } from '../constants';
import { getSipshin, getBranchSipshin } from '../sipshin';
import { JIJANGGAN } from '../advanced';

describe('지지 십신 — 본기 기준', () => {
  it('본기 표가 지장간 표의 정기와 같다', () => {
    for (const b of BRANCHES) {
      expect(JIJANGGAN[b].find(h => h.pos === 'jeongi')?.stem, b).toBe(BRANCH_MAIN_STEM[b]);
    }
  });

  it('본기의 오행은 지지의 오행과 같다', () => {
    for (const b of BRANCHES) expect(STEM_DATA[BRANCH_MAIN_STEM[b]].element, b).toBe(BRANCH_DATA[b].element);
  });

  it('겉 음양과 본기 음양이 다른 지지는 子·午·巳·亥 넷뿐이다', () => {
    const flipped = BRANCHES.filter(b => STEM_DATA[BRANCH_MAIN_STEM[b]].yang !== BRANCH_DATA[b].yang);
    expect([...flipped].sort()).toEqual(['사', '오', '자', '해'].sort());
  });

  it('120칸 전부: 지지의 십신 = 본기 천간의 십신', () => {
    for (const s of STEMS) for (const b of BRANCHES) {
      expect(getBranchSipshin(s, b), `${s}${b}`).toBe(getSipshin(s, BRANCH_MAIN_STEM[b]));
    }
  });

  // 손으로 적은 기준 값 — 만세력에서 흔히 보는 일주들.
  it.each([
    ['임', '오', '정재'], // 壬午: 午 의 본기 丁(음화) — 예전 값 편재
    ['임', '해', '비견'], // 亥 의 본기 壬 — 예전 값 겁재 (건록)
    ['임', '자', '겁재'], // 子 의 본기 癸 — 예전 값 비견 (양인)
    ['갑', '자', '정인'], // 甲子 — 예전 값 편인
    ['병', '오', '겁재'], // 丙午 — 예전 값 비견 (양인)
    ['정', '사', '겁재'], // 丁巳 — 예전 값 비견
    ['계', '해', '겁재'], // 癸亥 — 예전 값 비견
    ['경', '오', '정관'], // 庚午 — 예전 값 편관
    ['무', '자', '정재'], // 戊子 — 예전 값 편재
    ['신', '사', '정관'], // 辛巳 — 예전 값 편관
    // 넷이 아닌 지지는 그대로다
    ['갑', '인', '비견'], ['갑', '묘', '겁재'], ['병', '술', '식신'], ['경', '신', '비견'], ['을', '축', '편재'],
  ] as const)('%s 일간의 %s → %s', (s, b, want) => {
    expect(getBranchSipshin(s, b)).toBe(want);
  });
});

describe('일주 성향 한 줄 (ilju.SEAT_LINE)', () => {
  it('60개 일주 어디에도 "깔고 앉" 이 없고, 해요체 한 문장이다', async () => {
    const { iljuCard } = await import('../ilju');
    for (let i = 0; i < 60; i++) {
      const c = iljuCard(STEMS[i % 10], BRANCHES[i % 12]);
      expect(c.seat, c.pillar).not.toMatch(/깔고 앉/);
      expect(c.seat, c.pillar).toMatch(/요\.$/);
      expect(c.seat.length, c.pillar).toBeLessThanOrEqual(46);
      expect(c.sipshin, c.pillar).toBe(getBranchSipshin(STEMS[i % 10], BRANCHES[i % 12]));
    }
  });

  it('子·午·巳·亥 일주 스무 개는 본기 기준 십신의 줄을 받는다', async () => {
    const { iljuCard } = await import('../ilju');
    expect(iljuCard('임', '오').sipshin).toBe('정재');
    expect(iljuCard('갑', '자').sipshin).toBe('정인');
    expect(iljuCard('병', '오').sipshin).toBe('겁재');
    expect(iljuCard('계', '해').sipshin).toBe('겁재');
  });
});
