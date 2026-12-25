import { describe, expect, it } from 'vitest';
import { threadsPostAt, threadsPostOn, THREADS_START } from '../threads-post';

describe('스레드 자동 게시 글감', () => {
  const all = Array.from({ length: 72 }, (_, i) => threadsPostAt(i));

  it('72종이 전부 다르다 — 일주 60, 띠 12', () => {
    expect(new Set(all.map(p => p.text)).size).toBe(72);
    expect(all.filter(p => p.kind === 'ilju')).toHaveLength(60);
    expect(all.filter(p => p.kind === 'tti')).toHaveLength(12);
    expect(new Set(all.filter(p => p.kind === 'ilju').map(p => p.text.split('\n')[0])).size).toBe(60);
  });

  it('스레드 글자 한도(500) 안이고 링크는 우리 사이트 하나다', () => {
    for (const p of all) {
      expect(p.text.length).toBeLessThanOrEqual(500);
      expect(p.text.match(/https?:\/\/\S+/g)).toEqual([p.link]);
      expect(p.link.startsWith('https://drinkplace.kr/saju')).toBe(true);
      expect(p.link).toContain('from=threads');
    }
  });

  it('일주 글은 그림이 있고 띠 글은 링크 미리보기로 간다', () => {
    for (const p of all) expect(!!p.imageUrl).toBe(p.kind === 'ilju');
  });

  it('이틀 연속 같은 천간이 나오지 않는다 (같은 성격 글이 이어지지 않게)', () => {
    const ilju = all.filter(p => p.kind === 'ilju').map(p => p.text[0]);
    for (let i = 1; i < ilju.length; i++) expect(ilju[i]).not.toBe(ilju[i - 1]);
  });

  it('말투 — "~면 돼요" 를 쓰지 않는다', () => {
    for (const p of all) expect(p.text).not.toMatch(/면 돼요/);
  });

  it('날짜로 고른다 — 첫날이 0번, 73일째에 처음으로 돌아온다, 그 전날은 없다', () => {
    expect(threadsPostOn(THREADS_START)?.slot).toBe(0);
    expect(threadsPostOn('2026-12-27')?.slot).toBe(1);
    expect(threadsPostOn('2027-03-08')?.slot).toBe(0);
    expect(threadsPostOn('2026-12-25')).toBeNull();
  });
});
