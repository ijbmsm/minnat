/**
 * 사주 글 기준 한 벌 (writing-standard.ts) — 세 지시문이 같은 블록을 쓰는지, 칸 고치기, 쉬운 이름 하나.
 */
import { describe, it, expect } from 'vitest';
import {
  WRITING_STANDARD_RULES, SIPSHIN_GLOSS, TERM_GLOSS, FALLBACK_TODO, GRADES, TONE_GRADE, CLOSING_LABEL,
  fitSections, fitSection, scoreInProse, titleProblem, todoProblem, slotRulesText, type FitNote,
} from '../writing-standard';
import { VOICE_RULES, NATAL_BODY_RULE, RICH_BODY_RULE, COMPAT_BODY_RULE } from '../voice';
import { REPORT_SYSTEM } from '../report2027-prompt';
import { NATAL_FEATURES, COMPAT_FEATURE } from '../features';
import { SIPSHIN_PLAIN } from '../plain-flow';
import { SIPSHIN_DESC } from '../interpret';
import { SAJU_TERMS } from '../plain-terms';
import { REPORT_DOMAIN_LABEL } from '../report2027';
import { FLOW_DOMAINS } from '../flow';
import { WRAPPED_DOMAIN_TONE } from '../wrapped';

describe('세 지시문이 같은 글 기준을 쓴다', () => {
  it('원국·궁합(VOICE_RULES)과 2027 새해 운세(REPORT_SYSTEM) 둘 다 같은 블록을 담는다', () => {
    expect(VOICE_RULES).toContain(WRITING_STANDARD_RULES);
    expect(REPORT_SYSTEM).toContain(WRITING_STANDARD_RULES);
  });
  it('본문 구조는 칸 사전에서 나온다 (길이 숫자를 지시문마다 따로 적지 않는다)', () => {
    expect(RICH_BODY_RULE).toContain(slotRulesText('long'));
    expect(NATAL_BODY_RULE).toContain(slotRulesText('short'));
    expect(COMPAT_BODY_RULE).toContain(slotRulesText('long', { compat: true })); // 2026-12-24: 궁합도 긴 풀이
  });
  it('지시문이 "~하는 편이에요" 를 기본 말끝으로 권하지 않는다 (검사기 barnum 과 부딪히던 것)', () => {
    for (const t of [VOICE_RULES, REPORT_SYSTEM]) expect(t).not.toMatch(/대신[^\n]{0,20}~하는 편이에요/);
  });
  it('2027 새해 운세는 점수 숫자를 허용하지 않는다', () => {
    expect(REPORT_SYSTEM).not.toMatch(/점수[^\n]{0,40}(한 번만 써도 돼요|한 번까지예요)/);
  });
});

describe('칸 고치기 (fitSections)', () => {
  const labels = NATAL_FEATURES.love.sections.map(s => s.label);
  const body = (lead: string, why: string, todo: string) => `${lead}\n\n${why}\n\n${todo}`;

  it('점수 숫자가 든 문장은 빼고 나머지는 둔다', () => {
    const notes: FitNote[] = [];
    const s = fitSection({ label: '민낯', title: '좋아하면 직진', body: body('마음이 먼저 움직여요. 연애 점수는 82점이에요.', '근거예요.', '다음 연락은 하루 두고 답해 보세요.') }, notes);
    expect(s.body).not.toMatch(/82점/);
    expect(s.body).toMatch(/마음이 먼저 움직여요/);
    expect(notes.some(n => n.what.startsWith('점수 숫자'))).toBe(true);
  });
  // 3.0.0 (2026-12-25 플랜 P2): 편은 결론·더 들여다보기·근거 세 칸. 해볼 것은 풀이 끝 한 편에 세 가지
  it('편에는 해볼 것을 채우지 않는다 — 문단이 모자라면 적어만 둔다', () => {
    const notes: FitNote[] = [];
    const s = fitSection({ label: '무기', title: '웃음이 무기', body: '결론만 왔어요.' }, notes);
    expect(s.body).toBe('결론만 왔어요.');
    expect(s.shape).toBeUndefined();
    expect(notes[0].what).toBe('문단 1개');
  });
  it('세 문단 편은 새 모양(lmr)으로 표시된다', () => {
    const s = fitSection({ label: '민낯', title: '좋아하면 직진', body: body('결론이에요.', '더 들여다봐요.', '근거예요.') }, []);
    expect(s.shape).toBe('lmr');
  });
  it('해볼 것 편은 세 줄로 맞춘다 — 번호·글머리를 떼고, 넷째 줄부터는 버린다', () => {
    const notes: FitNote[] = [];
    const s = fitSection({ label: CLOSING_LABEL, title: '이것만 해 보세요', body: '1. 먼저 말해 보세요.\n- 하나를 줄여 보세요.\n\n3) 봄에 움직여 보세요.\n넷째 줄이에요.' }, notes);
    expect(s.shape).toBe('todos');
    expect(s.body.split('\n')).toEqual(['먼저 말해 보세요.', '하나를 줄여 보세요.', '봄에 움직여 보세요.']);
    expect(notes).toEqual([]);
  });
  it('연애운·직업운·궁합은 해볼 것 편으로 끝나고, 종합은 처방으로 끝난다', () => {
    for (const t of ['love', 'career'] as const) expect(NATAL_FEATURES[t].sections.at(-1)?.label).toBe(CLOSING_LABEL);
    expect(COMPAT_FEATURE.sections.at(-1)?.label).toBe(CLOSING_LABEL);
    expect(NATAL_FEATURES.full.sections.at(-1)?.label).toBe('처방');
    expect(NATAL_FEATURES.full.sections.some(s => s.label === CLOSING_LABEL)).toBe(false);
  });
  it('처방 한 줄이 붙은 섹션은 건드리지 않는다', () => {
    const notes: FitNote[] = [];
    const b = '본문이에요.\n\n더 보기예요.\n\n근거예요.\n\n색: 초록 · 숫자: 3, 8 · 방향: 동쪽 · 오늘 할 것: 산책';
    expect(fitSection({ label: '처방', title: '초록을 곁에', body: b }, notes).body).toBe(b);
  });
  it('오늘의 사주 "에너지 N/5." 머리표는 점수로 치지 않는다 (화면이 떼어 점으로 그린다)', () => {
    const notes: FitNote[] = [];
    const s = fitSection({ label: '에너지', title: '가벼운 하루', body: '에너지 4/5. 말이 잘 통하는 날이에요.' }, notes);
    expect(s.body).toMatch(/^에너지 4\/5\./);
  });
  it('라벨 순서를 바로잡고, 모르는 라벨은 빼고, 빠진 칸은 적어 둔다', () => {
    const secs = [...labels].reverse().slice(0, labels.length - 1).map(l => ({ label: l, title: `${l} 제목`, body: body('결론이에요.', '근거예요.', '하루 두고 답해 보세요.') }));
    secs.push({ label: '엉뚱한', title: 'x', body: 'y' });
    const { sections, notes } = fitSections(secs, labels);
    expect(sections.map(s => s.label)).toEqual(labels.filter(l => secs.some(s => s.label === l)));
    expect(notes.map(n => n.what)).toEqual(expect.arrayContaining(['칸 빠짐', '모르는 라벨·중복이라 뺌']));
  });
  it('라벨 없이 온 칸은 순서대로 자리를 채운다', () => {
    const secs = labels.map(() => ({ title: '제목', body: body('결론이에요.', '근거예요.', '하루 두고 답해 보세요.') }));
    expect(fitSections(secs, labels).sections.map(s => s.label)).toEqual(labels);
  });
});

