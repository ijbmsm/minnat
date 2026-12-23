/**
 * 다른 나라 운세 — 같은 생일을 다른 나라 방식으로 (2026-12-21).
 *
 * 전부 계산이다. AI 를 부르지 않고, 표에 없는 문장은 만들지 않는다.
 *  · 서양 점성술: 태양·달 별자리(회귀황도), 상승궁(출생지 위도·경도 필요)
 *  · 인도 베딕 점성술: 항성황도(라히리 아야남샤) 태양 라시 + 달의 낙샤트라(27수)
 *  · 마야력: 촐킨 260일 (GMT 상관 584283)
 *  · 수비학: 생명수 (11·22·33 은 줄이지 않는다)
 *  · 띠: 나라마다 해가 바뀌는 날과 동물이 다르다 (한국 사주=입춘, 중국·베트남=설날, 일본=1월 1일)
 *
 * 천문 계산은 Meeus『Astronomical Algorithms』의 저정밀 식이다. 태양 ±0.01°, 달 ±0.1° 안팎이라
 * 별자리 경계(30°)·낙샤트라 경계(13°20′) 바로 옆이 아니면 결과가 같다. 경계 옆이면 nearCusp 로 알린다.
 * ΔT(1분 안팎)는 무시한다.
 */

const D2R = Math.PI / 180;
const norm360 = (x: number) => ((x % 360) + 360) % 360;
const mod = (n: number, m: number) => ((n % m) + m) % m;

/* ── 천문 ── */

/** UTC Date → 율리우스일 */
export function julianDay(utc: Date): number {
  return utc.getTime() / 86_400_000 + 2440587.5;
}

/** 태양 겉보기 황경(도). Meeus 25장 저정밀. */
export function sunLongitude(jd: number): number {
  const T = (jd - 2451545.0) / 36525;
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * D2R;
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M)
    + (0.019993 - 0.000101 * T) * Math.sin(2 * M)
    + 0.000289 * Math.sin(3 * M);
  const omega = (125.04 - 1934.136 * T) * D2R;
  return norm360(L0 + C - 0.00569 - 0.00478 * Math.sin(omega));
}

/** 달 황경(도). Meeus 47장 주요 항 24개 — 오차 0.1° 안팎. */
export function moonLongitude(jd: number): number {
  const T = (jd - 2451545.0) / 36525;
  const Lp = 218.3164477 + 481267.88123421 * T;
  const D = (297.8501921 + 445267.1114034 * T) * D2R;
  const M = (357.5291092 + 35999.0502909 * T) * D2R;
  const Mp = (134.9633964 + 477198.8675055 * T) * D2R;
  const F = (93.2720950 + 483202.0175233 * T) * D2R;
  const E = 1 - 0.002516 * T;
  const terms: [number, number][] = [
    [6288774, Math.sin(Mp)],
    [1274027, Math.sin(2 * D - Mp)],
    [658314, Math.sin(2 * D)],
    [213618, Math.sin(2 * Mp)],
    [-185116 * E, Math.sin(M)],
    [-114332, Math.sin(2 * F)],
    [58793, Math.sin(2 * D - 2 * Mp)],
    [57066 * E, Math.sin(2 * D - M - Mp)],
    [53322, Math.sin(2 * D + Mp)],
    [45758 * E, Math.sin(2 * D - M)],
    [-40923 * E, Math.sin(M - Mp)],
    [-34720, Math.sin(D)],
    [-30383 * E, Math.sin(M + Mp)],
    [15327, Math.sin(2 * D - 2 * F)],
    [-12528, Math.sin(Mp + 2 * F)],
    [10980, Math.sin(Mp - 2 * F)],
    [10675, Math.sin(4 * D - Mp)],
    [10034, Math.sin(3 * Mp)],
    [8548, Math.sin(4 * D - 2 * Mp)],
    [-7888 * E, Math.sin(2 * D + M - Mp)],
    [-6766 * E, Math.sin(2 * D + M)],
    [-5163, Math.sin(D - Mp)],
    [4987 * E, Math.sin(D + M)],
    [4036 * E, Math.sin(2 * D - M + Mp)],
  ];
  const sum = terms.reduce((s, [a, v]) => s + a * v, 0);
  return norm360(Lp + sum / 1e6);
}

/** 황도 경사(도) */
function obliquity(jd: number): number {
  const T = (jd - 2451545.0) / 36525;
  return 23.439291 - 0.0130042 * T;
}

/** 그리니치 평균항성시(도) */
function gmst(jd: number): number {
  const T = (jd - 2451545.0) / 36525;
  return norm360(280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * T * T - (T * T * T) / 38710000);
}

