/**
 * "같은 사람" 을 정하는 한 곳 (2026-12-27, 플랜 5 W1).
 *
 * 예전에는 기준이 넷이었다: 구매는 시·분·경도까지 든 해시, 저장분은 버전이 든 요청 키, 받아 둔 글은 연월일시, 새해 운세는 주소의 주문 번호.
 * 폼이 값을 조금만 달리 채워도(분을 안 채움, 서울 근처 도시를 서울로 바꿈, 시진 가운데 시각으로 보냄) 같은 사람이 다른 사람이 됐고,
 * 산 풀이가 다시 잠겨 또 결제될 수 있었다.
 *
 * 기준: 연 · 월 · 일 · 시진(12칸, 모르면 x) · 성별. 분과 경도는 보지 않는다 (사용자 승인 — 같은 날 같은 시진의 다른 사람이 같이 열리는 것은 감수한다).
 * 시가 아니라 시진인 이유: 새해 운세 화면은 시진을 고르게 하고 가운데 시각(신시 → 16:30)을 보낸다. 사주 화면에서 15시로 넣은 같은 사람과 "시" 로는 어긋난다.
 */
export interface SubjectLike {
  year: number; month: number; day: number; hour: number | null;
  minute?: number | null; sex: string; longitudeE?: number | null;
}

/** 시계 시각 → 시진 번호 (자시 0 … 해시 11). 23시와 0시는 같은 자시. 모르면 'x' */
export function sijinOf(hour: number | null | undefined): number | 'x' {
  if (hour === null || hour === undefined || !Number.isFinite(hour)) return 'x';
  return Math.floor((((hour % 24) + 24 + 1) % 24) / 2);
}

/** 그 시진에 드는 시계 시각 둘 — 저장된 풀이(birth_hour)를 같은 기준으로 찾을 때 쓴다 */
export function hoursOfSijin(hour: number): [number, number] {
  const b = sijinOf(hour) as number;
  return [(b * 2 + 23) % 24, b * 2];
}

export function subjectKey(p: SubjectLike): string {
  return [p.year, p.month, p.day, sijinOf(p.hour), p.sex].join('|');
}

async function sha(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
}
const salt = () => process.env.SAJU_SUBJECT_SALT ?? 'drinkplace-2027';

/** 누구의 풀이인지 — 생일 원문 대신 해시만 주문에 남긴다. 새 주문은 전부 이 값으로 적는다 */
export async function subjectHash(p: SubjectLike): Promise<string> {
  return sha(`${salt()}|v2|${subjectKey(p)}`);
}

/** 2026-12-27 이전 주문에 적힌 값 (시·분·경도까지). 읽을 때만 쓴다 */
export async function legacySubjectHash(p: SubjectLike): Promise<string> {
  const s = [p.year, p.month, p.day, p.hour ?? 'x', p.minute ?? 0, p.sex, (p.longitudeE ?? 127).toFixed(2)].join('|');
  return sha(`${salt()}|${s}`);
}

/** 주문을 찾을 때 — 새 값과 예전 값 둘 다 같은 사람으로 본다 */
export async function subjectHashes(p: SubjectLike): Promise<string[]> {
  return [await subjectHash(p), await legacySubjectHash(p)];
}
