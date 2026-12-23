/**
 * 정치인 이름 옆에 붙일 정당 이름.
 *
 * parties 는 진영마다 한 줄뿐이라(blue=더불어민주당, red=국민의힘) 조국혁신당·개혁신당
 * 의원도 그 이름으로 나왔다. 실제 정당은 politicians.party_name(057, 국회 API)에 있다.
 * 그게 비어 있으면 예전처럼 진영 쪽 정당 이름을 쓴다 — 표기만 바꾸고 진영 판정은 건드리지 않는다.
 */
export function partyLabel(
  p: { party_name?: string | null; party?: { name?: string | null } | { name?: string | null }[] | null } | null | undefined,
): string | null {
  if (!p) return null;
  const real = p.party_name?.trim();
  if (real) return real;
  const party = Array.isArray(p.party) ? p.party[0] : p.party;
  return party?.name?.trim() || null;
}

/**
 * 지금 정당 이름은 최근 기사에만 붙인다. politicians.party_name 은 '지금' 소속이라
 * 2019년 조국 기사에 '조국혁신당'(2024년 창당)을 붙이면 틀린 말이 된다. 그보다 오래된 기록은 진영 이름 그대로.
 */
export function recentPartyLabel(publishedAt: string | null | undefined, partyName: string | null, now: Date = new Date()): string | null {
  if (!partyName || !publishedAt) return null;
  const t = new Date(publishedAt).getTime();
  if (!Number.isFinite(t)) return null;
  return now.getTime() - t <= 180 * 86_400_000 ? partyName : null;
}
