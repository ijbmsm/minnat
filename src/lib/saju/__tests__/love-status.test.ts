import { describe, expect, it } from 'vitest';
import { NATAL_FEATURES, readingCacheKey, loveStatusFromKey, LOVE_STATUSES } from '../features';
import { loveStatusNote } from '../prompt';
const { love: LOVE, career: CAREER } = NATAL_FEATURES;

describe('연애운의 지금 상황', () => {
  const now = new Date('2026-12-24T03:00:00Z');

  it('고르지 않으면 풀이 키가 예전과 같다 — 받아 둔 풀이의 다시 보기가 깨지지 않는다', () => {
    expect(readingCacheKey('k', LOVE, { now })).toBe('k:y2026');
    expect(readingCacheKey('k', LOVE, { now, loveStatus: null })).toBe('k:y2026');
  });

  it('고르면 키 끝에 붙고, 저장된 키에서 되읽는다 (고민이 같이 있어도)', () => {
    for (const s of LOVE_STATUSES) {
      const key = readingCacheKey('k', LOVE, { now, concern: '잘 맞을까', loveStatus: s });
      expect(key.endsWith(`:s${s}`)).toBe(true);
      expect(loveStatusFromKey(key)).toBe(s);
    }
    expect(loveStatusFromKey(readingCacheKey('k', CAREER, { now }))).toBeUndefined();
    expect(loveStatusFromKey(null)).toBeUndefined();
  });

  it('AI 에 넘기는 말은 고른 상황에서만 나온다', () => {
    expect(loveStatusNote(undefined)).toBe('');
    expect(loveStatusNote('dating')).toContain('연애 중');
    expect(loveStatusNote('single')).toContain('솔로');
  });
});

// 2026-12-24 플랜 P3 — "결혼했어요". 44세 역할: "아내가 보낸 링크인데 부부 생각을 안 했다", 새해 운세 12월 "끌리는 사람이 나타나기 쉬워요"
import { calcSajuServer } from '../server';
import { analyzeChart } from '../chart';
import { flowInputFromChart, monthFlow, yearFlow, dayFlow } from '../flow';
import { canonLines } from '../canon';
import { STEM_DATA } from '../constants';
import { loveLabel, isPartnered } from '../features';
import { parseRemembered, toRemembered } from '../remember';

describe('결혼한 사람 — 재료의 말이 바뀐다', () => {
  const fp = calcSajuServer(1990, 6, 15, 14, 'female', 127, 0, 'midnight');
  const chart = analyzeChart(fp);
  const NEW_PERSON = /인연이 들어오기|끌리는 사람이 나타나기|설레는 만남이 생기기/;
  const texts = (partner?: 'dating' | 'married') => {
    const inp = flowInputFromChart(chart, 'female', partner);
    const pts = [...yearFlow(inp, 2027, 10), ...monthFlow(inp, 2027), ...monthFlow(inp, 2028), ...dayFlow(inp, 2027, 3)];
    return pts.flatMap(p => p.reasons.love.map(r => r.text));
  };

  it('고르지 않으면 예전 문장 그대로다 (이 표본에 새 사람 문장이 실제로 있다)', () => {
    expect(texts().some(t => NEW_PERSON.test(t))).toBe(true);
  });

  it('기혼·연애 중이면 "새 사람이 나타난다" 는 문장이 재료에 하나도 없다', () => {
    for (const p of ['married', 'dating'] as const) {
      const ts = texts(p);
      expect(ts.filter(t => NEW_PERSON.test(t))).toEqual([]);
      expect(ts.some(t => (p === 'married' ? /부부 사이/ : /만나는 사람/).test(t))).toBe(true);
    }
  });

  it('점수는 상황과 상관없이 같다 — 말만 바뀐다', () => {
    const a = monthFlow(flowInputFromChart(chart, 'female'), 2027).map(p => p.scores.love);
    const b = monthFlow(flowInputFromChart(chart, 'female', 'married'), 2027).map(p => p.scores.love);
    expect(b).toEqual(a);
  });

  it('줄기에 기혼이라고 적히고, 고르지 않으면 예전 인연 줄이다', () => {
    const base = { stem: fp.day.stem, image: STEM_DATA[fp.day.stem].image, ratios: chart.advanced.strengths.ratios, bodyStrength: chart.advanced.bodyStrength,
      elements: chart.elements, tenGodCounts: chart.tenGodCounts, sex: 'female' as const, flow: flowInputFromChart(chart, 'female'), year: 2026, month: 12 };
    const married = canonLines({ ...base, love: 'married' }).join('\n');
    expect(married).toContain('결혼한 사람이다');
    expect(married).toContain('새 인연·끌리는 사람');
    expect(canonLines(base).join('\n')).toMatch(/인연: 짝을 뜻하는 글자가/);
  });

  it('편 이름은 기혼일 때 둘만 바뀐다', () => {
    expect(loveLabel('인연', 'married')).toBe('배우자');
    expect(loveLabel('피할 유형', 'married')).toBe('부딪히는 지점');
    expect(loveLabel('민낯', 'married')).toBe('민낯');
    expect(loveLabel('인연', 'dating')).toBe('인연');
    expect(isPartnered('single')).toBe(false);
  });

  it('상황은 생일과 같이 기억된다', () => {
    const r = toRemembered({ year: 2000, month: 1, day: 1, hour: null, minute: 0, sex: 'male', longitudeE: 127, dayBoundaryRule: 'midnight', applyHapHwa: false, love: 'married' });
    expect(parseRemembered(JSON.stringify(r))?.love).toBe('married');
    expect(parseRemembered(JSON.stringify({ ...r, love: 'whatever' }))?.love).toBeUndefined();
  });
});
