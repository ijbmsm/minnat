import { describe, it, expect } from 'vitest';
import { chemiOf, chemiTeaserTitle, cleanName, chemiOgPath } from '../chemi';
import type { CompatLevel, CompatRelation } from '../compat';

const LEVELS: CompatLevel[] = ['천생연분', '좋음', '보통', '노력 필요', '주의'];
const RELS: CompatRelation[] = ['friend', 'lover', 'coworker', 'family'];

describe('chemi', () => {
  it('모든 관계·단계에 판정 한 줄이 있다', () => {
    for (const r of RELS) for (const l of LEVELS) {
      const c = chemiOf({ score: 50, level: l }, r);
      expect(c.line.length).toBeGreaterThan(4);
    }
  });
  it('점수는 0~100 정수로 자른다', () => {
    expect(chemiOf({ score: 104.6, level: '천생연분' }).pct).toBe(100);
    expect(chemiOf({ score: -3, level: '주의' }).pct).toBe(0);
    expect(chemiOf({ score: 66.4, level: '좋음' }).pct).toBe(66);
  });
  it('미리보기 제목은 결론을 가린다', () => {
    expect(chemiTeaserTitle('민지')).toBe('민지님이랑 너, 케미 ██%');
    expect(chemiTeaserTitle(null)).toBe('나랑 너, 케미 ██%');
    expect(chemiTeaserTitle('  ')).toBe('나랑 너, 케미 ██%');
  });
  it('이름은 10자·꺾쇠 없이', () => {
    expect(cleanName('<b>아주아주아주긴이름입니다</b>')).toBe('b아주아주아주긴이름');
    expect(chemiOgPath('병', '술', '민지')).toContain('variant=vs');
    expect(chemiOgPath('병', '술')).not.toContain('name=');
  });
});
