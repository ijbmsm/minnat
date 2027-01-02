import { describe, expect, it } from 'vitest';
import { teaserOf } from '../report2027';
import { reportDataFor } from '../report2027-server';

/** 지어낸 생일 여럿 — 무료 결과의 내 달 둘이 손님이 읽을 문장으로 나오는지 */
const people = Array.from({ length: 240 }, (_, i) => ({
  year: 1980 + (i % 24), month: 1 + (i * 5) % 12, day: 1 + (i * 7) % 28, hour: i % 2 ? null : (i * 3) % 24, minute: 0,
  sex: i % 3 ? 'female' as const : 'male' as const, longitudeE: 127, dayBoundaryRule: 'midnight' as const,
}));

describe('무료 결과 — 가장 높은 달과 낮은 달의 줄', () => {
  it('누구에게나 한 줄 이상, 토막말·명리 용어·되풀이 없이 나온다', () => {
    for (const p of people) {
      const t = teaserOf(reportDataFor(p));
      for (const lines of [t.taste.lines!, t.low.lines!]) {
        expect(lines.length, JSON.stringify(p)).toBeGreaterThan(0);
        // 모든 줄이 "~기 쉬워요" 로 끝나면 기계가 쓴 글 같다
        expect(lines.filter(l => l.text.endsWith('기 쉬워요')).length, lines.map(l => l.text).join(' / ')).toBeLessThanOrEqual(1);
        expect(new Set(lines.map(l => l.text)).size).toBe(lines.length);
        for (const l of lines) { expect(l.text).toMatch(/요$/); expect(l.text).not.toMatch(/[·()]|기운/); }
      }
    }
  });
});
