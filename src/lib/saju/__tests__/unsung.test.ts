import { describe, it, expect } from 'vitest';
import { unsungOf, unsungByDayStem } from '../unsung';

describe('12운성 — 일간 기준', () => {
  it('교과서 값: 갑목은 해에서 장생, 묘에서 건록(제왕은 묘가 아니라)… 양간 순행', () => {
    expect(unsungOf('갑', '해')).toBe('장생');
    expect(unsungOf('갑', '인')).toBe('건록');
    expect(unsungOf('갑', '묘')).toBe('제왕');
    expect(unsungOf('병', '인')).toBe('장생');
    expect(unsungOf('경', '사')).toBe('장생');
    expect(unsungOf('임', '신')).toBe('장생');
  });
  it('음간 역행: 을목은 오에서 장생, 계수는 묘에서 장생', () => {
    expect(unsungOf('을', '오')).toBe('장생');
    expect(unsungOf('을', '묘')).toBe('건록');
    expect(unsungOf('계', '묘')).toBe('장생');
    expect(unsungOf('신', '자')).toBe('장생');
  });
  it('화면 기준은 일간을 넣는다 — 기둥 자기 천간이 아니라', () => {
    // 갑자일주의 연주가 경오라면: 거법(경 on 오) = 목욕, 일간 기준(갑 on 오) = 사
    expect(unsungOf('경', '오')).toBe('목욕');
    expect(unsungByDayStem('갑', '오')).toBe('사');
  });
});
