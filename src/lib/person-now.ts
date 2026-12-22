/**
 * 옛 기사 화면의 '지금은' — 기사 제목에 나온 사람이 지금 주인공인 진행 중 사안.
 *
 * 검색으로 들어온 사람은 대부분 몇 달 지난 기사에 떨어진다(2026-12 기준 기록 화면의 84% 가 2주 넘은 기사).
 * 그 기사가 어떤 사안에도 안 묶여 있으면 '그 뒤'를 보여 줄 길이 없었다. 예: 9월 김장겸·한준호 기사 —
 * 한준호는 12월 행정안전부 장관 임명 사안(기사 255건)의 주인공인데 화면은 그걸 몰랐다(사용자 지적 2026-12-20).
 * 사람 이름으로만 잇고, 그 사람이 사안의 주인공(앞 두 명)이거나 사안 제목에 나올 때만 잇는다.
 * LLM 호출 없음 — 사안에 이미 저장된 쉽게 보기 한 줄을 쓴다.
 */

export interface PersonStoryRow {
  slug: string;
  title: string;
  status: string;
  updated_at: string;
  people: { name: string }[] | null;
  one_line: string | null;
}

export interface PersonNow {
  slug: string;
  title: string;
  name: string;
  line: string | null;
  updated_at: string;
}

/** 지금 기사가 이만큼 지났을 때만 '지금은'을 단다 */
export const PERSON_NOW_MIN_DAYS = 30;

export function pickPersonStory(
  rows: PersonStoryRow[],
  issue: { title: string; actor_name: string | null; published_at: string },
  exclude?: string | null,
): PersonNow | null {
  const t0 = Date.parse(issue.published_at);
  let best: { row: PersonStoryRow; name: string; rank: number } | null = null;
  for (const row of rows) {
    if (row.status !== "ongoing" || row.slug === exclude) continue;
    // 기사보다 2주 넘게 뒤에 움직인 사안만 — '그 뒤'라고 부를 수 있어야 한다
    if (!(Date.parse(row.updated_at) > t0 + 14 * 86_400_000)) continue;
    const lead = (row.people ?? []).slice(0, 2).map((p) => (p?.name ?? "").trim()).filter((n) => n.length >= 2);
    for (const name of lead) {
      if (!issue.title.includes(name) && name !== (issue.actor_name ?? "").trim()) continue;
      // 사안 제목에 이름이 나오면 그 사람 이야기 — 앞에 둔다. 같으면 최근에 움직인 사안
      const rank = (row.title.includes(name) ? 0 : 1) * 1e13 - Date.parse(row.updated_at);
      if (!best || rank < best.rank) best = { row, name, rank };
    }
  }
  if (!best) return null;
  return {
    slug: best.row.slug,
    title: best.row.title,
    name: best.name,
    line: best.row.one_line?.trim() || null,
    updated_at: best.row.updated_at,
  };
}
