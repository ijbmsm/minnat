import { describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import { ANON_LIMIT, takeAnon } from '../anon-today';

function db(broken = false) {
  const n = new Map<string, number>();
  return { n, take: async (w: string, l: number) => { if (broken) return null; const c = n.get(w) ?? 0; if (c >= l) return false; n.set(w, c + 1); return true; }, giveBack: async (w: string) => { n.set(w, (n.get(w) ?? 1) - 1); } };
}
describe('로그인 없는 오늘의 사주 횟수', () => {
  it('기기마다 하루 한 번, 같은 IP 의 다른 기기는 막히지 않는다', async () => {
    const d = db();
    expect((await takeAnon({ device: 'a', ip: 'i' }, d)).ok).toBe(true);
    expect(await takeAnon({ device: 'a', ip: 'i' }, d)).toEqual({ ok: false, reason: 'anon_used' });
    expect((await takeAnon({ device: 'b', ip: 'i' }, d)).ok).toBe(true);
    expect(d.n.get('i')).toBe(2); // 막힌 요청은 IP 몫을 쓰지 않는다
  });
  it('쿠키를 지워 가며 불러도 IP 상한에서 멈춘다', async () => {
    const d = db(); let ok = 0;
    for (let i = 0; i < 20; i++) if ((await takeAnon({ device: `d${i}`, ip: 'i' }, d)).ok) ok++;
    expect(ok).toBe(ANON_LIMIT.ip);
    expect(await takeAnon({ device: 'z', ip: 'i' }, d)).toEqual({ ok: false, reason: 'anon_closed' });
  });
  it('전체 상한과 되돌리기', async () => {
    const d = db(); let ok = 0;
    for (let i = 0; i < 80; i++) if ((await takeAnon({ device: `d${i}`, ip: `i${i}` }, d)).ok) ok++;
    expect(ok).toBe(ANON_LIMIT.all);
    const e = db(); const t = await takeAnon({ device: 'a', ip: 'i' }, e);
    if (t.ok) await t.undo();
    expect([...e.n.values()]).toEqual([0, 0, 0]);
  });
  it('셀 수 없으면 닫는다', async () => { expect(await takeAnon({ device: 'a', ip: 'i' }, db(true))).toEqual({ ok: false, reason: 'anon_closed' }); });
});