/** 상승궁 황경(도) — 출생 순간 동쪽 지평선에 걸린 황도 점. latDeg 북위 +, lonDeg 동경 + */
export function ascendantLongitude(jd: number, latDeg: number, lonDeg: number): number {
  const ramc = norm360(gmst(jd) + lonDeg) * D2R;
  const eps = obliquity(jd) * D2R;
  const phi = latDeg * D2R;
  const y = Math.cos(ramc);
  const x = -(Math.sin(ramc) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps));
  return norm360(Math.atan2(y, x) / D2R);
}

/** 라히리 아야남샤(도) — J2000 에 23°51′11″, 해마다 50.29″ */
export function lahiriAyanamsa(jd: number): number {
  return 23.853 + 0.0139689 * ((jd - 2451545.0) / 365.25);
}

/* ── 별자리 ── */

export const SIGNS = [
  '양자리', '황소자리', '쌍둥이자리', '게자리', '사자자리', '처녀자리',
  '천칭자리', '전갈자리', '사수자리', '염소자리', '물병자리', '물고기자리',
] as const;

/** 별자리 한 줄 — 짧게, 단정하지 않게 */
export const SIGN_LINE: readonly string[] = [
  '일단 부딪혀 보는 사람',
  '느려도 안 무너지는 사람',
  '말 빠르고 궁금한 게 많은 사람',
  '자기 사람부터 챙기는 사람',
  '무대에 서면 살아나는 사람',
  '작은 틈이 먼저 보이는 사람',
  '분위기와 균형을 재는 사람',
  '꽂히면 끝까지 가는 사람',
  '떠나야 숨이 트이는 사람',
  '한 계단씩 오르는 사람',
  '남들과 다르게 가는 사람',
  '남의 마음에 잘 젖는 사람',
];

/** 별자리 원소 — 불·흙·공기·물 순환 */
export const SIGN_ELEMENT = ['불', '흙', '공기', '물'] as const;
export const signElement = (sign: number) => SIGN_ELEMENT[sign % 4];

/** 베딕 라시 이름 (산스크리트 소리) */
export const RASHI = [
  '메샤', '브리샤바', '미투나', '카르카', '심하', '칸야',
  '툴라', '브리슈치카', '다누', '마카라', '쿰바', '미나',
] as const;

export const NAKSHATRA = [
  '아슈위니', '바라니', '크리티카', '로히니', '므리가시라', '아르드라', '푸나르바수', '푸쉬야', '아쉴레샤',
  '마가', '푸르바 팔구니', '우타라 팔구니', '하스타', '치트라', '스와티', '비샤카', '아누라다', '지에슈타',
  '물라', '푸르바 아샤다', '우타라 아샤다', '슈라바나', '다니슈타', '샤타비샤', '푸르바 바드라파다', '우타라 바드라파다', '레바티',
] as const;

/** 낙샤트라 상징 · 한 줄 (전통 상징을 쉬운 말로) */
export const NAKSHATRA_LINE: readonly string[] = [
  '말 머리 · 빨리 낫고 빨리 움직임',
  '품는 그릇 · 짊어지는 힘',
  '칼날 · 잘라 내는 결단',
  '수레 · 끌어당기는 매력',
  '사슴 머리 · 찾아다니는 호기심',
  '눈물 한 방울 · 폭풍 뒤의 새 출발',
  '화살통 · 몇 번이고 다시 돌아옴',
  '젖 짜는 소 · 돌보고 키움',
  '똬리 튼 뱀 · 속을 꿰뚫어 봄',
  '왕좌 · 뿌리와 자존심',
  '침대 앞다리 · 즐기고 쉬는 힘',
  '침대 뒷다리 · 약속을 지킴',
  '손 · 손재주와 요령',
  '빛나는 보석 · 꾸미는 감각',
  '바람에 흔들리는 싹 · 혼자 서는 힘',
  '개선문 · 목표에 매달림',
  '연꽃 · 오래가는 우정',
  '귀걸이 · 맏이의 책임',
  '묶인 뿌리 · 밑바닥까지 파고듦',
  '부채 · 꺾이지 않음',
  '코끼리 엄니 · 끝내 이김',
  '귀 · 잘 듣는 사람',
  '북 · 리듬과 재주',
  '빈 원 · 혼자만의 세계',
  '두 얼굴 · 극과 극을 오감',
  '깊은 물 · 가라앉은 차분함',
  '물고기 · 길을 안내하고 마무리함',
];

/** 경계에서 이만큼(도) 안이면 "경계 근처" */
const CUSP_DEG = 0.5;

export interface SignPos {
  /** 0=양자리 … 11=물고기자리 */
  sign: number;
  /** 그 자리 안에서 몇 도 (0~30) */
  deg: number;
  nearCusp: boolean;
}

