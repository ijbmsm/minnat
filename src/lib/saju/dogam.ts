/**
 * 운 도감 — 오늘의 운 카드 뽑기, 60갑자 일진 카드 모으기, 연속 방문, 배지. 순수 함수 (IO 없음).
 * 저장은 화면(saju-dogam.tsx)이 브라우저 localStorage 에 한다. 로그인·결제와 무관하다.
 *
 * 일진 카드는 누구에게나 같은 날 같은 간지다 — 사주를 바꿔도 모은 카드와 연속 기록은 그대로다.
 * 점수와 등급(아주 좋음…)만 그날 뽑을 때의 내 사주 기준으로 남는다.
 */
import { STEMS, BRANCHES, STEM_DATA, type Element } from './constants';
import type { FlowTone } from './flow';

export interface DrawRecord {
  /** KST 'YYYY-MM-DD' */
  date:  string;
  /** 그날 일진 60갑자 번호 (0=갑자) */
  gz:    number;
  score: number;
  tone:  FlowTone;
}

export interface DogamState {
  v: 1;
  draws: Record<string, DrawRecord>;
  flags: { flowSeen?: boolean };
}

export function emptyDogam(): DogamState {
  return { v: 1, draws: {}, flags: {} };
}

/** 저장된 JSON 을 믿지 않고 모양을 검사해서 읽는다 */
export function parseDogam(raw: string | null): DogamState {
  if (!raw) return emptyDogam();
  try {
    const o = JSON.parse(raw) as Partial<DogamState>;
    if (!o || o.v !== 1 || typeof o.draws !== 'object' || !o.draws) return emptyDogam();
    const draws: Record<string, DrawRecord> = {};
    for (const [k, d] of Object.entries(o.draws)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && d && Number.isInteger(d.gz) && d.gz >= 0 && d.gz < 60
        && typeof d.score === 'number' && ['대길', '길', '평', '주의'].includes(d.tone)) {
        draws[k] = { date: k, gz: d.gz, score: d.score, tone: d.tone };
      }
    }
    return { v: 1, draws, flags: { flowSeen: !!o.flags?.flowSeen } };
  } catch {
    return emptyDogam();
  }
}

/** 하루 한 번 — 이미 뽑은 날이면 그대로 */
export function addDraw(s: DogamState, rec: DrawRecord): DogamState {
  if (s.draws[rec.date]) return s;
  return { ...s, draws: { ...s.draws, [rec.date]: rec } };
}

export function shiftDate(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
}

/**
 * 연속 기록. current = 오늘(아직 안 뽑았으면 어제)까지 끊기지 않은 날 수 — 오늘 안 뽑았어도 어제까지 이어졌으면
 * 아직 살아 있는 기록이다 (alive=false 면 오늘 뽑아야 이어진다). best = 지금까지 가장 긴 기록.
 */
export function streakOf(s: DogamState, today: string): { current: number; best: number; drawnToday: boolean } {
  const drawnToday = !!s.draws[today];
  let cur = 0;
  let day = drawnToday ? today : shiftDate(today, -1);
  while (s.draws[day]) { cur++; day = shiftDate(day, -1); }
  const dates = Object.keys(s.draws).sort();
  let best = 0, run = 0, prev = '';
  for (const d of dates) {
    run = prev && shiftDate(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return { current: cur, best, drawnToday };
}

export function collectionOf(s: DogamState): { got: Set<number>; golden: Set<number> } {
  const got = new Set<number>(), golden = new Set<number>();
  for (const d of Object.values(s.draws)) {
    got.add(d.gz);
    if (d.tone === '대길') golden.add(d.gz);
  }
  return { got, golden };
}

export const gzName = (gz: number) => `${STEMS[gz % 10]}${BRANCHES[gz % 12]}`;

export interface Badge {
  id:       string;
  seal:     string;
  title:    string;
  desc:     string;
  unlocked: boolean;
  progress: [number, number];
}

export function badgesOf(s: DogamState, today: string, myIljuGz: number | null): Badge[] {
  const { got, golden } = collectionOf(s);
  const { best } = streakOf(s, today);
  const els = new Set<Element>([...got].map(g => STEM_DATA[STEMS[g % 10]].element));
  const branches = new Set([...got].map(g => g % 12));
  const myDay = myIljuGz !== null && got.has(myIljuGz);
  const b = (id: string, seal: string, title: string, desc: string, n: number, goal: number): Badge =>
    ({ id, seal, title, desc, unlocked: n >= goal, progress: [Math.min(n, goal), goal] });
  return [
    b('first',    '始', '첫 카드',      '오늘의 운 카드를 처음 뒤집었어요',             got.size, 1),
    b('streak3',  '三', '사흘 연속',    '3일 이어서 카드를 뽑았어요',                   best, 3),
    b('streak7',  '七', '일주일 연속',  '7일 이어서 카드를 뽑았어요',                   best, 7),
    b('golden',   '金', '황금 카드',    '"아주 좋음" 날의 카드를 손에 넣었어요',         golden.size, 1),
    b('myday',    '命', '나의 날',      '내가 태어난 날과 같은 글자 짝의 날에 카드를 뽑았어요 (60일에 한 번)', myDay ? 1 : 0, 1),
    b('dex10',    '十', '도감 10장',    '서로 다른 일진 카드 10장을 모았어요',           got.size, 10),
    b('five',     '五', '오행 한 바퀴', '나무·불·흙·쇠·물 날 카드를 모두 모았어요',       els.size, 5),
    b('flow',     '流', '흐름 탐험가',  '흐름 탭에서 내 10년 그래프를 봤어요',           s.flags.flowSeen ? 1 : 0, 1),
    b('twelve',   '支', '열두 띠',      '쥐부터 돼지까지 열두 띠의 날을 모두 모았어요',   branches.size, 12),
    b('streak30', '月', '한 달 연속',   '30일 이어서 카드를 뽑았어요',                  best, 30),
    b('dex30',    '半', '도감 절반',    '60갑자 중 30장을 모았어요',                    got.size, 30),
    b('dex60',    '全', '60갑자 완성',  '60갑자 일진 카드를 모두 모았어요',              got.size, 60),
  ];
}

/** 다음 "나의 날"(그날 일진 = 내 일주)까지 남은 날 — 일진은 60일마다 돈다 */
export function daysToMyDay(todayGz: number, myIljuGz: number): number {
  return (((myIljuGz - todayGz) % 60) + 60) % 60;
}
