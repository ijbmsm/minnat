import { describe, expect, it } from 'vitest';
import { nameSound, readName, linkOf, choOf } from '../name-sound';
import { todoProblem, titleProblem } from '../writing-standard';

describe('이름의 소리 오행', () => {
  it('첫소리로 기운을 정한다 (운해본)', () => {
    const s = nameSound('홍길동')!;
    expect(s.syllables.map(x => [x.char, x.cho, x.element])).toEqual([['홍', 'ㅎ', '토'], ['길', 'ㄱ', '목'], ['동', 'ㄷ', '화']]);
    expect(s.counts).toEqual({ 목: 1, 화: 1, 토: 1, 금: 0, 수: 0 });
  });
  it('된소리는 예사소리와 같은 기운, 빈칸·영문은 버린다', () => {
    expect(nameSound('빛 나 a')!.syllables.map(x => x.element)).toEqual(['수', '화']);
    expect(nameSound('꽃')!.syllables[0].element).toBe('목');
    expect(nameSound('Michael')).toBeNull();
  });
  it('가장 많은 소리 — 같으면 앞 글자', () => {
    expect(nameSound('마이클')!.top).toBe('수');
    expect(nameSound('박보검')!.top).toBe('수');
  });
  it('이웃 글자 사이: 살림·누름·같음', () => {
    expect(linkOf('목', '화')).toBe('살림');
    expect(linkOf('화', '목')).toBe('살림');
    expect(linkOf('목', '토')).toBe('누름');
    expect(linkOf('금', '금')).toBe('같음');
    expect(nameSound('홍길동')!.links.map(l => l.kind)).toEqual(['누름', '살림']);
  });
  it('사주와 맞대기: 돕는 이름 / 넘치는 쪽 / 겹치지 않음 / 정하기 어려움', () => {
    const s = nameSound('홍길동')!; // 토 목 화
    expect(readName(s, '화', '수').fit).toBe('helps');
    expect(readName(s, '수', '토').fit).toBe('heavy');
    expect(readName(s, '수', '금').fit).toBe('apart');
    expect(readName(s, null, null).fit).toBe('open');
  });
  it('문구가 글 기준을 지킨다 (제목은 명사 끝, 해볼 것은 정해진 끝)', () => {
    for (const name of ['홍길동', '마이클', '박보검', '이서연', '최수지']) {
      const s = nameSound(name)!;
      for (const [y, g] of [['화', '수'], ['수', '토'], ['금', '목'], [null, null]] as const) {
        const r = readName(s, y, g);
        expect(titleProblem(r.title)).toBeNull();
        expect(todoProblem(r.todo)).toBeNull();
      }
    }
  });
  it('받침에 따라 와/과', () => {
    expect(readName(nameSound('홍길동')!, '화', '수').flow).toContain("'홍'과 '길'");
    expect(readName(nameSound('고은비')!, '화', '수').flow).toContain("'고'와 '은'");
  });
  it('기운별 첫소리', () => {
    expect(choOf('수')).toEqual(['ㅁ', 'ㅂ', 'ㅍ']);
  });
});
