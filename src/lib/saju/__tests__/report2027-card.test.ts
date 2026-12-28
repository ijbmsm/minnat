import { describe, expect, it } from 'vitest';
import { SIPSHIN } from '../constants';
import { SEUN_PHRASE } from '../plain-flow';
import { graphCardCode, graphCardLines, graphCardPath, graphCardPeak, parseGraphCardCode } from '../report2027-card';
import { ridgeShape, ridgeSvg } from '../ridge-shape';

const totals = [62, 48, 45, 66, 70, 71, 78, 60, 62, 64, 44, 38];
const teaser = { phrase: SEUN_PHRASE['정재'], score: 81, best: [4, 7], worst: 12, totals };

describe('그래프 카드 코드', () => {
  it('해의 문구는 십신마다 달라야 한다 (문구로 십신 번호를 되찾는다)', () => {
    expect(new Set(SIPSHIN.map(s => SEUN_PHRASE[s])).size).toBe(SIPSHIN.length);
  });

  it('만든 코드를 읽으면 같은 값이 나온다', () => {
    const code = graphCardCode(teaser)!;
    expect(code).toBe('5_81_4-7_12_62-48-45-66-70-71-78-60-62-64-44-38');
    expect(parseGraphCardCode(code)).toEqual({ sipshin: '정재', score: 81, best: [4, 7], worst: 12, totals });
  });

  it('주소에는 숫자와 구분 기호만 들어간다', () => {
    expect(graphCardCode(teaser)).toMatch(/^[\d_-]+$/);
    expect(graphCardPath(graphCardCode(teaser)!)).toContain('variant=graph');
  });

  it('표에 없는 문구·모자란 달은 코드를 만들지 않는다', () => {
    expect(graphCardCode({ ...teaser, phrase: '아무 말' })).toBeNull();
    expect(graphCardCode({ ...teaser, totals: totals.slice(0, 11) })).toBeNull();
    expect(graphCardCode({ ...teaser, best: [4] })).toBeNull();
  });

  it('이상한 코드는 받지 않는다', () => {
    for (const bad of [null, '', 'abc', '5_81_7-4_12_' + totals.join('-'), '5_81_4-7_13_' + totals.join('-'), '5_81_4-7_4_' + totals.join('-'),
      '5_81_4-7_12_' + totals.slice(1).join('-'), '5_81_4-7_12_' + totals.join('-') + '<b>']) {
      expect(parseGraphCardCode(bad)).toBeNull();
    }
  });
});

describe('그래프 카드 글', () => {
  it('높은 해는 상위 %, 가운데 아래는 순위를 붙이지 않는다', () => {
    const hi = graphCardLines(parseGraphCardCode(graphCardCode(teaser)!)!);
    expect(hi.head).toBe('81점, 차곡차곡 모으고 살림을 다지는 해');
    expect(hi.rank.bold).toMatch(/^상위 \d+%$/);
    expect(hi.bestText).toBe('4월·7월');
    expect(hi.worstText).toBe('12월');
    const low = graphCardLines({ ...parseGraphCardCode(graphCardCode(teaser)!)!, score: 40 });
    expect(low.rank.bold).toBe('');
    expect(low.rank.before).toContain('평균보다 낮은 해');
  });

  it('깃발은 가장 높은 달에 꽂는다', () => {
    expect(graphCardPeak(parseGraphCardCode(graphCardCode(teaser)!)!)).toBe(6);
  });
});

describe('능선 모양', () => {
  it('칸마다 꼭짓점이 하나, 높은 점수가 위에 있다', () => {
    const s = ridgeShape(totals)!;
    expect(s.pts).toHaveLength(12);
    expect(s.pts[6][1]).toBeLessThan(s.pts[11][1]);
    expect(ridgeShape([50])).toBeNull();
  });

  it('카드용 그림에는 글자가 없다', () => {
    const svg = ridgeSvg(totals, { ink: '#1F1B17', seal: '#B3261E', peak: 6 })!;
    expect(svg).not.toContain('<text');
    expect(svg).toContain('feTurbulence');
    expect(ridgeSvg(totals, { ink: '#1F1B17', seal: '#B3261E', peak: 6, brush: false })).not.toContain('filter="url');
  });
});
