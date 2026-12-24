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

  it('4문단(종합 2.4.0: 본문 / 더 들여다보기 / 근거 / 해볼 것)은 앞 두 문단을 펼친다', () => {
    const r = splitReadingBody('a.\n\nb.\n\nc.\n\nd.');
    expect(r.lead).toEqual(['a.', 'b.']);
    expect(r.why).toEqual(['c.']);
    expect(r.action).toBe('d.');
  });

  it('처방 줄이 붙은 3문단은 앞 두 문단이 본문, 나머지가 근거', () => {
    const r = splitReadingBody('지금은 쉬어.\n\n쉬는 법도 연습이야.\n\n불이 많아서 그래.', { hasRemedy: true });
    expect(r).toEqual({ lead: ['지금은 쉬어.', '쉬는 법도 연습이야.'], why: ['불이 많아서 그래.'], action: null });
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

describe('종합 풀이 깊이 (2.4.0)', () => {
  // 2026-12-24: 연애·직업도 4문단(더 들여다보기)으로 — "편이 얕다" 는 비평. 대운 흐름은 여전히 종합만
  it('종합·연애·직업은 4문단 규칙을 받고, 대운 흐름은 종합만 받는다', async () => {
    const { RICH_BODY_RULE } = await import('../voice');
    const { calcSajuServer } = await import('../server');
    const { buildFactSheet } = await import('../factsheet');
    const fp = calcSajuServer(1990, 6, 15, 14, 'female', 127, 0, 'midnight');
    const full = buildPrompt(buildFactSheet(fp, 'free', 'full', {}), { tier: 'free', type: 'full', sex: 'female' });
    expect(full.system).toContain(RICH_BODY_RULE);
    expect(full.system).toContain('인생 흐름');
    expect(full.user).toContain('[대운 흐름');
    expect(full.user).toContain('← 지금');
    const love = buildPrompt(buildFactSheet(fp, 'free', 'love', {}), { tier: 'free', type: 'love', sex: 'female' });
    expect(love.system).toContain(RICH_BODY_RULE);
    expect(love.user).not.toContain('[대운 흐름');
  });
});
