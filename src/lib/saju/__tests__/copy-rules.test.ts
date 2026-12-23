/**
 * 사주 문장 검사 (copy-rules.ts) — 과장·투자 비유·밈·어색한 말·"기운" 되풀이가 다시 생기지 않게.
 * 2026-12-22 외부 검토 반영. 화면 고정 문구는 소스 전체를, 계산 문장은 여러 생일로 돌려 본다.
 */
import { describe, it, expect } from 'vitest';
import { join } from 'node:path';
import { findCopyIssues, findBannedCopy, polishCopy, giunCount, COPY_PROMPT_RULES } from '../copy-rules';
import { VOICE_RULES } from '../voice';
import { sajuSourceFiles, koreanPieces } from './copy-scan';
import { calcSajuServer } from '../server';
import { analyzeChart } from '../chart';
import { flowInputFromChart, yearFlow, monthFlow, dayFlow, plainText, FLOW_DOMAINS } from '../flow';
import { STOCK_VERDICT } from '../stock';
import { ROAST_ALL_LINES } from '../roast';
import { chartTraits } from '../chart-traits';
import { STEMS } from '../constants';

const ROOT = join(__dirname, '../../../..');

/** AI 에게 주는 지시문 — 금지어를 "쓰지 마" 로 일부러 담고 있어서 검사하지 않는다 */
const PROMPT_FILES = [
  'src/lib/saju/voice.ts', 'src/lib/saju/prompt.ts', 'src/lib/saju/copy-rules.ts', 'src/lib/saju/barnum.ts',
  'src/lib/saju/report2027-prompt.ts', 'src/lib/saju/compat.ts',
  'src/lib/saju/features/natal.ts', 'src/lib/saju/features/compat.ts', 'src/lib/saju/features/focus.ts',
  'src/lib/saju/features/index.ts', 'src/lib/saju/features/types.ts',
  // 용어 사전 — "~한 기운" 뜻풀이가 본업이다
  'src/lib/saju/plain-terms.ts',
];