function signOf(lon: number): SignPos {
  const sign = Math.floor(norm360(lon) / 30);
  const deg = norm360(lon) - sign * 30;
  return { sign, deg, nearCusp: deg < CUSP_DEG || deg > 30 - CUSP_DEG };
}

/* ── 마야 촐킨 ── */

export const MAYA_SIGN = [
  '악어', '바람', '밤', '씨앗', '뱀', '죽음', '사슴', '별', '물', '개',
  '원숭이', '길', '갈대', '재규어', '독수리', '부엉이', '땅', '부싯돌', '폭풍', '태양',
] as const;
/** 마야어(유카텍) 이름 */
export const MAYA_SIGN_NATIVE = [
  '이믹스', '이크', '아크발', '칸', '치칸', '키미', '마닉', '라마트', '물루크', '오크',
  '추웬', '에브', '벤', '이시', '멘', '키브', '카반', '에츠납', '카와크', '아하우',
] as const;
export const MAYA_LINE: readonly string[] = [
  '처음을 여는 사람',
  '말과 숨으로 퍼뜨리는 사람',
  '속에 깊은 집을 짓는 사람',
  '심은 걸 끝까지 키우는 사람',
  '몸의 감이 빠른 사람',
  '끝내고 다시 시작하는 사람',
  '길을 지키는 사람',
  '보기 좋게 만드는 사람',
  '감정이 차오르는 사람',
  '내 무리를 지키는 사람',
  '놀이로 일하는 사람',
  '사람 사이 길을 내는 사람',
  '집안을 세우는 사람',
  '밤에 눈이 밝은 사람',
  '멀리 내다보는 사람',
  '오래 생각하는 사람',
  '흐름을 읽는 사람',
  '솔직하게 자르는 사람',
  '판을 뒤집는 사람',
  '가운데서 빛나는 사람',
];

/** 그레고리력 → JDN (정오 기준 정수) */
export function jdnOf(y: number, m: number, d: number): number {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
}

const MAYA_GMT = 584283;

/** 촐킨: 숫자 1~13 + 날 이름 0~19. 2012-12-21 = 4 아하우(태양) */
export function tzolkin(y: number, m: number, d: number): { number: number; sign: number } {
  const k = jdnOf(y, m, d) - MAYA_GMT;
  return { number: mod(k + 3, 13) + 1, sign: mod(k + 19, 20) };
}

/* ── 수비학 ── */

const MASTER = new Set([11, 22, 33]);

function reduce(n: number, keepMaster: boolean): number {
  while (n > 9 && !(keepMaster && MASTER.has(n))) {
    n = String(n).split('').reduce((s, c) => s + Number(c), 0);
  }
  return n;
}

/** 생명수 — 연·월·일을 따로 줄이고 더한 뒤 다시 줄인다 (11·22·33 은 남긴다) */
export function lifePath(y: number, m: number, d: number): number {
  return reduce(reduce(y, true) + reduce(m, true) + reduce(d, true), true);
}

export const LIFE_PATH_LINE: Record<number, string> = {
  1: '먼저 시작하는 사람',
  2: '맞춰 주고 이어 주는 사람',
  3: '말과 재미로 사는 사람',
  4: '차곡차곡 쌓는 사람',
  5: '묶이면 답답한 사람',
  6: '주변을 챙기는 사람',
  7: '혼자 파고드는 사람',
  8: '돈과 판을 굴리는 사람',
  9: '넓게 품는 사람',
  11: '촉이 먼저 오는 사람',
  22: '큰 판을 짓는 사람',
  33: '돌보며 가르치는 사람',
};

/* ── 나라별 띠 ── */

export const ANIMAL_KR = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'] as const;
/** 일본은 돼지 대신 멧돼지 */
export const ANIMAL_JP = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '멧돼지'] as const;
/** 베트남은 소 대신 물소, 토끼 대신 고양이, 양 대신 염소 */
export const ANIMAL_VN = ['쥐', '물소', '호랑이', '고양이', '용', '뱀', '말', '염소', '원숭이', '닭', '개', '돼지'] as const;

export const yearBranchOf = (year: number) => mod(year - 4, 12);

