/** 절기 표를 화면에서 한 번만 받는다 — 만세력·종합·궁합·나라마다가 같이 쓴다. 받지 못한 것과 계산이 안 되는 생일을 가른다. */
import { buildSeolgiIndex, type SeolgiIndex, type SeolgiRow } from './seolgi-loader';
import { SAJU_ERROR } from './error-copy';

let cache: SeolgiIndex | null = null;
export class SeolgiLoadError extends Error {}

export function seolgiReady(): SeolgiIndex | null { return cache; }

export async function loadSeolgi(): Promise<SeolgiIndex> {
  if (cache) return cache;
  try {
    const res = await fetch('/seolgi.json');
    if (!res.ok) throw new Error(String(res.status));
    cache = buildSeolgiIndex(await res.json() as SeolgiRow[]);
    return cache;
  } catch (e) { throw new SeolgiLoadError(e instanceof Error ? e.message : 'load'); }
}

/** 계산하다 실패했을 때 보일 말 — 표를 못 받았으면 연결 문제, 아니면 생일 문제 */
export function calcErrorText(e: unknown, bad: string = SAJU_ERROR.calc): string {
  return e instanceof SeolgiLoadError ? SAJU_ERROR.network : bad;
}