describe('화면 고정 문구 — 사주 화면 소스의 한국어 문자열 전부', () => {
  it('과장·투자 비유·밈·어색한 말이 없고, "기운" 은 한 문장 한 번·한 덩어리 두 번까지', () => {
    const bad: string[] = [];
    for (const f of sajuSourceFiles(ROOT, PROMPT_FILES)) {
      for (const p of koreanPieces(f)) {
        const is = findCopyIssues(p.text);
        if (is.length) bad.push(`${p.file.replace(ROOT + '/', '')}:${p.line} [${is.map(x => x.label).join(', ')}] ${p.text.slice(0, 80)}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('하단 사이트 소개에 깨진 문장("처분만 세고")이 없다', () => {
    const pieces = koreanPieces(join(ROOT, 'src/components/site-footer.tsx')).map(p => p.text).join(' ');
    expect(pieces).not.toMatch(/처분만 세고/);
  });

  it('검사기가 소스를 실제로 읽는다 (빈 목록으로 통과하지 않게)', () => {
    const n = sajuSourceFiles(ROOT, PROMPT_FILES).flatMap(f => koreanPieces(f)).length;
    expect(n).toBeGreaterThan(500);
  });
});

describe('계산으로 만드는 문장 — 여러 생일', () => {
  const births: Array<[number, number, number, number, 'male' | 'female']> = [];
  for (let i = 0; i < 40; i++) births.push([1960 + i, (i % 12) + 1, (i * 7) % 27 + 1, (i * 5) % 24, i % 2 ? 'male' : 'female']);

  it('운 흐름 이유(화면에 그리는 꼴)는 금지어 없고 "기운" 한 번까지, 괄호 용어 없음', () => {
    const seen = new Set<string>();
    for (const [y, m, d, h, sex] of births) {
      const inp = flowInputFromChart(analyzeChart(calcSajuServer(y, m, d, h, sex, 127, 0, 'midnight')), sex);
      const points = [...yearFlow(inp, 2026, 3), ...monthFlow(inp, 2027), ...dayFlow(inp, 2027, 3)];
      for (const p of points) for (const dom of FLOW_DOMAINS) for (const r of p.reasons[dom]) seen.add(plainText(r.text));
    }
    expect(seen.size).toBeGreaterThan(20);
    for (const t of seen) {
      expect(findBannedCopy(t), t).toEqual([]);
      expect(giunCount(t), t).toBeLessThanOrEqual(1);
      expect(t, t).not.toMatch(/[()]/);
      expect(t, t).not.toMatch(/부담스러운/);
    }
  });

  it('인생 주가·팩폭·대표 카드 문장', () => {
    for (const v of Object.values(STOCK_VERDICT)) {
      expect(findCopyIssues(v.label)).toEqual([]);
      expect(findCopyIssues(v.line)).toEqual([]);
    }
    for (const l of ROAST_ALL_LINES) expect(findCopyIssues(l), l).toEqual([]);
    for (const stem of STEMS) {
      for (const ratios of [
        { 목: 0.5, 화: 0.3, 토: 0.1, 금: 0.1, 수: 0 },
        { 목: 0.05, 화: 0.15, 토: 0.6, 금: 0.1, 수: 0.1 },
        { 목: 0.2, 화: 0.2, 토: 0.2, 금: 0.2, 수: 0.2 },
      ]) {
        const t = chartTraits(stem, ratios, 'strong', '태양');
        expect(findCopyIssues(t.detail), t.detail).toEqual([]);
        expect(t.detail).not.toMatch(/\((비겁|식상|재성|관성|인성)\)/);
      }
    }
  });
});

describe('검사기 자체', () => {
  it('검토에서 나온 문장을 잡는다', () => {
    const hits = (t: string) => findCopyIssues(t).map(x => x.label);
    expect(hits('저점 매수 구간')).toContain('매수·매도');
    expect(hits('인생 최고점 44세 · 77점')).toContain('인생 최고점');
    expect(hits('고집 꺾으려면 소주 세 병은 필요해요.')).toContain('소주 N병');
    expect(hits('태양(병화) 글자를 타고났지만')).toContain('글자를 타고나다');
    expect(hits('신강(추정) · 정인격(추정)')).toContain('(추정) 괄호');
    expect(hits('부담스러운 불(화) 기운이 커져요')).toContain('부담스러운 ~ 기운');
    expect(hits('오늘은 밖으로 뻗는 기운이 붙어서 미뤄 둔 일을 쳐내기 좋아.')).toEqual(expect.arrayContaining(['기운이 붙다', '쳐내다']));
    expect(hits('이번엔 반드시 잘 돼.')).toContain('반드시');
    expect(hits('기운이 커지고 기운이 들어와서 좋아.')).toContain('한 문장에 기운 두 번');
    expect(hits('불 기운. 물 기운. 흙 기운.')).toContain('기운 3번');
  });

  it('평범한 문장은 통과', () => {
    for (const t of [
      '오늘은 평소 리듬을 크게 바꾸기보다, 하던 걸 이어가는 쪽이 좋아 보여요.',
      '불(火) 기운이 강하게 잡혀서 마음이 조금 앞설 수 있어요.',
      '계약 조건 한 번 더 읽고 서명해요.',
      '해마다 운 점수를 주가처럼 그린 참고용 그림이에요.',
    ]) expect(findCopyIssues(t), t).toEqual([]);
  });

  it('polishCopy — 저장된 풀이에서 뜻이 안 바뀌는 말만 바꾼다', () => {
    expect(polishCopy('지금은 저점 매수 구간이야.')).toBe('지금은 다시 오르기 전 준비 구간이야.');
    expect(polishCopy('인생 최고점은 40대야.')).toBe('가장 높은 흐름은 40대야.');
    expect(polishCopy('밖으로 뻗는 기운이 붙어서 좋아.')).toBe('밖으로 뻗는 힘이 붙어서 좋아.');
    expect(polishCopy('신강(추정) · 정인격(추정)')).toBe('신강 · 정인격');
    expect(polishCopy('태양 글자를 타고났지만')).toBe('태양 성향을 타고났지만');
    expect(polishCopy('미뤄 둔 일을 쳐내기 좋아.')).toBe('미뤄 둔 일을 정리하기 좋아.');
    expect(polishCopy('서명 전 반드시 다시 읽어 봐.')).toBe('서명 전 꼭 다시 읽어 봐.');
    // 문장 구조를 같이 고쳐야 하는 말은 건드리지 않는다
    expect(polishCopy('무조건 잘 돼.')).toBe('무조건 잘 돼.');
    expect(polishCopy('')).toBe('');
  });

  it('AI 말투 규칙에 들어가 있다', () => {
    expect(VOICE_RULES).toContain(COPY_PROMPT_RULES);
  });
});

// 2026-12-23 기준(docs/saju-style.md): 사주 화면 고정 문구는 해요체 하나, im-not-ai(MIT) 가 "바꾼다" 고 한 낱말 없음
describe('말투 기준 — 해요체·번역투', async () => {
  const { STYLE_EXCLUDE, styleIssuesOf } = await import('./style-scan');
  const { findSpeechIssues } = await import('../speech');
  it('사주 화면 소스의 모든 완결 문장이 해요체이고 AI 티 낱말이 없다', () => {
    const bad: string[] = [];
    for (const f of sajuSourceFiles(ROOT, STYLE_EXCLUDE)) {
      for (const p of koreanPieces(f)) {
        const is = styleIssuesOf(p.text);
        if (is.length) bad.push(`${p.file.replace(ROOT + '/', '')}:${p.line} ${is.join(' | ')}`);
      }
    }
    expect(bad).toEqual([]);
  });
  it('검사기가 실제로 잡는다', () => {
    expect(findSpeechIssues('오늘 일진이 내 일지와 충입니다.').map(i => i.kind)).toEqual(['합쇼체']);
    expect(findSpeechIssues('고집과 방향성이 강함.').map(i => i.kind)).toEqual(['명사형']);
    expect(findSpeechIssues('쇠처럼 끊고 다듬어.').map(i => i.kind)).toEqual(['반말']);
    expect(findSpeechIssues('큰 나무처럼 곧게 자란다.').map(i => i.kind)).toEqual(['해라체']);
    expect(findSpeechIssues('오래 편하게 가는 사이로 봐요.').map(i => i.kind)).toEqual(['봐요체']);
    expect(findSpeechIssues('태어난 해의 두 글자.')).toHaveLength(1);
    expect(findSpeechIssues('태어난 해의 기운.').map(i => i.kind)).toEqual(['끊긴 문장']);
    expect(findSpeechIssues('오래 편하게 가는 사이예요. 같이 정하면 좋아요.')).toEqual([]);
  });
});
