/**
 * 사주 화면이 서버를 부르는 한 곳 (2026-12-30) — 실패를 종류로 나눠 돌려준다. 던지지 않는다.
 * 예전에는 화면마다 fetch 와 res.json() 을 따로 짜서, 서버가 고장 난 것이 "인터넷 연결이 끊겼어요" 나 "HTTP 500" 으로 보였다.
 */
import { SAJU_ERROR } from './error-copy';

export type FailKind =
  /** 서버에 닿지 못했다 */ | 'network'
  | 'login'
  /** 크레딧 없음 (402) */ | 'credit'
  /** 하루 상한 */ | 'limit'
  /** 요청이 잠깐 몰림 */ | 'crowded'
  /** 같은 글을 이미 쓰는 중이거나 상태가 겹침 (409) */ | 'conflict'
  | 'missing' | 'rejected' | 'server';

export interface CallFail { ok: false; kind: FailKind; status: number; message: string; body: Record<string, unknown> }
export type CallResult<T> = { ok: true; status: number; data: T } | CallFail;

const korean = (v: unknown): string | null => (typeof v === 'string' && /[가-힣]/.test(v) ? v : null);

/** 응답 코드와 본문으로 실패의 종류를 정한다 */
export function failOf(status: number, body: Record<string, unknown>): CallFail {
  const kind: FailKind = status === 401 ? 'login' : status === 402 ? 'credit' : status === 409 ? 'conflict'
    : status === 429 ? (body.error === 'daily_limit' ? 'limit' : 'crowded')
    : status === 404 || status === 410 ? 'missing' : status >= 500 ? 'server' : 'rejected';
  const fallback = kind === 'login' ? SAJU_ERROR.login : kind === 'crowded' ? SAJU_ERROR.tooMany : kind === 'rejected' ? SAJU_ERROR.badRequest : SAJU_ERROR.server;
  return { ok: false, kind, status, message: korean(body.message) ?? korean(body.error) ?? fallback, body };
}

export async function call<T>(url: string, init: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown } = {}): Promise<CallResult<T>> {
  let res: Response;
  let raw: string;
  try {
    res = await fetch(url, init.body === undefined ? { method: init.method ?? 'GET' }
      : { method: init.method ?? 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(init.body) });
    raw = await res.text();
  } catch { return { ok: false, kind: 'network', status: 0, message: SAJU_ERROR.network, body: {} }; }
  let data: unknown = null;
  try { data = raw ? JSON.parse(raw) : {}; } catch { /* 오류 화면(HTML) 이 왔다 */ }
  const obj = data && typeof data === 'object' ? data as Record<string, unknown> : null;
  if (!res.ok) return failOf(res.status, obj ?? {});
  return obj ? { ok: true, status: res.status, data: obj as T } : failOf(502, {});
}