/** 띠 동물을 흔히 어떤 사람으로 보는지 — 전통 이미지를 한 줄로 (재미용). 나라별 동물 이름 포함 */
export const ANIMAL_LINE: Record<string, string> = {
  쥐: '눈치 빠르고 알뜰한 사람', 소: '묵묵히 끝까지 가는 사람', 호랑이: '앞에 나서는 용감한 사람', 토끼: '부드럽고 조심성 있는 사람',
  용: '판을 크게 벌이는 사람', 뱀: '생각이 깊고 속을 잘 안 보이는 사람', 말: '활발하고 가만있지 못하는 사람', 양: '순하고 정 많은 사람',
  원숭이: '재주 많고 머리가 빨리 도는 사람', 닭: '꼼꼼하고 부지런한 사람', 개: '의리 있고 믿음직한 사람', 돼지: '너그럽고 복 많은 사람',
  멧돼지: '너그럽고 복 많은 사람', 물소: '묵묵히 끝까지 가는 사람', 염소: '순하고 정 많은 사람', 고양이: '느긋하고 제 페이스대로 사는 사람',
};

export type ZodiacCountry = 'kr' | 'cn' | 'jp' | 'vn';

export interface ZodiacRow {
  country: ZodiacCountry;
  /** 지지 0~11 */
  branch: number;
  animal: string;
  /** 해가 바뀌는 날 설명 */
  rule: string;
}

/**
 * 나라별 띠.
 * @param sajuYear 한국 사주 연도(입춘 기준) — 엔진의 trace.sajuYear
 * @param lunarNewYear 그 해 설날(양력). 모르면 null → 중국·베트남도 입춘 기준으로 둔다
 */
export function zodiacByCountry(
  birth: { year: number; month: number; day: number },
  sajuYear: number,
  lunarNewYear: { month: number; day: number } | null,
): ZodiacRow[] {
  const beforeSeollal = lunarNewYear
    ? birth.month < lunarNewYear.month || (birth.month === lunarNewYear.month && birth.day < lunarNewYear.day)
    : null;
  const lunarYear = beforeSeollal === null ? sajuYear : beforeSeollal ? birth.year - 1 : birth.year;
  const kr = yearBranchOf(sajuYear);
  const cn = yearBranchOf(lunarYear);
  const jp = yearBranchOf(birth.year);
  return [
    { country: 'kr', branch: kr, animal: ANIMAL_KR[kr], rule: '입춘에 해가 바뀌어요' },
    { country: 'cn', branch: cn, animal: ANIMAL_KR[cn], rule: '설날에 해가 바뀌어요' },
    { country: 'jp', branch: jp, animal: ANIMAL_JP[jp], rule: '1월 1일에 해가 바뀌어요' },
    { country: 'vn', branch: cn, animal: ANIMAL_VN[cn], rule: '설날(뗏)에 해가 바뀌어요' },
  ];
}

/* ── 한 번에 ── */

export interface WorldReading {
  western: { sun: SignPos; moon: SignPos | null; rising: SignPos | null };
  vedic: { sun: SignPos; moon: SignPos | null; nakshatra: number | null; nakshatraNear: boolean };
  maya: { number: number; sign: number };
  lifePath: number;
  /** 시간을 몰라 달을 정오 기준으로 잡았나 */
  moonApprox: boolean;
}

export interface WorldInput {
  /** 출생 UTC 인스턴트 (시간을 모르면 그날 정오 KST) */
  birthUTC: Date;
  /** 달력 생일 (태어난 곳 날짜) */
  civil: { year: number; month: number; day: number };
  timeKnown: boolean;
  lat: number;
  lon: number;
}

/** 시간을 몰라도 달 자리는 정오 기준으로 보여 주되, 하루 13° 움직이니 대략이라고 표시한다 */
export function worldReading(inp: WorldInput): WorldReading {
  const jd = julianDay(inp.birthUTC);
  const sunLon = sunLongitude(jd);
  const moonLon = moonLongitude(jd);
  const ayan = lahiriAyanamsa(jd);
  const moonSid = norm360(moonLon - ayan);
  const nakIdx = Math.floor(moonSid / (360 / 27));
  const nakPos = moonSid - nakIdx * (360 / 27);
  const moonSign = signOf(moonLon);
  const vedicMoon = signOf(moonSid);
  return {
    western: {
      sun: signOf(sunLon),
      moon: inp.timeKnown ? moonSign : { ...moonSign, nearCusp: moonSign.deg < 6.5 || moonSign.deg > 23.5 },
      rising: inp.timeKnown ? signOf(ascendantLongitude(jd, inp.lat, inp.lon)) : null,
    },
    vedic: {
      sun: signOf(norm360(sunLon - ayan)),
      moon: vedicMoon,
      nakshatra: nakIdx,
      nakshatraNear: inp.timeKnown ? (nakPos < 0.3 || nakPos > 360 / 27 - 0.3) : (nakPos < 6.5 || nakPos > 360 / 27 - 6.5),
    },
    maya: tzolkin(inp.civil.year, inp.civil.month, inp.civil.day),
    lifePath: lifePath(inp.civil.year, inp.civil.month, inp.civil.day),
    moonApprox: !inp.timeKnown,
  };
}

export { signOf };
