/**
 * 늦게 도착한 값으로 입력 칸을 채워도 되는가 (2026-12-27 채점 중 발견).
 * 로그인한 사람의 프로필은 화면이 뜬 뒤에 도착한다. 그 사이에 생일을 치기 시작했으면 채우지 않는다 —
 * 예전에는 친 생년월일이 프로필 생일로 바뀌었고(시간·성별은 그 뒤에 고른 값이 남아 뒤섞였다), 그대로 풀이가 나갔다.
 */
export interface PrefillTarget { name: string; year: string; month: string; day: string; hour: string; unknownHour: boolean; sex: string }

export function canPrefill(f: PrefillTarget): boolean {
  return !f.year && !f.month && !f.day && !f.hour && !f.unknownHour && !f.sex && !f.name;
}
