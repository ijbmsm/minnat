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

/**
 * 한 날짜를 네 가지 일로 한꺼번에 본다 (2026-12-22 사용자 의견 "내용이 너무 비슷비슷하네").
 * 일마다 따로 보면 그날 오행 이유("불 기운이 커져요")와 좋은 시간이 네 번 똑같이 나왔다.
 * 그래서 네 일에 다 나오는 이유·시간은 한 번만(shared), 일마다 다른 것만 각자(own) 보여 준다.
 */
export interface DayByOccasion {
  point:  FlowPoint;
  /** 네 일 모두에 같은 글로 나오는 이유 */
  shared: { text: string; delta: number }[];
  /** 네 일 모두 같은 시간대가 가장 좋으면 그 시간대 */
  sharedHour: string | null;
  items: {
    occasion: Occasion;
    label:    string;
    domain:   FlowDomain;
    score:    number;
    tone:     FlowPoint['tone'][FlowDomain];
    /** 이 일에만 나오는 이유 */
    own:      { text: string; delta: number }[];
    bestHour: ImportantDay['bestHour'];
    better:   FlowPoint | null;
    tip:      string;
  }[];
  /** 이날 가장 잘 맞는 일 (가장 높은 점수, 같으면 OCCASIONS 순서) */
  best: Occasion;
}

/** 일마다 그날 점수에 맞춘 한 줄 — 계산 결과가 아니라 준비 요령이다 */
export const OCCASION_TIP: Record<Occasion, { good: string; normal: string; caution: string }> = {
  present: {
    good:    '준비한 만큼 말이 잘 나오는 날이에요. 하고 싶은 말을 먼저 꺼내 보세요.',
    normal:  '첫 1분 인사말만 입에 붙여 가도 훨씬 편해요.',
    caution: '숫자·이름은 메모를 보며 말해도 괜찮아요. 서두르지 않는 게 이 날의 요령이에요.',
  },
  date: {
    good:    '평소 가 보고 싶던 곳을 먼저 제안해 보세요.',
    normal:  '대화 주제 두세 개만 챙겨 가면 충분해요.',
    caution: '약속 시간은 넉넉하게 잡고, 말은 한 박자 천천히 하는 게 좋아요.',
  },
  money: {
    good:    '미뤄 둔 결정을 해도 되는 날이에요.',
    normal:  '금액·기한·해지 조건을 한 번 더 읽고 서명하는 게 좋아요.',
    caution: '서명이나 송금은 하루 미루거나, 가까운 사람과 한 번 더 확인해 보세요.',
  },
  any: {
    good:    '밀어 둔 일을 밀어붙여도 되는 날이에요.',
    normal:  '평소 리듬대로 준비하면 되는 날이에요.',
    caution: '큰 결정은 한 번 더 확인하고, 여유 시간을 남겨 두세요.',
  },
};

function tipFor(o: Occasion, tone: FlowPoint['tone'][FlowDomain]): string {
  const t = OCCASION_TIP[o];
  return tone === '대길' || tone === '길' ? t.good : tone === '주의' ? t.caution : t.normal;
}

export function dayByOccasion(inp: FlowInput, when: YMD, today: YMD): DayByOccasion {
  const all = OCCASIONS.map(o => ({ o, r: importantDay(inp, when, o.key, today) }));
  const point = all[0].r.point;
  const lists = all.map(({ r }) => point.reasons[r.domain]);
  const shared = lists[0].filter(x => lists.every(l => l.some(y => y.text === x.text)));
  const sharedTexts = new Set(shared.map(x => x.text));
  const hours = all.map(({ r }) => r.bestHour?.hourRange ?? null);
  const sharedHour = hours[0] && hours.every(h => h === hours[0]) ? hours[0] : null;
  const items = all.map(({ o, r }) => ({
    occasion: o.key,
    label:    o.label,
    domain:   r.domain,
    score:    point.scores[r.domain],
    tone:     point.tone[r.domain],
    own:      point.reasons[r.domain].filter(x => !sharedTexts.has(x.text)),
    bestHour: r.bestHour,
    better:   r.better,
    tip:      tipFor(o.key, point.tone[r.domain]),
  }));
  const best = items.reduce((a, b) => (b.score > a.score ? b : a)).occasion;
  return { point, shared, sharedHour, items, best };
}
