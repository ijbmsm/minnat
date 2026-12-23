/**
 * 인도 쿤달리 궁합 (아쉬타 쿠타, 8항목 36점) — 규칙 계산만 쓴다 (LLM 없음).
 *
 * 태어난 순간 달이 어느 낙샤트라(27수)·라시(12궁)에 있었는지만 본다.
 *  · 달 위치: Meeus『Astronomical Algorithms』47장 경도 급수(주요 60항). 오차 0.01° 안쪽
 *  · 항성황도: 라히리 아야남샤 (인도 정부 달력 기준)
 *
 * 원래는 신랑·신부 궁합이라 방향이 있는 항목(바르나·가나)이 있다. 친구 사이엔 방향이 없으니
 * 두 방향 점수의 평균을 쓴다. 바쿠트·나디 감점을 없애 주는 예외 규칙(도샤 취소)은 쓰지 않는다.
 *
 * 저장하는 건 MoonFacts(낙샤트라·라시·바샤 번호, 하루 안에 바뀌는 날인지)뿐이다. 생년월일은 안 남긴다.
 */

// ── 달 위치 ──────────────────────────────────────────────

const RAD = Math.PI / 180;
const norm = (x: number) => ((x % 360) + 360) % 360;

/** [D, M, M', F, 계수(1e-6°)] — Meeus 표 47.A 경도 열 */
const LON_TERMS: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [0, 0, 1, 0, 6288774], [2, 0, -1, 0, 1274027], [2, 0, 0, 0, 658314], [0, 0, 2, 0, 213618],
  [0, 1, 0, 0, -185116], [0, 0, 0, 2, -114332], [2, 0, -2, 0, 58793], [2, -1, -1, 0, 57066],
  [2, 0, 1, 0, 53322], [2, -1, 0, 0, 45758], [0, 1, -1, 0, -40923], [1, 0, 0, 0, -34720],
  [0, 1, 1, 0, -30383], [2, 0, 0, -2, 15327], [0, 0, 1, 2, -12528], [0, 0, 1, -2, 10980],
  [4, 0, -1, 0, 10675], [0, 0, 3, 0, 10034], [4, 0, -2, 0, 8548], [2, 1, -1, 0, -7888],
  [2, 1, 0, 0, -6766], [1, 0, -1, 0, -5163], [1, 1, 0, 0, 4987], [2, -1, 1, 0, 4036],
  [2, 0, 2, 0, 3994], [4, 0, 0, 0, 3861], [2, 0, -3, 0, 3665], [0, 1, -2, 0, -2689],
  [2, 0, -1, 2, -2602], [2, -1, -2, 0, 2390], [1, 0, 1, 0, -2348], [2, -2, 0, 0, 2236],
  [0, 1, 2, 0, -2120], [0, 2, 0, 0, -2069], [2, -2, -1, 0, 2048], [2, 0, 1, -2, -1773],
  [2, 0, 0, 2, -1595], [4, -1, -1, 0, 1215], [0, 0, 2, 2, -1110], [3, 0, -1, 0, -892],
  [2, 1, 1, 0, -810], [4, -1, -2, 0, 759], [0, 2, -1, 0, -713], [2, 2, -1, 0, -700],
  [2, 1, -2, 0, 691], [2, -1, 0, -2, 596], [4, 0, 1, 0, 549], [0, 0, 4, 0, 537],
  [4, -1, 0, 0, 520], [1, 0, -2, 0, -487], [2, 1, 0, -2, -399], [0, 0, 2, -2, -381],
  [1, 1, 1, 0, 351], [3, 0, -2, 0, -340], [4, 0, -3, 0, 330], [2, -1, 2, 0, 327],
  [0, 2, 1, 0, -323], [1, 1, -1, 0, 299], [2, 0, 3, 0, 294],
];

/** UTC 밀리초 → 율리우스 세기 (J2000 기준). ΔT(1분 안팎)는 달 경도 0.001° 라 무시 */
function centuries(utcMs: number): number {
  return (utcMs / 86400000 + 2440587.5 - 2451545.0) / 36525;
}

