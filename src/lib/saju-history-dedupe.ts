/** 같은 사람·같은 풀이·같은 질문을 여러 번 열면 목록에 같은 줄이 반복된다 — 가장 최근 것만 남긴다 */
export function dedupeHistory<T extends { type: string; birth_name: string | null; birth_year: number; birth_month: number; birth_day: number; birth_hour: number | null; concern: string | null; partner_name?: string | null }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((i) => {
    const key = [i.type, i.birth_name ?? '', i.birth_year, i.birth_month, i.birth_day, i.birth_hour ?? 'x', i.partner_name ?? '', (i.concern ?? '').trim()].join('|');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

