/**
 * 이 기기에 내 생일 기억하기 — 로그인 없이 다시 와도 생일을 새로 치지 않게.
 *
 * 로그인한 사람은 프로필(user_profiles)에 생일이 남아 폼이 채워지고 "오늘의 사주"가 바로 열린다.
 * 가입하지 않은 사람에게도 같은 걸 이 브라우저(localStorage)로 해 준다. 서버로는 보내지 않는다.
 * 고민(concern)은 남기지 않는다 — 다음에 보는 사람이 읽을 수 있는 기기일 수 있다.
 * 순수 함수 + 얇은 저장소 래퍼. 저장을 못 해도(사생활 모드 등) 화면은 그대로 돈다.
 */

import { isLoveStatus, type LoveStatus } from './features/love-status';
import { clearViews } from './viewing';

export const REMEMBER_KEY = 'saju:birth:v1';

export interface RememberedBirth {
  v: 1;
  /** 양력 — 음력으로 넣었어도 변환한 값을 남긴다 */
  year: number; month: number; day: number;
  /** 모르면 null */
  hour: number | null; minute: number;
  sex: 'male' | 'female';
  longitudeE: number;
  dayBoundaryRule: 'midnight' | 'zi_hour';
  applyHapHwa: boolean;
  name?: string;
  /** 지금 상황(솔로·썸·연애 중·결혼했어요) — 한 번 고르면 연애운과 새해 운세가 같이 쓴다 (2026-12-24 플랜 P3) */
  love?: LoveStatus;
  /** ISO — 언제 마지막으로 넣었나 */
  savedAt: string;
}

export type RememberInput = Omit<RememberedBirth, 'v' | 'savedAt'> & { concern?: string };

const isInt = (n: unknown, lo: number, hi: number): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= lo && n <= hi;

/** 저장된 JSON 을 믿지 않고 모양을 검사해서 읽는다. 이상하면 null */
export function parseRemembered(raw: string | null): RememberedBirth | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as Partial<RememberedBirth>;
    if (!o || o.v !== 1) return null;
    if (!isInt(o.year, 1900, 2100) || !isInt(o.month, 1, 12) || !isInt(o.day, 1, 31)) return null;
    if (!(o.hour === null || isInt(o.hour, 0, 23))) return null;
    if (!isInt(o.minute, 0, 59)) return null;
    if (o.sex !== 'male' && o.sex !== 'female') return null;
    if (typeof o.longitudeE !== 'number' || !Number.isFinite(o.longitudeE) || o.longitudeE < -180 || o.longitudeE > 180) return null;
    const rule = o.dayBoundaryRule === 'zi_hour' ? 'zi_hour' : 'midnight';
    const name = typeof o.name === 'string' && o.name.trim() ? o.name.trim().slice(0, 20) : undefined;
    return {
      v: 1, year: o.year, month: o.month, day: o.day, hour: o.hour, minute: o.minute,
      sex: o.sex, longitudeE: o.longitudeE, dayBoundaryRule: rule, applyHapHwa: !!o.applyHapHwa,
      ...(name ? { name } : {}),
      ...(isLoveStatus(o.love) ? { love: o.love } : {}),
      savedAt: typeof o.savedAt === 'string' ? o.savedAt : '',
    };
  } catch {
    return null;
  }
}

/** 저장할 모양 — 고민은 버린다 */
export function toRemembered(b: RememberInput, now: Date = new Date()): RememberedBirth {
  const name = b.name?.trim() ? b.name.trim().slice(0, 20) : undefined;
  return {
    v: 1, year: b.year, month: b.month, day: b.day, hour: b.hour, minute: b.minute,
    sex: b.sex, longitudeE: b.longitudeE, dayBoundaryRule: b.dayBoundaryRule, applyHapHwa: b.applyHapHwa,
    ...(name ? { name } : {}),
    ...(isLoveStatus(b.love) ? { love: b.love } : {}),
    savedAt: now.toISOString(),
  };
}

/** "1994년 3월 5일생" (이름이 있으면 "민지 · 1994년 3월 5일생") */
export function rememberedLabel(r: Pick<RememberedBirth, 'year' | 'month' | 'day' | 'name'>): string {
  const date = `${r.year}년 ${r.month}월 ${r.day}일생`;
  return r.name ? `${r.name} · ${date}` : date;
}

// ── 저장소 (브라우저에서만) ──

export function loadRemembered(): RememberedBirth | null {
  try { return parseRemembered(localStorage.getItem(REMEMBER_KEY)); } catch { return null; }
}

export function rememberBirth(b: RememberInput): void {
  try { localStorage.setItem(REMEMBER_KEY, JSON.stringify(toRemembered(b))); } catch { /* 저장 못 해도 화면은 그대로 */ }
}

/** 생일을 잊는다 — 도감·오늘의 카드가 쓰는 내 원국(saju:me:v1)도 같이 지운다 */
export function forgetBirth(): void {
  try {
    localStorage.removeItem(REMEMBER_KEY);
    localStorage.removeItem('saju:me:v1');
  } catch { /* ignore */ }
  clearViews();
}
