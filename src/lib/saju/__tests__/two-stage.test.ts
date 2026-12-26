import { describe, it, expect } from 'vitest';
import { freeCount, isIncomplete, isTwoStage, mergeRest, previewMaxTokens, previewSuffix, restSuffix } from '../paywall/two-stage';
import { veilSections, FREE_LABELS } from '../paywall/catalog';
import { SECTION_TITLES } from '../sections';
import { freeDailyLimit } from '../credits';

const preview = (reading: 'love' | 'full'): { label: string; title: string; body: string; locked?: boolean; shape?: 'lmr' | 'todos' }[] => SECTION_TITLES[reading].map(label => ({
  label, title: `${label} 제목`, body: FREE_LABELS[reading].includes(label) ? `${label} 본문` : '',
}));

describe('두 단계로 쓰기 (2026-12-24) — 사지 않은 사람에게는 무료 편만 쓴다', () => {
  it('파는 풀이만 두 단계다. 오늘의 사주는 한 번에 쓴다', () => {
    for (const t of ['full', 'love', 'career', 'compat']) expect(isTwoStage(t)).toBe(true);
    expect(isTwoStage('today')).toBe(false);
  });
  it('맛보기 지시: 무료 편만 본문을 쓰고 나머지는 제목만 쓰라고 한다', () => {
    const s = previewSuffix('love', SECTION_TITLES.love);
    expect(s).toContain('body 는 다음 섹션만 써: 민낯.');
    for (const l of ['인연', '타이밍', '피할 유형', '무기']) expect(s).toContain(l);
    expect(freeCount('love', SECTION_TITLES.love)).toBe(1);
    expect(freeCount('full', SECTION_TITLES.full)).toBe(3);
  });
  it('맛보기만 쓴 상태를 알아본다', () => {
    expect(isIncomplete('love', preview('love'))).toBe(true);
    expect(isIncomplete('love', preview('love').map(x => ({ ...x, body: 'x' })))).toBe(false);
    expect(isIncomplete('today', [{ title: 't', body: '' }])).toBe(false);
  });
  it('이어 쓰기 지시: 이미 쓴 편을 넘기고, 남은 편의 제목을 그대로 쓰라고 한다', () => {
    const s = restSuffix(preview('love'));
    expect(s).toContain('민낯 본문');
    expect(s).toContain('- 인연: 인연 제목');
    expect(s).toContain('이 5개 섹션만'); // 네 편 + 끝의 해볼 것
  });
  it('이어 쓴 본문을 제자리에 넣고, 먼저 보여 준 제목은 바꾸지 않는다', () => {
    const cur = preview('love');
    const rest = ['인연', '타이밍', '피할 유형', '무기', '해볼 것'].map(label => ({ label, title: '바뀐 제목', body: `${label} 새 본문`, shape: label === '해볼 것' ? 'todos' as const : 'lmr' as const }));
    const out = mergeRest(cur, rest)!;
    // 이어 쓴 편의 모양 표시가 따라온다 — 빠지면 화면이 근거 문단을 해볼 것 칸에 그린다
    expect(out.find(x => x.label === '무기')!.shape).toBe('lmr');
    expect(out.find(x => x.label === '해볼 것')!.shape).toBe('todos');
    expect(out.map(x => x.title)).toEqual(cur.map(x => x.title));
    expect(out.find(x => x.label === '무기')!.body).toBe('무기 새 본문');
    expect(out.find(x => x.label === '민낯')!.body).toBe('민낯 본문');
  });
  it('한 편이라도 빠지면 합치지 않는다 (다시 써야 한다)', () => {
    expect(mergeRest(preview('love'), [{ label: '인연', title: 't', body: 'b' }])).toBeNull();
  });
  it('맛보기 호출은 전체보다 적게 받는다', () => {
    expect(previewMaxTokens(11600, 11, 3)).toBeLessThan(11600);
    expect(previewMaxTokens(6090, 5, 1)).toBeLessThan(6090 / 2);
  });
  // 2026-12-27: 예전에는 잠긴 줄(locked)로 내려서 돈을 낸 사람이 결제 버튼을 또 봤다 → "쓰는 중"(pending)으로
  it('산 사람이라도 아직 안 쓰인 편은 빈 채로 그리지 않는다 — 쓰는 중으로 둔다', () => {
    const out = veilSections('love', preview('love'), true) as { label?: string; locked?: boolean; pending?: boolean }[];
    expect(out.filter(x => x.pending).map(x => x.label)).toEqual(['인연', '타이밍', '피할 유형', '무기', '해볼 것']);
    expect(out.some(x => x.locked)).toBe(false);
    expect(out[0].pending).toBeUndefined();
  });
  it('계정당 하루 새 풀이는 기본 3편', () => {
    expect(freeDailyLimit()).toBe(3);
  });
});
