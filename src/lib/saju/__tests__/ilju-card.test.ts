import { describe, expect, it } from 'vitest';
import { ALL_ILJU, iljuCard, parseIlju } from '../ilju';

const card = (p: string) => {
  const x = parseIlju(p)!;
  return iljuCard(x.stem, x.branch);
};

describe('일주 카드 — 별명·순번·찰떡 궁합', () => {
  it('띠 해 이름과 같은 색 동물 이름을 쓴다', () => {
    expect(card('병술').nickname).toBe('붉은 개');
    expect(card('갑진').nickname).toBe('푸른 용');
    expect(card('기해').nickname).toBe('황금 돼지');
    expect(card('경자').nickname).toBe('흰 쥐');
    expect(card('임인').nickname).toBe('검은 호랑이');
  });

  it('60갑자 순번은 갑자 1 … 계해 60, 겹치지 않는다', () => {
    expect(card('갑자').cycleNo).toBe(1);
    expect(card('병술').cycleNo).toBe(23);
    expect(card('계해').cycleNo).toBe(60);
    const nos = ALL_ILJU.map((p) => card(p).cycleNo).sort((a, b) => a - b);
    expect(nos).toEqual(Array.from({ length: 60 }, (_, i) => i + 1));
  });

  it('찰떡 궁합은 천간합+육합 일주 하나 — 실제 일주이고 서로를 가리킨다', () => {
    expect(card('병술').match).toBe('신묘');
    for (const p of ALL_ILJU) {
      const m = card(p).match;
      expect(ALL_ILJU).toContain(m);
      expect(card(m).match).toBe(p);
    }
  });
});
