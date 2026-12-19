/**
 * "중요한 날" 미리 보기 — 발표·소개팅·계약 같은 날 하나를 고르면 그날 기운과 내 사주가 맞는 정도,
 * 그날 안에서 나은 시간, 앞뒤 사흘 안에 더 나은 날을 계산으로만 보여 준다. 순수 함수, LLM 호출 없음.
 *
 * 왜: 운세 앱은 큰일을 앞둔 날 다시 연다(백로그 4.5, 고구마팜 Z세대 인터뷰). 흐름 탭 달력은
 * 이번 달만 보여서 다음 달 면접 날은 볼 수가 없었다. 점수는 flow.ts 의 일진·시진 점수를 그대로 쓴다.
 */
import { dayFlow, hourFlow, daysInMonth, type FlowDomain, type FlowPoint } from './flow';
import type { FlowInput } from './flow';

export type Occasion = 'present' | 'date' | 'money' | 'any';

/** 어떤 날인지 → 어떤 운을 볼지 */
export const OCCASIONS: readonly { key: Occasion; label: string; domain: FlowDomain }[] = [
  { key: 'present', label: '발표·면접', domain: 'career' },
  { key: 'date',    label: '소개팅·데이트', domain: 'love' },
  { key: 'money',   label: '계약·돈 쓰는 일', domain: 'money' },
  { key: 'any',     label: '그냥 큰일', domain: 'total' },
];

export function occasionDomain(o: Occasion): FlowDomain {
  return OCCASIONS.find(x => x.key === o)?.domain ?? 'total';
}

export interface YMD { year: number; month: number; day: number }

/** 약속 잡기 현실적인 시간만 본다: 辰(07~09)부터 亥(21~23)까지 */
const DAYTIME = new Set(['진', '사', '오', '미', '신', '유', '술', '해']);

/** 다른 날을 권할 만큼 차이가 나야 권한다 (점수 차 8점 이상) */
export const BETTER_MARGIN = 8;

export interface ImportantDay {
  point:     FlowPoint;
  domain:    FlowDomain;
  /** 그날 안에서 이 영역 점수가 가장 높은 낮 시간대 (없으면 null) */
  bestHour:  { hourRange: string; branch: string; score: number } | null;
  /** 앞뒤 사흘(오늘 이전은 빼고) 중 이 영역이 BETTER_MARGIN 이상 높은 날. 없으면 null */
  better:    FlowPoint | null;
}

export function addDays(d: YMD, n: number): YMD {
  const t = new Date(Date.UTC(d.year, d.month - 1, d.day + n));
  return { year: t.getUTCFullYear(), month: t.getUTCMonth() + 1, day: t.getUTCDate() };
}

const ord = (d: YMD) => d.year * 10000 + d.month * 100 + d.day;

export function isValidYMD(d: YMD): boolean {
  return Number.isInteger(d.year) && Number.isInteger(d.month) && Number.isInteger(d.day)
    && d.month >= 1 && d.month <= 12 && d.day >= 1 && d.day <= daysInMonth(d.year, d.month);
}

/** 'YYYY-MM-DD' ↔ YMD */
export function parseIso(s: string): YMD | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const d = { year: +m[1], month: +m[2], day: +m[3] };
  return isValidYMD(d) ? d : null;
}
export function toIso(d: YMD): string {
  return `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
}

/** 고를 수 있는 범위: 오늘 ~ 1년 뒤 */
export function pickRange(today: YMD): { min: string; max: string } {
  return { min: toIso(today), max: toIso(addDays(today, 365)) };
}

export function importantDay(inp: FlowInput, when: YMD, occasion: Occasion, today: YMD): ImportantDay {
  const domain = occasionDomain(occasion);
  const monthCache = new Map<string, FlowPoint[]>();
  const pointOf = (d: YMD) => {
    const k = `${d.year}-${d.month}`;
    let days = monthCache.get(k);
    if (!days) { days = dayFlow(inp, d.year, d.month); monthCache.set(k, days); }
    return days[d.day - 1];
  };

  const point = pointOf(when);

  const hours = hourFlow(inp, when.year, when.month, when.day).filter(h => DAYTIME.has(h.branch));
  const top = [...hours].sort((a, b) => b.scores[domain] - a.scores[domain])[0];
  const bestHour = top ? { hourRange: top.hourRange, branch: top.branch, score: top.scores[domain] } : null;

  let better: FlowPoint | null = null;
  for (let n = -3; n <= 3; n++) {
    if (n === 0) continue;
    const d = addDays(when, n);
    if (ord(d) < ord(today)) continue;
    const p = pointOf(d);
    if (p.scores[domain] - point.scores[domain] < BETTER_MARGIN) continue;
    if (!better || p.scores[domain] > better.scores[domain]
      || (p.scores[domain] === better.scores[domain] && Math.abs(n) < Math.abs(dayDiff(when, better)))) {
      better = p;
    }
  }
  return { point, domain, bestHour, better };
}

/** when 에서 p 까지 며칠 (p 가 뒤면 +) */
export function dayDiff(when: YMD, p: { year: number; month?: number; day?: number }): number {
  return Math.round((Date.UTC(p.year, (p.month ?? 1) - 1, p.day ?? 1) - Date.UTC(when.year, when.month - 1, when.day)) / 86_400_000);
}
