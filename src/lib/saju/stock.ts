/**
 * 인생 주가 — 해마다의 운 점수(yearFlow 총운)를 주식 차트처럼 읽는다.
 * 규칙 엔진만 쓴다 (LLM 없음). 같은 사주면 언제나 같은 차트·같은 판정.
 */
import { yearFlow, type FlowInput } from './flow';

export type StockVerdict = 'bottom' | 'top' | 'rising' | 'falling' | 'flat';

export const STOCK_VERDICT: Record<StockVerdict, { label: string; line: string }> = {
  bottom:  { label: '저점 매수 구간', line: '지금이 바닥 쪽이에요. 몇 년 안에 다시 올라가요.' },
  top:     { label: '고점 구간',      line: '지금이 꼭대기 쪽이에요. 벌어 둔 걸 챙길 때예요.' },
  rising:  { label: '상승 추세',      line: '앞으로 몇 년은 오르는 쪽이에요.' },
  falling: { label: '조정 구간',      line: '몇 년은 숨 고르는 쪽이에요. 무리한 베팅은 쉬어요.' },
  flat:    { label: '횡보 중',        line: '크게 오르지도 내리지도 않아요. 기초 체력 쌓을 때예요.' },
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
