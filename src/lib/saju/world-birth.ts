/**
 * "다른 나라에서 태어났다면" — 같은 생일·시각을 다른 도시에 놓고 사주를 다시 뽑는다 (2026-12-21).
 *
 * 사주 기둥은 사이트 엔진(computeFourPillars + fromKST)이 그대로 계산한다. 여기서는 입력만 바꾼다:
 *   · clock   — "그 시계 시각에 거기서": 현지 시계로 같은 날 같은 시각. 실제 순간(UTC)이 달라진다.
 *   · instant — "같은 순간 거기서": 실제 순간은 그대로, 태어난 곳(경도)만 바뀐다.
 * 시각 보정 방식(진태양시/평균태양시)은 fromKST 기본값을 따른다 — 사이트 기준이 바뀌면 여기도 같이 바뀐다.
 *
 * 나라별 표준시·서머타임 이력은 브라우저·Node 의 Intl(tzdata)로 계산한다. 한국 쪽 이력은 kst-offset.ts.
 */
import type { SeolgiIndex } from './seolgi-loader';
import { computeFourPillars, fromKST, type DayBoundaryRule, type FourPillars, type Pillar } from './engine';
import { kstWallToUTC } from './kst-offset';
import { julianDay, ascendantLongitude, sunLongitude, lahiriAyanamsa, signOf, type SignPos } from './world';

export interface WorldCity {
  id: string;
  name: string;
  country: string;
  tz: string;
  lat: number;
  lon: number;
  /** 왜 재밌는 곳인지 (짧게) */
  note?: string;
}

/** 목록 순서 = 화면 순서. id 는 공유 코드에 들어가니 바꾸지 않는다(뒤에만 붙인다). */
export const WORLD_CITIES: readonly WorldCity[] = [
  { id: 'tokyo', name: '도쿄', country: '일본', tz: 'Asia/Tokyo', lat: 35.69, lon: 139.69 },
  { id: 'beijing', name: '베이징', country: '중국', tz: 'Asia/Shanghai', lat: 39.9, lon: 116.4 },
  { id: 'kashgar', name: '카슈가르', country: '중국 서쪽 끝', tz: 'Asia/Shanghai', lat: 39.47, lon: 75.99, note: '베이징과 같은 시간을 쓰지만 해는 세 시간 늦게 떠요' },
  { id: 'bangkok', name: '방콕', country: '태국', tz: 'Asia/Bangkok', lat: 13.75, lon: 100.5 },
  { id: 'delhi', name: '뉴델리', country: '인도', tz: 'Asia/Kolkata', lat: 28.61, lon: 77.21, note: '시차가 30분 단위예요' },
  { id: 'dubai', name: '두바이', country: '아랍에미리트', tz: 'Asia/Dubai', lat: 25.2, lon: 55.27 },
  { id: 'paris', name: '파리', country: '프랑스', tz: 'Europe/Paris', lat: 48.86, lon: 2.35 },
  { id: 'madrid', name: '마드리드', country: '스페인', tz: 'Europe/Madrid', lat: 40.42, lon: -3.7, note: '시간이 해보다 한두 시간 앞서 가요' },
  { id: 'london', name: '런던', country: '영국', tz: 'Europe/London', lat: 51.51, lon: -0.13 },
  { id: 'reykjavik', name: '레이캬비크', country: '아이슬란드', tz: 'Atlantic/Reykjavik', lat: 64.15, lon: -21.94 },
  { id: 'newyork', name: '뉴욕', country: '미국', tz: 'America/New_York', lat: 40.71, lon: -74.01 },
  { id: 'la', name: '로스앤젤레스', country: '미국', tz: 'America/Los_Angeles', lat: 34.05, lon: -118.24 },
  { id: 'saopaulo', name: '상파울루', country: '브라질', tz: 'America/Sao_Paulo', lat: -23.55, lon: -46.63 },
  { id: 'sydney', name: '시드니', country: '호주', tz: 'Australia/Sydney', lat: -33.87, lon: 151.21 },
  { id: 'honolulu', name: '호놀룰루', country: '미국 하와이', tz: 'Pacific/Honolulu', lat: 21.31, lon: -157.86 },
];

export type WorldMode = 'clock' | 'instant';

export interface Wall { year: number; month: number; day: number; hour: number; minute: number }

/* ── 시간대 ── */

const dtfCache = new Map<string, Intl.DateTimeFormat>();
function dtf(tz: string): Intl.DateTimeFormat {
  let f = dtfCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23',
      year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
    });
    dtfCache.set(tz, f);
  }
  return f;
}

/** UTC 인스턴트 → 그 도시 시계 */
export function utcToZonedWall(tz: string, utc: Date): Wall {
  const parts: Record<string, number> = {};
  for (const p of dtf(tz).formatToParts(utc)) if (p.type !== 'literal') parts[p.type] = Number(p.value);
  return { year: parts.year, month: parts.month, day: parts.day, hour: parts.hour % 24, minute: parts.minute };
}

const wallMs = (w: Wall) => Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute);

/** 그 도시 시계 → UTC. 서머타임 시작의 없는 시각은 앞으로, 끝의 겹치는 시각은 먼저 오는 쪽으로 */
export function zonedWallToUTC(tz: string, w: Wall): Date {
  const target = wallMs(w);
  let guess = target;
  for (let i = 0; i < 3; i++) {
    const off = wallMs(utcToZonedWall(tz, new Date(guess))) - guess;
    const next = target - off;
    if (next === guess) break;
    guess = next;
  }
  return new Date(guess);
}

