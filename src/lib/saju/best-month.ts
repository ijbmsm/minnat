/**
 * "올해 가장 운 좋은 달" (사용자 아이디어, 2026-12-17) — 열두 달 막대에서 이미 계산한 점수로 고른다.
 * 새 계산이 없으니 막대와 문장이 서로 다른 말을 할 수 없다. API 호출 없음.
 */
import type { FlowDomain, FlowPoint } from './flow';

export interface BestMonth {
  /** 그해 열두 달 중 가장 높은 달 (같은 점수면 앞 달) */
  best: FlowPoint;
  /** 올해를 볼 때, 가장 좋은 달이 이미 지났으면 남은 달(이번 달 포함) 중 가장 높은 달 */
  bestAhead: FlowPoint | null;
}

export function bestMonth(months: FlowPoint[], domain: FlowDomain, currentMonth?: number): BestMonth | null {
  if (months.length === 0) return null;
  const top = (list: FlowPoint[]) =>
    list.reduce((a, b) => (b.scores[domain] > a.scores[domain] ? b : a));
  const best = top(months);
  let bestAhead: FlowPoint | null = null;
  if (currentMonth && (best.month ?? 0) < currentMonth) {
    const ahead = months.filter((p) => (p.month ?? 0) >= currentMonth);
    if (ahead.length > 0) bestAhead = top(ahead);
  }
  return { best, bestAhead };
}