/** 달의 회귀황도 경도(평균 춘분점 기준, 도) */
export function moonTropicalLongitude(utcMs: number): number {
  const T = centuries(utcMs);
  const T2 = T * T, T3 = T2 * T, T4 = T3 * T;
  const Lp = 218.3164477 + 481267.88123421 * T - 0.0015786 * T2 + T3 / 538841 - T4 / 65194000;
  const D = 297.8501921 + 445267.1114034 * T - 0.0018819 * T2 + T3 / 545868 - T4 / 113065000;
  const M = 357.5291092 + 35999.0502909 * T - 0.0001536 * T2 + T3 / 24490000;
  const Mp = 134.9633964 + 477198.8675055 * T + 0.0087414 * T2 + T3 / 69699 - T4 / 14712000;
  const F = 93.272095 + 483202.0175233 * T - 0.0036539 * T2 - T3 / 3526000 + T4 / 863310000;
  const A1 = 119.75 + 131.849 * T;
  const A2 = 53.09 + 479264.29 * T;
  const E = 1 - 0.002516 * T - 0.0000074 * T2;
  let sum = 0;
  for (const [d, m, mp, f, c] of LON_TERMS) {
    const e = m === 0 ? 1 : Math.abs(m) === 1 ? E : E * E;
    sum += c * e * Math.sin((d * D + m * M + mp * Mp + f * F) * RAD);
  }
  sum += 3958 * Math.sin(A1 * RAD) + 1962 * Math.sin((Lp - F) * RAD) + 318 * Math.sin(A2 * RAD);
  return norm(Lp + sum / 1e6);
}

/** 라히리 아야남샤 (도). J2000 에 23°51′11″, 해마다 약 50.29″ */
export function lahiriAyanamsa(utcMs: number): number {
  const T = centuries(utcMs);
  return 23.853056 + 1.397222 * T + 0.000308 * T * T;
}

export function moonSiderealLongitude(utcMs: number): number {
  return norm(moonTropicalLongitude(utcMs) - lahiriAyanamsa(utcMs));
}

// ── 낙샤트라·라시 ────────────────────────────────────────

export const NAKSHATRA_KO = [
  '아슈위니', '바라니', '크리티카', '로히니', '므리가시라', '아르드라', '푸나르바수', '푸샤', '아슐레샤',
  '마가', '푸르바 팔구니', '우타라 팔구니', '하스타', '치트라', '스와티', '비샤카', '아누라다', '지예슈타',
  '물라', '푸르바 아샤다', '우타라 아샤다', '슈라바나', '다니슈타', '샤타비샤', '푸르바 바드라파다', '우타라 바드라파다', '레바티',
] as const;

/** 라시(12궁) — 서양 별자리 이름으로 보여 준다. 다만 항성황도라 같은 생일의 서양 별자리와 대개 한 칸 다르다 */
export const RASHI_KO = ['양자리', '황소자리', '쌍둥이자리', '게자리', '사자자리', '처녀자리', '천칭자리', '전갈자리', '사수자리', '염소자리', '물병자리', '물고기자리'] as const;

/** 바샤(지배 관계) 무리: 0 네발짐승 · 1 사람 · 2 물짐승 · 3 들짐승 · 4 벌레 */
export type Vashya = 0 | 1 | 2 | 3 | 4;

/** 저장하는 달 정보 — 이것만 남긴다 */
export interface MoonFacts {
  /** 낙샤트라 0~26 */
  nak: number;
  /** 라시 0~11 (양자리=0) */
  rashi: number;
  vashya: Vashya;
  /** 하루 중 언제 태어났어도 같은 값인가 (시각을 모르면 그날 0시·24시를 둘 다 본다) */
  sure: boolean;
}

function vashyaOf(lon: number): Vashya {
  const r = Math.floor(lon / 30);
  const firstHalf = lon % 30 < 15;
  switch (r) {
    case 0: case 1: return 0;           // 양·황소
    case 2: case 5: case 6: case 10: return 1; // 쌍둥이·처녀·천칭·물병
    case 3: case 11: return 2;          // 게·물고기
    case 4: return 3;                   // 사자
    case 7: return 4;                   // 전갈
    case 8: return firstHalf ? 1 : 0;   // 사수: 앞 절반 사람, 뒤 절반 말
    default: return firstHalf ? 0 : 2;  // 염소: 앞 절반 염소, 뒤 절반 물고기
  }
}

function factsAt(utcMs: number): Omit<MoonFacts, 'sure'> {
  const lon = moonSiderealLongitude(utcMs);
  return { nak: Math.floor(lon / (360 / 27)) % 27, rashi: Math.floor(lon / 30) % 12, vashya: vashyaOf(lon) };
}

/**
 * 태어난 순간의 달 정보.
 * @param birthUtcMs 태어난 순간(UTC). 시각을 모르면 그날 정오
 * @param dayRangeUtcMs 시각을 모를 때만: 그날 0시와 다음 날 0시(UTC). 둘의 결과가 다르면 sure=false
 */
