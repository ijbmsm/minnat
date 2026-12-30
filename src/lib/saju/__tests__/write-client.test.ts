import { afterEach, describe, expect, it, vi } from 'vitest';
import { call } from '../call';
import { resumeReading, writeReading } from '../write-client';

type Step = { status?: number; json?: unknown; html?: string } | 'cut';
function server(steps: Step[]) {
  const sent: Record<string, unknown>[] = [];
  vi.stubGlobal('fetch', vi.fn(async (_u: string, init?: RequestInit) => {
    sent.push(init?.body ? JSON.parse(init.body as string) as Record<string, unknown> : {});
    const s = steps[Math.min(sent.length - 1, steps.length - 1)];
    if (s === 'cut') throw new TypeError('Failed to fetch');
    return new Response(s.html ?? JSON.stringify(s.json ?? {}), { status: s.status ?? 200 });
  }));
  return sent;
}
afterEach(() => vi.unstubAllGlobals());
const DONE = { json: { sections: [{ body: '글' }] } };
const base = { url: '/x', payload: { a: 1 }, sleep: async () => {} };

describe('call — 실패의 종류', () => {
  it.each([
    [{ status: 500, html: '<html>' }, 'server'], ['cut', 'network'], [{ status: 401 }, 'login'], [{ status: 429, json: { error: 'daily_limit', message: '오늘은 여기까지예요' } }, 'limit'],
    [{ status: 429 }, 'crowded'], [{ status: 404 }, 'missing'], [{ status: 200, html: '<html>' }, 'server'],
  ] as [Step, string][])('%j → %s', async (step, kind) => {
    server([step]);
    const r = await call('/x', { body: {} });
    expect(r.ok ? 'ok' : r.kind).toBe(kind);
    if (!r.ok) expect(r.message).toMatch(/[가-힣]/);
  });
  it('서버가 준 영문 코드는 화면에 내보내지 않는다', async () => {
    server([{ status: 500, json: { error: 'unauthorized' } }]);
    const r = await call('/x');
    expect(r.ok ? '' : r.message).not.toContain('unauthorized');
  });
});

describe('writeReading', () => {
  it('바로 받으면 한 번만 청한다', async () => {
    const sent = server([DONE]);
    expect((await writeReading({ ...base, poll: 'peek' })).result.ok).toBe(true);
    expect(sent).toHaveLength(1);
  });
  it('끊기면 새로 쓰지 않고 저장됐는지만 묻는다', async () => {
    const sent = server(['cut', { status: 202, json: { generating: true } }, DONE]);
    const w = await writeReading({ ...base, poll: 'peek' });
    expect([w.result.ok, w.tries]).toEqual([true, 2]);
    expect(sent.slice(1).every(b => b.peek === true)).toBe(true);
  });
  it('궁합은 같은 요청을 다시 보낸다', async () => {
    const sent = server([{ status: 409 }, { status: 409 }, DONE]);
    expect((await writeReading({ ...base, poll: 'repost' })).result.ok).toBe(true);
    expect(sent.some(b => 'peek' in b)).toBe(false);
  });
  it('쓰는 사람이 없다고 두 번 들으면 그만둔다', async () => {
    const sent = server(['cut', { status: 202, json: { generating: false } }]);
    const w = await writeReading({ ...base, poll: 'peek' });
    expect(w.result.ok).toBe(false);
    expect(sent).toHaveLength(3);
  });
  it('로그인이 풀리면 바로 멈춘다', async () => {
    const sent = server(['cut', { status: 401 }]);
    const w = await writeReading({ ...base, poll: 'peek' });
    expect(w.result.ok ? '' : w.result.kind).toBe('login');
    expect(sent).toHaveLength(2);
  });
  it('계속 못 닿으면 다섯 번 만에 끊겼다고 말한다', async () => {
    const sent = server(['cut']);
    const w = await writeReading({ ...base, poll: 'repost' });
    expect(w.result.ok ? '' : w.result.kind).toBe('network');
    expect(sent).toHaveLength(6);
  });
  it('화면을 떠나면 더 묻지 않는다', async () => {
    const sent = server(['cut', DONE]);
    await writeReading({ ...base, poll: 'peek', alive: () => false });
    expect(sent).toHaveLength(1);
  });
  it('쓰는 중이 아니면 이어 기다리지 않는다', async () => {
    server([{ status: 202, json: { generating: false } }]);
    expect(await resumeReading({ ...base, poll: 'peek' })).toBeNull();
  });
});