/** UTC → 한국 시계 (kst-offset 이력과 맞물리게: kstWallToUTC 로 되돌렸을 때 같은 순간이 나오는 시계) */
export function utcToKstWall(utc: Date): Wall {
  for (const offSec of [32400, 36000, 30600, 34200, 30472]) {
    const w = new Date(utc.getTime() + offSec * 1000);
    const wall: Wall = { year: w.getUTCFullYear(), month: w.getUTCMonth() + 1, day: w.getUTCDate(), hour: w.getUTCHours(), minute: w.getUTCMinutes() };
    if (kstWallToUTC(wall.year, wall.month, wall.day, wall.hour, wall.minute).utc.getTime() === Math.floor(utc.getTime() / 60000) * 60000) return wall;
  }
  const w = new Date(utc.getTime() + 32400 * 1000);
  return { year: w.getUTCFullYear(), month: w.getUTCMonth() + 1, day: w.getUTCDate(), hour: w.getUTCHours(), minute: w.getUTCMinutes() };
}

/* ── 비교 ── */

export interface WorldBirthInput {
  /** 양력 생일·시각 (한국 시계). 시간을 모르면 시뮬레이션하지 않는다 */
  year: number; month: number; day: number; hour: number; minute: number;
  sex: 'male' | 'female';
  /** 한국에서의 출생지 경도 (기본 서울) */
  longitudeE: number;
  dayBoundaryRule: DayBoundaryRule;
}

export interface WorldBirthRow {
  city: WorldCity;
  /** 그 도시 시계로 본 출생 시각 */
  local: Wall;
  /** 해 기준(엔진이 쓴) 시각 — 시주를 정한 시각 */
  solarTime: { hour: number; minute: number } | null;
  fp: FourPillars;
  /** 한국 원국과 다른 글자 (8글자 중) */
  changed: PillarDiff;
  rising: SignPos;
  sun: SignPos;
  /** 인도(베딕) 태양 별자리 — 서양 황경에서 라히리 세차를 뺀 자리 */
  vedicSun: SignPos;
}

export interface PillarDiff {
  year: [boolean, boolean];
  month: [boolean, boolean];
  day: [boolean, boolean];
  hour: [boolean, boolean];
  count: number;
}

function diff1(a: Pillar | null, b: Pillar | null): [boolean, boolean] {
  if (!a || !b) return [false, false];
  return [a.stem !== b.stem, a.branch !== b.branch];
}

export function pillarDiff(home: FourPillars, other: FourPillars): PillarDiff {
  const d = {
    year: diff1(home.year, other.year),
    month: diff1(home.month, other.month),
    day: diff1(home.day, other.day),
    hour: diff1(home.hour, other.hour),
  };
  const count = [d.year, d.month, d.day, d.hour].flat().filter(Boolean).length;
  return { ...d, count };
}

export interface WorldBirthResult {
  home: { fp: FourPillars; rising: SignPos; sun: SignPos; utc: Date };
  rows: WorldBirthRow[];
  mode: WorldMode;
}

const HOME_LAT = 37.57;

/** 한국 원국 + 도시마다 다시 뽑은 원국 */
export function simulateWorldBirth(index: SeolgiIndex, inp: WorldBirthInput, mode: WorldMode): WorldBirthResult {
  const { year, month, day, hour, minute, sex, longitudeE, dayBoundaryRule } = inp;
  const homeBirth = fromKST(year, month, day, hour, minute, longitudeE, dayBoundaryRule);
  const homeFp = computeFourPillars(index, homeBirth, sex);
  const homeUTC = homeBirth.birthUTC;
  const homeJd = julianDay(homeUTC);

  const rows = WORLD_CITIES.map((city): WorldBirthRow => {
    const wall: Wall = { year, month, day, hour, minute };
    const utc = mode === 'clock' ? zonedWallToUTC(city.tz, wall) : homeUTC;
    const local = utcToZonedWall(city.tz, utc);
    const kst = utcToKstWall(utc);
    const birth = fromKST(kst.year, kst.month, kst.day, kst.hour, kst.minute, city.lon, dayBoundaryRule);
    const fp = computeFourPillars(index, birth, sex);
    const jd = julianDay(utc);
    return {
      city, local, solarTime: birth.solarTime, fp,
      changed: pillarDiff(homeFp, fp),
      rising: signOf(ascendantLongitude(jd, city.lat, city.lon)),
      sun: signOf(sunLongitude(jd)),
      vedicSun: signOf(sunLongitude(jd) - lahiriAyanamsa(jd)),
    };
  });

  return {
    home: {
      fp: homeFp, utc: homeUTC,
      rising: signOf(ascendantLongitude(homeJd, HOME_LAT, longitudeE)),
      sun: signOf(sunLongitude(homeJd)),
    },
    rows,
    mode,
  };
}

/** 시계와 해 기준 시각이 몇 분 어긋났나 (자정 넘김 포함) */
function clockGap(r: WorldBirthRow): number {
  if (!r.solarTime) return 0;
  const a = r.local.hour * 60 + r.local.minute, b = r.solarTime.hour * 60 + r.solarTime.minute;
  const d = Math.abs(a - b);
  return Math.min(d, 1440 - d);
}

/** 가장 많이 달라지는 도시. 글자 수가 같으면 시계와 해가 더 많이 어긋난 곳 (같으면 목록 앞쪽) */
export function biggestTwist(rows: WorldBirthRow[]): WorldBirthRow | null {
  let best: WorldBirthRow | null = null;
  for (const r of rows) {
    if (!best || r.changed.count > best.changed.count
      || (r.changed.count === best.changed.count && clockGap(r) > clockGap(best))) best = r;
  }
  return best && best.changed.count > 0 ? best : null;
}