export function moonFacts(birthUtcMs: number, dayRangeUtcMs?: readonly [number, number]): MoonFacts {
  const f = factsAt(birthUtcMs);
  if (!dayRangeUtcMs) return { ...f, sure: true };
  const a = factsAt(dayRangeUtcMs[0]);
  const b = factsAt(dayRangeUtcMs[1] - 60000);
  const same = (x: Omit<MoonFacts, 'sure'>) => x.nak === f.nak && x.rashi === f.rashi && x.vashya === f.vashya;
  return { ...f, sure: same(a) && same(b) };
}

export function isMoonFacts(v: unknown): v is MoonFacts {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  const int = (x: unknown, max: number) => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= max;
  return int(o.nak, 26) && int(o.rashi, 11) && int(o.vashya, 4) && typeof o.sure === 'boolean';
}

// ── 8항목 ───────────────────────────────────────────────

/** 바르나 (1점) — 라시별 계급. 4 브라민 · 3 크샤트리아 · 2 바이샤 · 1 수드라 */
const VARNA = [3, 2, 1, 4, 3, 2, 1, 4, 3, 2, 1, 4];

const VASHYA_SCORE: number[][] = [
  [2, 1, 1, 0.5, 1],
  [1, 2, 0.5, 0, 1],
  [1, 0.5, 2, 1, 1],
  [0.5, 0, 1, 2, 0],
  [1, 1, 1, 0, 2],
];

/** 요니 (4점) — 낙샤트라별 동물 14종 */
export const YONI_KO = ['말', '코끼리', '양', '뱀', '개', '고양이', '쥐', '소', '물소', '호랑이', '사슴', '원숭이', '몽구스', '사자'] as const;
const YONI_OF_NAK = [0, 1, 2, 3, 3, 4, 5, 2, 5, 6, 6, 7, 8, 9, 8, 9, 10, 10, 4, 11, 12, 11, 13, 0, 13, 7, 1];
const YONI_SCORE: number[][] = [
  [4, 2, 2, 3, 2, 2, 2, 1, 0, 1, 3, 3, 2, 1],
  [2, 4, 3, 3, 2, 2, 2, 2, 3, 1, 2, 3, 2, 0],
  [2, 3, 4, 2, 1, 2, 1, 3, 3, 1, 2, 0, 3, 1],
  [3, 3, 2, 4, 2, 1, 1, 1, 1, 2, 2, 2, 0, 2],
  [2, 2, 1, 2, 4, 2, 1, 2, 2, 1, 0, 2, 1, 1],
  [2, 2, 2, 1, 2, 4, 0, 2, 2, 1, 3, 3, 2, 1],
  [2, 2, 1, 1, 1, 0, 4, 2, 2, 2, 2, 2, 1, 2],
  [1, 2, 3, 1, 2, 2, 2, 4, 3, 0, 3, 2, 2, 1],
  [0, 3, 3, 1, 2, 2, 2, 3, 4, 1, 2, 2, 2, 1],
  [1, 1, 1, 2, 1, 1, 2, 0, 1, 4, 1, 1, 2, 1],
  [3, 2, 2, 2, 0, 3, 2, 3, 2, 1, 4, 2, 2, 1],
  [3, 3, 0, 2, 2, 3, 2, 2, 2, 1, 2, 4, 3, 2],
  [2, 2, 3, 0, 1, 2, 1, 2, 2, 2, 2, 3, 4, 2],
  [1, 0, 1, 2, 1, 1, 2, 1, 1, 1, 1, 2, 2, 4],
];

/** 그라하 마이트리 (5점) — 라시 주인 행성끼리의 사이. 0 해 · 1 달 · 2 화성 · 3 수성 · 4 목성 · 5 금성 · 6 토성 */
const RASHI_LORD = [2, 5, 3, 1, 0, 3, 5, 2, 4, 6, 6, 4];
/** [행성][상대] = 2 친구 · 1 보통 · 0 적 (고전 자연 관계) */
const FRIEND: number[][] = [
  [2, 2, 2, 1, 2, 0, 0],
  [2, 2, 1, 2, 1, 1, 1],
  [2, 2, 2, 0, 2, 1, 1],
  [2, 0, 1, 2, 1, 2, 1],
  [2, 2, 2, 0, 2, 0, 1],
  [0, 0, 1, 2, 1, 2, 2],
  [0, 0, 0, 2, 1, 2, 2],
];
function maitri(la: number, lb: number): number {
  if (la === lb) return 5;
  const x = FRIEND[la][lb], y = FRIEND[lb][la];
  const key = [x, y].sort().join('');
  // 22 친구-친구 · 12 친구-보통 · 11 보통-보통 · 02 친구-적 · 01 보통-적 · 00 적-적
  return ({ '22': 5, '12': 4, '11': 3, '02': 1, '01': 0.5, '00': 0 } as Record<string, number>)[key];
}