describe('기본 문장도 기준을 지킨다', () => {
  it('모든 칸 라벨에 기본 해볼 것이 있고, 말끝이 "~해 보세요 / ~하는 게 좋아요" 다', () => {
    const natal = (['full', 'love', 'career'] as const).flatMap(t => NATAL_FEATURES[t].sections.map(s => s.label)).filter(l => l !== '처방' && l !== CLOSING_LABEL);
    const compat = COMPAT_FEATURE.sections.map(s => s.label).filter(l => l !== CLOSING_LABEL);
    for (const l of [...natal, ...compat]) {
      expect(FALLBACK_TODO[l], l).toBeTruthy();
      for (const s of FALLBACK_TODO[l].split(/(?<=[.])\s+/)) expect(todoProblem(s), `${l}: ${s}`).toBeNull();
      expect(scoreInProse(FALLBACK_TODO[l])).toBeNull();
    }
  });
});

describe('작은 검사들', () => {
  it('점수 숫자', () => {
    expect(scoreInProse('6월 일 점수가 76점으로')).toBe('76점');
    expect(scoreInProse('케미 72%')).toBe('72%');
    expect(scoreInProse('2027년 4월쯤')).toBeNull();
  });
  it('제목 모양 — 명사로 끝나는 짧은 말', () => {
    expect(titleProblem('한 만큼 돌려받는 해')).toBeNull();
    expect(titleProblem('꾸준한 돈에 부수입이 붙어요')).toBe('문장으로 끝남');
    expect(titleProblem('이름이 붙는 해.')).toBe('마침표');
  });
  it('해볼 것 말끝', () => {
    expect(todoProblem('6월 첫 주에 꺼내 보세요.')).toBeNull();
    expect(todoProblem('만나서 하는 게 좋아요.')).toBeNull();
    expect(todoProblem('바로 연락하세요.')).toBe('시키는 말');
    expect(todoProblem('묶어 두면 편해요.')).toBe('말끝');
  });
});

describe('이름 한 벌', () => {
  it('십신 쉬운 이름은 사전 하나 — 화면 칩(plain-flow)과 설명표(interpret)가 같다', () => {
    expect(SIPSHIN_PLAIN).toBe(SIPSHIN_GLOSS);
    for (const [k, v] of Object.entries(SIPSHIN_GLOSS)) expect(SIPSHIN_DESC[k as keyof typeof SIPSHIN_DESC].short).toBe(v);
  });
  it('눌러 보는 용어 설명(plain-terms)이 같은 쉬운 이름을 담는다', () => {
    for (const [term, gloss] of Object.entries(TERM_GLOSS)) {
      const t = SAJU_TERMS.find(x => x.term === term);
      if (!t) continue;
      expect(t.short, term).toContain(gloss);
    }
  });
  it('위험한 뜻풀이가 없다 (편재 = 투기 같은 말)', () => {
    expect(Object.values(TERM_GLOSS).join(' ')).not.toMatch(/투기|도박/);
    expect(Object.values(SIPSHIN_DESC).map(d => d.short).join(' ')).not.toMatch(/투기/);
  });
  it('분야 이름은 일 · 돈 · 연애, 화면 순서도 같다', () => {
    expect(Object.values(REPORT_DOMAIN_LABEL)).toEqual(['일', '돈', '연애']);
    expect(FLOW_DOMAINS).toEqual(['total', 'career', 'money', 'love']);
  });
  it('등급 이름은 네 가지 하나 — 연말 카드도 같은 말', () => {
    expect(Object.values(TONE_GRADE)).toEqual([...GRADES]);
    expect(WRAPPED_DOMAIN_TONE).toEqual(TONE_GRADE);
  });
});
