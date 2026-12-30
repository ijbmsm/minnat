/**
 * AI 가 쓰는 글을 받는 한 곳 (2026-12-30) — 종합·연애·직업·오늘·궁합이 같이 쓴다.
 * 쓰는 데 30초~1분이 걸려서 폰이 연결을 끊거나, 새로고침 뒤 같은 요청이 겹친다. 서버는 끝까지 쓰고 저장하므로
 * 끊겼거나(network) 이미 쓰는 중이면(409) 새로 쓰지 않고 저장된 글을 기다린다.
 */
import { call, failOf, type CallResult } from './call';

const EVERY_MS = 4000;
const MAX_TRIES = 40;
const MAX_CUT = 5;

export interface WriteOptions {
  url: string;
  payload: Record<string, unknown>;
  /** peek: 저장됐는지만 묻는다(풀이). repost: 같은 요청을 다시 보낸다 — 서버가 쓰는 중이면 409, 다 썼으면 저장분을 준다(궁합) */
  poll: 'peek' | 'repost';
  /** 이미 보고 있던 글의 첫 문단 — 바뀔 때까지 기다린다 */
  before?: string;
  /** 화면을 떠났으면 false — 더 묻지 않는다 */
  alive?: () => boolean;
  /** 이어 기다리기 시작했다 */
  onWait?: () => void;
  sleep?: (ms: number) => Promise<void>;
}
export interface Written<T> { result: CallResult<T>; /** 이어 받았으면 물어본 횟수, 바로 받았으면 0 */ tries: number }

const firstBody = (d: unknown): string | undefined => (d as { sections?: { body?: string }[] }).sections?.[0]?.body;

async function wait<T>(o: WriteOptions, since: string, last: CallResult<T>): Promise<Written<T>> {
  const sleep = o.sleep ?? (ms => new Promise<void>(r => setTimeout(r, ms)));
  let idle = 0, broken = 0, cut = 0;
  o.onWait?.();
  for (let i = 1; i <= MAX_TRIES; i++) {
    await sleep(EVERY_MS);
    if (o.alive && !o.alive()) return { result: last, tries: i };
    const r = await call<T & { generating?: boolean }>(o.url, { body: o.poll === 'peek' ? { ...o.payload, peek: true, since } : o.payload });
    if (r.ok && r.status !== 202) {
      if (o.before && firstBody(r.data) === o.before) continue;
      return { result: r, tries: i };
    }
    // 서버가 "쓰는 중 아님" 을 두 번 연속 말하면 실패로 끝난 것이다
    if (r.ok) { cut = 0; if (r.data.generating === false) { if (++idle >= 2) return { result: failOf(502, {}), tries: i }; } else idle = 0; continue; }
    // 잠깐 끊긴 것은 기다리지만, 연달아 못 닿으면 끊겼다고 말한다 — "쓰는 중" 으로 몇 분을 세워 두지 않게
    if (r.kind === 'network') { if (++cut >= MAX_CUT) return { result: r, tries: i }; last = r; continue; }
    cut = 0;
    if (r.kind === 'conflict' || r.kind === 'crowded') { last = r; continue; }
    if (r.kind === 'server' && ++broken < 3) { last = r; continue; }
    return { result: r, tries: i };
  }
  return { result: last, tries: MAX_TRIES };
}

/** 글을 청한다. 끊기거나 겹치면 저장된 글을 기다려 이어 받는다 */
export async function writeReading<T>(o: WriteOptions): Promise<Written<T>> {
  const since = new Date().toISOString();
  const r = await call<T>(o.url, { body: o.payload });
  if (r.ok || (r.kind !== 'network' && r.kind !== 'conflict')) return { result: r, tries: 0 };
  return wait<T>(o, since, r);
}

/** 저장된 글로 들어왔는데 새 글을 쓰는 중이었는지 보고, 그렇다면 기다린다. 아니면 null */
export async function resumeReading<T>(o: WriteOptions): Promise<Written<T> | null> {
  const since = new Date().toISOString();
  const r = await call<T & { generating?: boolean }>(o.url, { body: { ...o.payload, peek: true, since } });
  if (!r.ok || r.status !== 202 || !r.data.generating || (o.alive && !o.alive())) return null;
  return wait<T>(o, since, r);
}
