import { describe, it, expect } from 'vitest';
import { findTerms, segment } from '@/lib/glossary';
import { sajuTermMatcher, leadJargon, SAJU_TERMS, sajuTerm } from '../plain-terms';

const m = sajuTermMatcher();
const terms = (t: string) => findTerms(t, m).map(h => h.term);

describe('사주 용어 밑줄', () => {
  it('풀이 글에서 용어를 찾는다', () => {
    expect(terms('경금 일간이 묘월에 태어나 사령신 갑목이 당령한 자리')).toEqual(['경금', '일간', '묘월', '사령신', '갑목', '당령']);
    expect(terms('편재와 정관이 함께 있어 신강한 편')).toEqual(['편재', '정관', '신강']);
    expect(terms('편재격 추정에 신약까지')).toEqual(['편재격', '신약']);
    expect(terms('도화살이 있고 역마가 움직여요')).toEqual(['도화살', '역마살']);
  });
  it('일상어 안의 같은 글자는 건드리지 않는다', () => {
    expect(terms('일주일 동안 일간지를 읽었다')).toEqual([]);
    expect(terms('상관없이 지켜보세요')).toEqual([]);
    expect(terms('사월 오월 유월')).toEqual([]);
  });
  it('한 구역에서 처음 나온 곳만 밑줄', () => {
    const used = new Set<string>();
    const segs = segment('일간이 강하고, 일간을 돕는 기운', m, used);
    expect(segs.filter(s => s.term).map(s => s.text)).toEqual(['일간']);
  });
  it('첫 문단 용어만 본다', () => {
    expect(leadJargon('요즘 마음이 바빠요.\n\n일간 경금이 묘월에…')).toEqual([]);
    expect(leadJargon('경금 일간이라 단단해요.\n\n둘째')).toEqual(['경금', '일간']);
  });
  it('사전 항목은 모두 짧은 뜻이 있고 겹치지 않는다', () => {
    const seen = new Set<string>();
    for (const t of SAJU_TERMS) {
      expect(t.short.length).toBeGreaterThan(5);
      expect(t.short.length).toBeLessThan(90);
      expect(seen.has(t.term)).toBe(false);
      seen.add(t.term);
    }
    expect(sajuTerm('일간')?.han).toBe('日干');
  });
});
