/**
 * 해외 출생 입력 → 사주 기둥.
 *
 * 외국인은 대부분 한국 밖에서 태어났다. 그 도시 시계로 넣은 생일·시각을
 *   그 도시 시계 → UTC(Intl tzdata, 서머타임 포함) → 같은 순간의 한국 시계 → fromKST(…, 그 도시 경도)
 * 로 바꿔 사이트 엔진에 넣는다. world-birth.ts 의 "그 시계 시각에 거기서"와 같은 길이다.
 * 일·시주는 출생지 경도로 보정한 시각(사이트 기본 local_mean)으로 정해진다.
 */
import type { SeolgiIndex } from '../seolgi-loader';
import { computeFourPillars, fromKST, type FourPillars } from '../engine';
import { zonedWallToUTC, utcToKstWall } from '../world-birth';
import type { Lang } from './locale';

export interface IntlCity {
  id: string;
  name: Record<Lang, string>;
  tz: string;
  lon: number;
}

/** id 는 기기에 저장된다 — 바꾸지 말고 뒤에만 붙인다 */
export const INTL_CITIES: readonly IntlCity[] = [
  { id: 'newyork', name: { en: 'New York, USA', ja: 'ニューヨーク（アメリカ）' }, tz: 'America/New_York', lon: -74.01 },
  { id: 'boston', name: { en: 'Boston, USA', ja: 'ボストン（アメリカ）' }, tz: 'America/New_York', lon: -71.06 },
  { id: 'washington', name: { en: 'Washington DC, USA', ja: 'ワシントンDC（アメリカ）' }, tz: 'America/New_York', lon: -77.04 },
  { id: 'atlanta', name: { en: 'Atlanta, USA', ja: 'アトランタ（アメリカ）' }, tz: 'America/New_York', lon: -84.39 },
  { id: 'miami', name: { en: 'Miami, USA', ja: 'マイアミ（アメリカ）' }, tz: 'America/New_York', lon: -80.19 },
  { id: 'chicago', name: { en: 'Chicago, USA', ja: 'シカゴ（アメリカ）' }, tz: 'America/Chicago', lon: -87.63 },
  { id: 'houston', name: { en: 'Houston, USA', ja: 'ヒューストン（アメリカ）' }, tz: 'America/Chicago', lon: -95.37 },
  { id: 'dallas', name: { en: 'Dallas, USA', ja: 'ダラス（アメリカ）' }, tz: 'America/Chicago', lon: -96.8 },
  { id: 'denver', name: { en: 'Denver, USA', ja: 'デンバー（アメリカ）' }, tz: 'America/Denver', lon: -104.99 },
  { id: 'phoenix', name: { en: 'Phoenix, USA', ja: 'フェニックス（アメリカ）' }, tz: 'America/Phoenix', lon: -112.07 },
  { id: 'la', name: { en: 'Los Angeles, USA', ja: 'ロサンゼルス（アメリカ）' }, tz: 'America/Los_Angeles', lon: -118.24 },
  { id: 'sf', name: { en: 'San Francisco, USA', ja: 'サンフランシスコ（アメリカ）' }, tz: 'America/Los_Angeles', lon: -122.42 },
  { id: 'seattle', name: { en: 'Seattle, USA', ja: 'シアトル（アメリカ）' }, tz: 'America/Los_Angeles', lon: -122.33 },
  { id: 'honolulu', name: { en: 'Honolulu, USA', ja: 'ホノルル（アメリカ）' }, tz: 'Pacific/Honolulu', lon: -157.86 },
  { id: 'toronto', name: { en: 'Toronto, Canada', ja: 'トロント（カナダ）' }, tz: 'America/Toronto', lon: -79.38 },
  { id: 'vancouver', name: { en: 'Vancouver, Canada', ja: 'バンクーバー（カナダ）' }, tz: 'America/Vancouver', lon: -123.12 },
  { id: 'mexicocity', name: { en: 'Mexico City, Mexico', ja: 'メキシコシティ（メキシコ）' }, tz: 'America/Mexico_City', lon: -99.13 },
  { id: 'saopaulo', name: { en: 'São Paulo, Brazil', ja: 'サンパウロ（ブラジル）' }, tz: 'America/Sao_Paulo', lon: -46.63 },
  { id: 'buenosaires', name: { en: 'Buenos Aires, Argentina', ja: 'ブエノスアイレス（アルゼンチン）' }, tz: 'America/Argentina/Buenos_Aires', lon: -58.38 },
  { id: 'london', name: { en: 'London, UK', ja: 'ロンドン（イギリス）' }, tz: 'Europe/London', lon: -0.13 },
  { id: 'dublin', name: { en: 'Dublin, Ireland', ja: 'ダブリン（アイルランド）' }, tz: 'Europe/Dublin', lon: -6.26 },
  { id: 'paris', name: { en: 'Paris, France', ja: 'パリ（フランス）' }, tz: 'Europe/Paris', lon: 2.35 },
  { id: 'berlin', name: { en: 'Berlin, Germany', ja: 'ベルリン（ドイツ）' }, tz: 'Europe/Berlin', lon: 13.4 },
  { id: 'amsterdam', name: { en: 'Amsterdam, Netherlands', ja: 'アムステルダム（オランダ）' }, tz: 'Europe/Amsterdam', lon: 4.9 },
  { id: 'madrid', name: { en: 'Madrid, Spain', ja: 'マドリード（スペイン）' }, tz: 'Europe/Madrid', lon: -3.7 },
  { id: 'rome', name: { en: 'Rome, Italy', ja: 'ローマ（イタリア）' }, tz: 'Europe/Rome', lon: 12.5 },
  { id: 'stockholm', name: { en: 'Stockholm, Sweden', ja: 'ストックホルム（スウェーデン）' }, tz: 'Europe/Stockholm', lon: 18.07 },
  { id: 'warsaw', name: { en: 'Warsaw, Poland', ja: 'ワルシャワ（ポーランド）' }, tz: 'Europe/Warsaw', lon: 21.01 },
  { id: 'istanbul', name: { en: 'Istanbul, Türkiye', ja: 'イスタンブール（トルコ）' }, tz: 'Europe/Istanbul', lon: 28.98 },
  { id: 'dubai', name: { en: 'Dubai, UAE', ja: 'ドバイ（UAE）' }, tz: 'Asia/Dubai', lon: 55.27 },
  { id: 'delhi', name: { en: 'New Delhi, India', ja: 'ニューデリー（インド）' }, tz: 'Asia/Kolkata', lon: 77.21 },
  { id: 'bangkok', name: { en: 'Bangkok, Thailand', ja: 'バンコク（タイ）' }, tz: 'Asia/Bangkok', lon: 100.5 },
  { id: 'hanoi', name: { en: 'Hanoi, Vietnam', ja: 'ハノイ（ベトナム）' }, tz: 'Asia/Bangkok', lon: 105.85 },
  { id: 'jakarta', name: { en: 'Jakarta, Indonesia', ja: 'ジャカルタ（インドネシア）' }, tz: 'Asia/Jakarta', lon: 106.85 },
  { id: 'singapore', name: { en: 'Singapore', ja: 'シンガポール' }, tz: 'Asia/Singapore', lon: 103.82 },
  { id: 'kualalumpur', name: { en: 'Kuala Lumpur, Malaysia', ja: 'クアラルンプール（マレーシア）' }, tz: 'Asia/Kuala_Lumpur', lon: 101.69 },
  { id: 'manila', name: { en: 'Manila, Philippines', ja: 'マニラ（フィリピン）' }, tz: 'Asia/Manila', lon: 120.98 },
  { id: 'hongkong', name: { en: 'Hong Kong', ja: '香港' }, tz: 'Asia/Hong_Kong', lon: 114.17 },
  { id: 'taipei', name: { en: 'Taipei, Taiwan', ja: '台北（台湾）' }, tz: 'Asia/Taipei', lon: 121.56 },
  { id: 'shanghai', name: { en: 'Shanghai, China', ja: '上海（中国）' }, tz: 'Asia/Shanghai', lon: 121.47 },
  { id: 'beijing', name: { en: 'Beijing, China', ja: '北京（中国）' }, tz: 'Asia/Shanghai', lon: 116.4 },
  { id: 'seoul', name: { en: 'Seoul, South Korea', ja: 'ソウル（韓国）' }, tz: 'Asia/Seoul', lon: 127.0 }, // 한국어 화면의 서울과 같은 값 (126.98 이면 홀수 시 32분 출생의 시주가 갈렸다)
  { id: 'busan', name: { en: 'Busan, South Korea', ja: '釜山（韓国）' }, tz: 'Asia/Seoul', lon: 129.08 },
  { id: 'tokyo', name: { en: 'Tokyo, Japan', ja: '東京' }, tz: 'Asia/Tokyo', lon: 139.69 },
  { id: 'yokohama', name: { en: 'Yokohama, Japan', ja: '横浜' }, tz: 'Asia/Tokyo', lon: 139.64 },
  { id: 'osaka', name: { en: 'Osaka, Japan', ja: '大阪' }, tz: 'Asia/Tokyo', lon: 135.5 },
  { id: 'nagoya', name: { en: 'Nagoya, Japan', ja: '名古屋' }, tz: 'Asia/Tokyo', lon: 136.91 },
  { id: 'kyoto', name: { en: 'Kyoto, Japan', ja: '京都' }, tz: 'Asia/Tokyo', lon: 135.77 },
  { id: 'sapporo', name: { en: 'Sapporo, Japan', ja: '札幌' }, tz: 'Asia/Tokyo', lon: 141.35 },
  { id: 'sendai', name: { en: 'Sendai, Japan', ja: '仙台' }, tz: 'Asia/Tokyo', lon: 140.87 },
  { id: 'hiroshima', name: { en: 'Hiroshima, Japan', ja: '広島' }, tz: 'Asia/Tokyo', lon: 132.46 },
  { id: 'fukuoka', name: { en: 'Fukuoka, Japan', ja: '福岡' }, tz: 'Asia/Tokyo', lon: 130.4 },
  { id: 'naha', name: { en: 'Naha, Okinawa, Japan', ja: '那覇（沖縄）' }, tz: 'Asia/Tokyo', lon: 127.68 },
  { id: 'sydney', name: { en: 'Sydney, Australia', ja: 'シドニー（オーストラリア）' }, tz: 'Australia/Sydney', lon: 151.21 },
  { id: 'melbourne', name: { en: 'Melbourne, Australia', ja: 'メルボルン（オーストラリア）' }, tz: 'Australia/Melbourne', lon: 144.96 },
  { id: 'perth', name: { en: 'Perth, Australia', ja: 'パース（オーストラリア）' }, tz: 'Australia/Perth', lon: 115.86 },
  { id: 'auckland', name: { en: 'Auckland, New Zealand', ja: 'オークランド（ニュージーランド）' }, tz: 'Pacific/Auckland', lon: 174.76 },
];

