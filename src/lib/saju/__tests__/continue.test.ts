import { describe, expect, it, vi } from 'vitest';
import { continueIfOwned } from '../paywall/continue';
import { veilSections } from '../paywall/catalog';

// 2026-12-27 플랜 5 W2 — 산 사람은 잠금 화면을 다시 보지 않는다. 덜 쓰인 편은 "쓰는 중" 이고, 이어 쓰기는 한 번만 돈다.
const preview = [
  { label: '민낯', title: '가', body: '본문' },
  { label: '인연', title: '나', body: '' },
  { label: '타이밍', title: '다', body: '' },
];
const full = preview.map(s => ({ ...s, body: s.body || '이어 쓴 본문' }));
const lock = (free = true) => ({ claim: vi.fn(async () => free), release: vi.fn(async () => {}) });

describe('덜 쓰인 풀이 이어 쓰기', () => {
  it('열린 사람 + 덜 쓰인 글 → 나머지를 쓰고 남긴다, 쓰는 중 표시를 걸었다 푼다', async () => {
    const l = lock(); const persist = vi.fn(async () => {});
    const r = await continueIfOwned({ reading: 'love', open: true, sections: preview, lock: l, writeRest: async () => full, persist });
    expect(r.state).toBe('complete');
    expect(r.sections.every(s => s.body)).toBe(true);
    expect(persist).toHaveBeenCalledOnce();
    expect(l.claim).toHaveBeenCalledOnce();
    expect(l.release).toHaveBeenCalledOnce();
  });

  it('다른 요청이 이미 쓰고 있으면 또 쓰지 않는다 — 덜 쓰인 그대로 돌려준다', async () => {
    const writeRest = vi.fn(async () => full);
    const r = await continueIfOwned({ reading: 'love', open: true, sections: preview, lock: lock(false), writeRest, persist: async () => {} });
    expect(r.state).toBe('writing');
    expect(writeRest).not.toHaveBeenCalled();
  });

  it('안 연 사람·다 쓰인 글·팔지 않는 풀이는 건드리지 않는다', async () => {
    const writeRest = vi.fn(async () => full);
    const a = { lock: lock(), writeRest, persist: async () => {} };
    expect((await continueIfOwned({ reading: 'love', open: false, sections: preview, ...a })).state).toBe('complete');
    expect((await continueIfOwned({ reading: 'love', open: true, sections: full, ...a })).state).toBe('complete');
    expect((await continueIfOwned({ reading: 'today', open: true, sections: preview, ...a })).state).toBe('complete');
    expect(writeRest).not.toHaveBeenCalled();
  });

  it('쓰다 실패해도 쓰는 중 표시는 푼다', async () => {
    const l = lock();
    const r = await continueIfOwned({ reading: 'love', open: true, sections: preview, lock: l, writeRest: async () => null, persist: async () => {} });
    expect(r.state).toBe('failed');
    expect(l.release).toHaveBeenCalledOnce();
  });
});

describe('잠금 줄과 쓰는 중', () => {
  it('열린 사람에게 덜 쓰인 편은 pending 이다 — locked 가 아니다 (결제 버튼을 다시 보이지 않는다)', () => {
    const out = veilSections('love', preview, true) as { pending?: boolean; locked?: boolean }[];
    expect(out.map(s => !!s.pending)).toEqual([false, true, true]);
    expect(out.some(s => s.locked)).toBe(false);
  });

  it('안 연 사람에게는 locked 다', () => {
    const out = veilSections('love', preview, false) as { pending?: boolean; locked?: boolean }[];
    expect(out.map(s => !!s.locked)).toEqual([false, true, true]);
    expect(out.some(s => s.pending)).toBe(false);
  });
});