/** 가나 (6점) — 0 데바(신) · 1 마누샤(사람) · 2 락샤사(도깨비) */
export const GANA_KO = ['신', '사람', '도깨비'] as const;
const GANA_OF_NAK = [0, 1, 2, 1, 0, 1, 0, 0, 2, 2, 1, 1, 0, 2, 0, 2, 0, 2, 2, 1, 1, 0, 2, 2, 1, 1, 0];
/** [신랑][신부] */
const GANA_SCORE: number[][] = [
  [6, 6, 1],
  [5, 6, 0],
  [1, 0, 6],
];

/** 나디 (8점) — 0 바타 · 1 피타 · 2 카파. 같으면 0점 */
const NADI_OF_NAK = [0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2];

/** 타라 — a 에서 b 까지 센 낙샤트라 번호가 3·5·7번째 별(나쁜 별)이면 0 */
function taraHalf(from: number, to: number): number {
  const n = ((to - from + 27) % 27) + 1;
  const t = ((n - 1) % 9) + 1;
  return t === 3 || t === 5 || t === 7 ? 0 : 1.5;
}

export type KootaKey = 'varna' | 'vashya' | 'tara' | 'yoni' | 'maitri' | 'gana' | 'bhakoot' | 'nadi';
export const KOOTA_MAX: Record<KootaKey, number> = { varna: 1, vashya: 2, tara: 3, yoni: 4, maitri: 5, gana: 6, bhakoot: 7, nadi: 8 };
export const KOOTA_KO: Record<KootaKey, string> = {
  varna: '기질', vashya: '끌림', tara: '운의 박자', yoni: '본능', maitri: '마음 맞음', gana: '성향', bhakoot: '같이 가는 방향', nadi: '체질',
};

export interface KundaliMatch {
  /** 0~36, 0.5 단위 */
  total: number;
  kootas: Record<KootaKey, number>;
  /** 둘 중 한 명이라도 시각을 몰라서 달자리가 확실하지 않은가 */
  unsure: boolean;
}

export function ashtakoota(a: MoonFacts, b: MoonFacts): KundaliMatch {
  const varna = (VARNA[a.rashi] >= VARNA[b.rashi] ? 1 : 0) / 2 + (VARNA[b.rashi] >= VARNA[a.rashi] ? 1 : 0) / 2;
  const vashya = VASHYA_SCORE[a.vashya][b.vashya];
  const tara = taraHalf(a.nak, b.nak) + taraHalf(b.nak, a.nak);
  const yoni = YONI_SCORE[YONI_OF_NAK[a.nak]][YONI_OF_NAK[b.nak]];
  const gm = maitri(RASHI_LORD[a.rashi], RASHI_LORD[b.rashi]);
  const ga = GANA_OF_NAK[a.nak], gb = GANA_OF_NAK[b.nak];
  const gana = (GANA_SCORE[ga][gb] + GANA_SCORE[gb][ga]) / 2;
  const d = ((b.rashi - a.rashi + 12) % 12) + 1;
  const bhakoot = [2, 12, 5, 9, 6, 8].includes(d) ? 0 : 7;
  const nadi = NADI_OF_NAK[a.nak] === NADI_OF_NAK[b.nak] ? 0 : 8;
  const kootas = { varna, vashya, tara, yoni, maitri: gm, gana, bhakoot, nadi };
  const total = Object.values(kootas).reduce((s, x) => s + x, 0);
  return { total: Math.round(total * 2) / 2, kootas, unsure: !a.sure || !b.sure };
}

/** 36점 → 한 줄. 인도에서 흔히 쓰는 구간(18점 미만은 결혼 궁합으론 비추천)을 친구 말투로 */
export function kundaliLine(total: number): string {
  if (total >= 32) return '인도식으론 거의 만점이에요. 오래 편하게 가는 사이예요.';
  if (total >= 25) return '인도식으로도 잘 맞는 사이예요.';
  if (total >= 18) return '인도식 합격선(18점)은 넘었어요.';
  return '인도식 합격선(18점) 아래예요. 그래도 친구로 지내기엔 충분해요.';
}

/** 점수에서 제일 크게 깎인 항목 — "왜 이 점수냐"에 한 줄로 답할 때 */
export function weakestKoota(m: KundaliMatch): KootaKey | null {
  let worst: KootaKey | null = null;
  let loss = 0;
  for (const k of Object.keys(KOOTA_MAX) as KootaKey[]) {
    const l = KOOTA_MAX[k] - m.kootas[k];
    if (l > loss) { loss = l; worst = k; }
  }
  return worst;
}
