/**
 * 인생 주가 — 해마다의 운 점수(yearFlow 총운)를 주식 차트처럼 읽는다.
 * 규칙 엔진만 쓴다 (LLM 없음). 같은 사주면 언제나 같은 차트·같은 판정.
 */
import { yearFlow, type FlowInput } from './flow';

export type StockVerdict = 'bottom' | 'top' | 'rising' | 'falling' | 'flat';

/**
 * 2026-12-22 외부 검토: "저점 매수 구간"·"인생 최고점" 은 투자 권유·확정 예언처럼 읽혀서 유료 풀이 신뢰를 깎는다.
 * 그림은 주가처럼 그리되, 말은 "점수가 이렇게 잡힌다" 는 참고 표현으로만 쓴다 (copy-rules.ts OVERCLAIM).
 */
export const STOCK_VERDICT: Record<StockVerdict, { label: string; line: string }> = {
  bottom:  { label: '다시 오르기 전 준비 구간', line: '지금이 낮은 쪽이고, 몇 년 안에 다시 오르는 흐름으로 잡혀요.' },
  top:     { label: '높은 흐름 구간',          line: '지금이 높은 쪽이에요. 벌여 둔 일을 정리해 두기 좋아요.' },
  rising:  { label: '오르는 흐름',            line: '앞으로 몇 년은 점수가 오르는 쪽으로 잡혀요.' },
  falling: { label: '숨 고르는 구간',          line: '몇 년은 점수가 내려가는 쪽이에요. 큰 결정은 한 번 더 따져 보세요.' },
  flat:    { label: '고른 흐름',              line: '크게 오르지도 내리지도 않아요. 하던 걸 다지기 좋은 때예요.' },
};

export interface StockPoint { year: number; age: number; score: number }

export interface LifeStock {
  points:  StockPoint[];
  now:     StockPoint;
  /** 작년 대비 */
  change:  number;
  changePct: number;
  /** 앞으로 10년 안 최고점 */
  nextPeak: StockPoint;
  /** 앞으로 10년 안 최저점 */
  nextLow:  StockPoint;
  high:    StockPoint;
  low:     StockPoint;
  verdict: StockVerdict;
}

const FIRST_AGE = 1;
const LAST_AGE = 80;

/** birthYear: 달력 출생 연도. thisYear: 지금(KST) 연도. 나이는 세는 나이 아님, 만 나이 근사(year - birthYear). */
export function lifeStock(inp: FlowInput, birthYear: number, thisYear: number): LifeStock {
  const flow = yearFlow(inp, birthYear + FIRST_AGE, LAST_AGE - FIRST_AGE + 1);
  const points: StockPoint[] = flow.map(p => ({ year: p.year, age: p.year - birthYear, score: p.scores.total }));
  const at = (y: number) => points.find(p => p.year === y);
  const now = at(thisYear) ?? points[points.length - 1];
  const prev = at(now.year - 1) ?? now;
  const change = now.score - prev.score;
  const changePct = prev.score ? Math.round((change / prev.score) * 1000) / 10 : 0;

  const ahead = points.filter(p => p.year > now.year && p.year <= now.year + 10);
  const win = ahead.length ? ahead : [now];
  const nextPeak = win.reduce((a, b) => (b.score > a.score ? b : a));
  const nextLow = win.reduce((a, b) => (b.score < a.score ? b : a));
  const high = points.reduce((a, b) => (b.score > a.score ? b : a));
  const low = points.reduce((a, b) => (b.score < a.score ? b : a));

  const next3 = points.filter(p => p.year > now.year && p.year <= now.year + 3);
  const avg3 = next3.length ? next3.reduce((s, p) => s + p.score, 0) / next3.length : now.score;
  const trend = avg3 - now.score;

  let verdict: StockVerdict;
  if (now.score <= 45 && trend >= 5) verdict = 'bottom';
  else if (now.score >= 62 && trend <= -5) verdict = 'top';
  else if (trend >= 5) verdict = 'rising';
  else if (trend <= -5) verdict = 'falling';
  else verdict = 'flat';

  return { points, now, change, changePct, nextPeak, nextLow, high, low, verdict };
}
