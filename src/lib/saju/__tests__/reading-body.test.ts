import { describe, it, expect } from 'vitest';
import { splitReadingBody, readingLead } from '../reading-body';
import { buildPrompt } from '../prompt';
import { buildCompatPrompt, analyzeCompat } from '../compat';

describe('splitReadingBody', () => {
  it('본문 / 근거 / 해볼 것 3문단', () => {
    const r = splitReadingBody('겉으론 괜찮은 척해.\n\n기운이 뜨거워서 그래.\n\n이번 주엔 한 번 쉬어 봐.');
    expect(r.lead).toEqual(['겉으론 괜찮은 척해.']);
    expect(r.why).toEqual(['기운이 뜨거워서 그래.']);
    expect(r.action).toBe('이번 주엔 한 번 쉬어 봐.');
  });

  it('근거가 두 문단이어도 사이는 전부 근거', () => {
    const r = splitReadingBody('a.\n\nb.\n\nc.\n\nd.');
    expect(r.lead).toEqual(['a.']);
    expect(r.why).toEqual(['b.', 'c.']);
    expect(r.action).toBe('d.');
  });

  it('처방 줄이 있으면 해볼 것 없이 나머지를 근거로', () => {
    const r = splitReadingBody('지금은 쉬어.\n\n불이 많아서 그래.', { hasRemedy: true });
    expect(r).toEqual({ lead: ['지금은 쉬어.'], why: ['불이 많아서 그래.'], action: null });
  });

  it('문단 구분이 없으면 접지 않는다', () => {
    const r = splitReadingBody('에너지 3/5. 오늘은 무난해. 점심엔 산책해 봐.');
    expect(r.why).toEqual([]);
    expect(r.action).toBeNull();
    expect(r.lead.join(' ')).toContain('산책');
  });

  it('발췌는 근거를 뺀다', () => {
    expect(readingLead('본문이야.\n\n병화 일간이라.\n\n해 봐.')).toBe('본문이야.');
  });
});

describe('공통 말투 규칙', () => {
  it('원국 풀이와 궁합 프롬프트가 같은 말투 블록을 쓴다', async () => {
    const { VOICE_RULES } = await import('../voice');
    const { calcSajuServer } = await import('../server');
    const { buildFactSheet } = await import('../factsheet');
    const fp = calcSajuServer(1999, 4, 4, 5, 'male', 127, 0, 'midnight');
    for (const type of ['full', 'love', 'career', 'today'] as const) {
      const fs = buildFactSheet(fp, 'free', type, {});
      expect(buildPrompt(fs, { tier: 'free', type, sex: 'male' }).system).toContain(VOICE_RULES);
    }
    const fp2 = calcSajuServer(1997, 3, 9, 3, 'female', 127, 40, 'midnight');
    const { analysis } = analyzeCompat(fp, fp2);
    const p = (f: typeof fp) => ({ stem: f.day.stem, branch: f.day.branch, element: '화' as const, bodyStrength: 'neutral' as const, yongsin: null });
    const compat = buildCompatPrompt({ relation: 'lover', personA: p(fp), personB: p(fp2), analysis } as Parameters<typeof buildCompatPrompt>[0]);
    expect(compat.system).toContain(VOICE_RULES);
  });
});