export const cityById = (id: string): IntlCity | undefined => INTL_CITIES.find((c) => c.id === id);

/** 첫 화면 기본 도시: 기기 시간대와 같은 도시가 있으면 그것, 없으면 언어별 기본값 */
export function defaultCityId(lang: Lang, browserTz?: string): string {
  const hit = browserTz ? INTL_CITIES.find((c) => c.tz === browserTz) : undefined;
  return hit?.id ?? (lang === 'ja' ? 'tokyo' : 'newyork');
}

export interface IntlBirth {
  year: number; month: number; day: number;
  /** 모르면 null */
  hour: number | null; minute: number;
  sex: 'male' | 'female';
  cityId: string;
}

/** 도시 시계로 넣은 출생 → 사주 기둥. 시간을 모르면 날짜만으로 (연·월·일주) */
export function calcIntlSaju(index: SeolgiIndex, b: IntlBirth): FourPillars {
  const city = cityById(b.cityId) ?? cityById('seoul')!;
  if (b.hour === null) {
    return computeFourPillars(index, fromKST(b.year, b.month, b.day, null, 0, city.lon), b.sex);
  }
  const utc = zonedWallToUTC(city.tz, { year: b.year, month: b.month, day: b.day, hour: b.hour, minute: b.minute });
  const kst = utcToKstWall(utc);
  return computeFourPillars(index, fromKST(kst.year, kst.month, kst.day, kst.hour, kst.minute, city.lon), b.sex);
}

/* ── 이 기기에 기억하기 (서버로 보내지 않는다) ── */

export const INTL_REMEMBER_KEY = 'saju:intl:v1';

const isInt = (n: unknown, lo: number, hi: number): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= lo && n <= hi;

export function parseIntlBirth(raw: string | null): IntlBirth | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as Partial<IntlBirth>;
    if (!isInt(o.year, 1900, 2100) || !isInt(o.month, 1, 12) || !isInt(o.day, 1, 31)) return null;
    if (!(o.hour === null || isInt(o.hour, 0, 23)) || !isInt(o.minute, 0, 59)) return null;
    if (o.sex !== 'male' && o.sex !== 'female') return null;
    if (typeof o.cityId !== 'string' || !cityById(o.cityId)) return null;
    return { year: o.year, month: o.month, day: o.day, hour: o.hour, minute: o.minute, sex: o.sex, cityId: o.cityId };
  } catch {
    return null;
  }
}

/** 그 달에 있는 날짜인지 (2월 30일 같은 입력 차단) */
export function isRealDate(y: number, m: number, d: number): boolean {
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}
