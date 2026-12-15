/**
 * 생년월일 한 칸 입력 (UX 기준 원칙 4 — "8자리 숫자 한 칸").
 *
 * 화면은 숫자 8자리(YYYYMMDD)만 받고, 보여 줄 때 "1995.03.14" 처럼 점을 넣는다.
 * 폼 상태는 예전처럼 year/month/day 문자열로 남겨 둔다 — 저장된 입력, 프로필 채우기, 기존 검사가 그대로 돈다.
 */

export type CalType = 'solar' | 'lunar';

export interface BirthParts { year: string; month: string; day: string }

/**
 * 붙여넣기·자동완성까지 받아서 숫자 8자리 이하로.
 * "1995-3-14", "1995. 3. 14", "1995년 3월 14일" 처럼 구분자가 있으면 덩어리별로 두 자리를 채운다.
 */
export function normalizeBirthInput(raw: string): string {
  const s = raw.trim();
  const groups = s.split(/[^0-9]+/).filter(Boolean);
  // 화면이 보여 주는 "1995.03.1"(치는 중)은 채우지 않는다 — 월이 한 자리이거나 점이 아닌 구분자일 때만 붙여넣기로 본다
  const pasted = /[^0-9.]/.test(s) || (groups[1]?.length === 1);
  if (pasted && groups.length >= 3 && groups[0].length === 4) {
    const [y, m, d] = groups;
    if (m.length <= 2 && d.length <= 2) return (y + m.padStart(2, '0') + d.padStart(2, '0')).slice(0, 8);
  }
  return s.replace(/\D/g, '').slice(0, 8);
}

/** "19950314" → "1995.03.14", 덜 친 것도 그대로 ("1995" → "1995", "19950" → "1995.0") */
export function formatBirthDigits(digits: string): string {
  const d = digits.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 4) return d;
  if (d.length <= 6) return `${d.slice(0, 4)}.${d.slice(4)}`;
  return `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6)}`;
}

/** 폼의 year/month/day → 숫자 8자리 (하나라도 비면 있는 데까지) */
export function partsToDigits(p: BirthParts): string {
  const y = p.year.replace(/\D/g, '');
  if (!y) return '';
  if (y.length < 4 || !p.month) return y.slice(0, 4);
  const m = p.month.replace(/\D/g, '').padStart(2, '0').slice(-2);
  if (!p.day) return y + m;
  const d = p.day.replace(/\D/g, '').padStart(2, '0').slice(-2);
  return y + m + d;
}

/** 숫자 8자리 → 폼의 year/month/day (앞 0 은 뺀다: 기존 폼이 "3" 처럼 저장했다) */
export function digitsToParts(digits: string): BirthParts {
  const d = digits.replace(/\D/g, '').slice(0, 8);
  const strip = (x: string) => (x ? String(parseInt(x, 10)) : '');
  return {
    year: d.length >= 4 ? d.slice(0, 4) : d,
    month: d.length >= 6 ? strip(d.slice(4, 6)) : '',
    day: d.length === 8 ? strip(d.slice(6, 8)) : '',
  };
}

const MAX_YEAR = 2100;

function daysInSolarMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/**
 * 칸을 떠날 때 보는 검사. 문제가 없으면 null.
 * 음력은 큰달이 30일까지라 30일까지만 본다 (실제 그달 일수는 변환할 때 다시 본다).
 */
export function birthDigitsError(
  digits: string,
  cal: CalType,
  opts: { minYear?: number; today?: Date } = {},
): string | null {
  const minYear = opts.minYear ?? 1880;
  const today = opts.today ?? new Date();
  const d = digits.replace(/\D/g, '');
  if (!d) return '생년월일 8자리를 입력해 주세요. 예) 19950314';
  if (d.length < 8) return '8자리를 모두 입력해 주세요. 예) 1995년 3월 14일 → 19950314';
  const y = +d.slice(0, 4), m = +d.slice(4, 6), day = +d.slice(6, 8);
  if (y < minYear || y > MAX_YEAR) return `태어난 해는 ${minYear}~${MAX_YEAR} 사이로 입력해 주세요.`;
  if (m < 1 || m > 12) return '월은 01~12 사이예요.';
  const maxDay = cal === 'lunar' ? 30 : daysInSolarMonth(y, m);
  if (day < 1 || day > maxDay) {
    return cal === 'lunar' ? '음력 날짜는 30일까지예요.' : `${y}년 ${m}월은 ${maxDay}일까지예요.`;
  }
  if (cal === 'solar') {
    const born = Date.UTC(y, m - 1, day);
    const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    if (born > now) return '오늘보다 뒤 날짜예요. 다시 확인해 주세요.';
  }
  return null;
}

/** 확인 문구 "1995년 3월 14일 (양력)" — 8자리가 다 찼고 맞을 때만 */
export function birthReadable(digits: string, cal: CalType, leap = false): string | null {
  const d = digits.replace(/\D/g, '');
  if (d.length !== 8) return null;
  const y = +d.slice(0, 4), m = +d.slice(4, 6), day = +d.slice(6, 8);
  const label = cal === 'lunar' ? (leap ? '음력 윤달' : '음력') : '양력';
  return `${y}년 ${m}월 ${day}일 (${label})`;
}
