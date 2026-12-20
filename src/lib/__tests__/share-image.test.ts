import { describe, expect, it } from 'vitest';
import { canShareImageFile } from '@/lib/share-image';
import { iljuCardPath, iljuStoryPath } from '@/lib/saju/ilju';

describe('스토리 카드 공유', () => {
  it('9:16 카드 주소는 fmt=tall, 4:5 저장 카드와 같은 디자인이다', () => {
    const tall = new URL(iljuStoryPath('병', '술'), 'https://drinkplace.kr');
    const feed = new URL(iljuCardPath('병', '술'), 'https://drinkplace.kr');
    expect(tall.pathname).toBe('/api/saju/og');
    expect(tall.searchParams.get('fmt')).toBe('tall');
    expect(tall.searchParams.get('variant')).toBe('me');
    expect(tall.searchParams.get('style')).toBe(feed.searchParams.get('style'));
    expect(tall.searchParams.get('v')).toBe(feed.searchParams.get('v'));
    // 생년월일·이름은 주소에 절대 안 들어간다
    expect([...tall.searchParams.keys()].sort()).toEqual(['branch', 'fmt', 'stem', 'style', 'v', 'variant']);
  });

  it('파일 공유가 없는 환경(서버)에서는 저장 쪽으로 간다', () => {
    expect(canShareImageFile()).toBe(false);
  });
});
