/**
 * 로그인 없이 "이어 보던 사안" 기억하기 (2026-12-20, 기획).
 *
 * 왜: 진짜 방문자는 휴대폰으로 네이버 검색 → 기사 한 장 → 나간다. 다시 올 이유가 없었다.
 * 팔로우는 있었지만 카카오 로그인 뒤에만 됐고 실제 가입은 0명이다. 그래서 이 브라우저에
 * 본 사안과 그때의 기사 수를 적어 두고, 다음에 왔을 때 "지난번 본 뒤 새 기사 N건"을 보여 준다.
 *
 * - 저장은 이 브라우저 localStorage 한 곳(키 STORY_MEMORY_KEY). 서버로 보내지 않는다.
 * - 본 사안은 자동으로 적고(최근 RECENT_MAX 개), 이어 보기를 누른 사안은 고정한다(FOLLOW_MAX 개).
 * - 숫자 기준은 /api/stories/updates 의 article_count 하나다. 화면마다 세는 법이 달라
 *   "새 기사"가 거짓으로 뜨지 않게, 적을 때도 비교할 때도 같은 API 값을 쓴다.
 *
 * 이 파일의 함수는 전부 순수 함수다(저장소 읽기·쓰기만 따로). 테스트: __tests__/story-memory.test.ts
 */

export const STORY_MEMORY_KEY = "drinkplace:story-memory:v1";
export const RECENT_MAX = 8;
export const FOLLOW_MAX = 20;

export interface StoryMemo {
  slug: string;
  title: string;
  /** 마지막으로 본 때의 기사 수 (API 기준). 아직 모르면 null */
  seenCount: number | null;
  /** 마지막으로 본 시각 (ms) */
  seenAt: number;
  /** 이어 보기를 눌렀으면 그 시각 (ms). 안 눌렀으면 없음 */
  followedAt?: number;
}

export interface StoryMemory {
  v: 1;
  stories: StoryMemo[];
}

export const EMPTY_MEMORY: StoryMemory = { v: 1, stories: [] };

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,120}$/i;

export function parseMemory(raw: string | null | undefined): StoryMemory {
  if (!raw) return EMPTY_MEMORY;
  try {
    const o = JSON.parse(raw) as Partial<StoryMemory>;
    if (!o || !Array.isArray(o.stories)) return EMPTY_MEMORY;
    const stories: StoryMemo[] = [];
    const seen = new Set<string>();
    for (const s of o.stories) {
      if (!s || typeof s.slug !== "string" || !SLUG_RE.test(s.slug) || seen.has(s.slug)) continue;
      seen.add(s.slug);
      stories.push({
        slug: s.slug,
        title: typeof s.title === "string" ? s.title.slice(0, 200) : "",
        seenCount: typeof s.seenCount === "number" && Number.isFinite(s.seenCount) && s.seenCount >= 0 ? s.seenCount : null,
        seenAt: typeof s.seenAt === "number" && Number.isFinite(s.seenAt) ? s.seenAt : 0,
        ...(typeof s.followedAt === "number" && Number.isFinite(s.followedAt) ? { followedAt: s.followedAt } : {}),
      });
    }
    return prune({ v: 1, stories });
  } catch {
    return EMPTY_MEMORY;
  }
}

/** 고정한 건 FOLLOW_MAX 개, 고정 안 한 건 최근 RECENT_MAX 개만 남긴다 */
export function prune(m: StoryMemory): StoryMemory {
  const followed = m.stories.filter((s) => s.followedAt != null)
    .sort((a, b) => (b.followedAt ?? 0) - (a.followedAt ?? 0)).slice(0, FOLLOW_MAX);
  const recent = m.stories.filter((s) => s.followedAt == null)
    .sort((a, b) => b.seenAt - a.seenAt).slice(0, RECENT_MAX);
  return { v: 1, stories: [...followed, ...recent] };
}

export function isValidSlug(slug: string): boolean {
  return SLUG_RE.test(slug);
}

/**
 * 사안을 봤다고 적는다. count 를 모르면(null) 예전에 적은 숫자를 지우지 않는다 —
 * API 가 잠깐 실패했다고 "새 기사"가 사라지면 안 된다.
 */
export function markSeen(m: StoryMemory, slug: string, title: string, count: number | null, now: number): StoryMemory {
  if (!isValidSlug(slug)) return m;
  const prev = m.stories.find((s) => s.slug === slug);
  const next: StoryMemo = {
    slug,
    title: title || prev?.title || "",
    seenCount: count ?? prev?.seenCount ?? null,
    seenAt: now,
    ...(prev?.followedAt != null ? { followedAt: prev.followedAt } : {}),
  };
  return prune({ v: 1, stories: [next, ...m.stories.filter((s) => s.slug !== slug)] });
}

export function setFollow(m: StoryMemory, slug: string, title: string, on: boolean, now: number): StoryMemory {
  if (!isValidSlug(slug)) return m;
  const prev = m.stories.find((s) => s.slug === slug);
  const base: StoryMemo = prev ?? { slug, title, seenCount: null, seenAt: now };
  const next: StoryMemo = { ...base, title: title || base.title };
  if (on) next.followedAt = now; else delete next.followedAt;
  return prune({ v: 1, stories: [next, ...m.stories.filter((s) => s.slug !== slug)] });
}

export function isFollowing(m: StoryMemory, slug: string): boolean {
  return m.stories.some((s) => s.slug === slug && s.followedAt != null);
}

export function memoOf(m: StoryMemory, slug: string): StoryMemo | null {
  return m.stories.find((s) => s.slug === slug) ?? null;
}

/** 지난번 본 뒤 늘어난 기사 수. 처음 보거나 기준이 없으면 0 */
export function newSince(memo: StoryMemo | null, currentCount: number | null | undefined): number {
  if (!memo || memo.seenCount == null || currentCount == null) return 0;
  return Math.max(0, currentCount - memo.seenCount);
}

/** 첫 화면 "이어 보던 사안"에 올릴 순서: 새 기사 있는 것 → 고정한 것 → 최근 본 것 */
export interface ContinueRow {
  memo: StoryMemo;
  fresh: number;
}

export function continueOrder(m: StoryMemory, counts: Map<string, number>, limit = 3): ContinueRow[] {
  const rows = m.stories
    .filter((s) => counts.has(s.slug))     // 내려간 사안은 빼고
    .map((memo) => ({ memo, fresh: newSince(memo, counts.get(memo.slug)) }));
  rows.sort((a, b) => {
    if ((b.fresh > 0 ? 1 : 0) !== (a.fresh > 0 ? 1 : 0)) return (b.fresh > 0 ? 1 : 0) - (a.fresh > 0 ? 1 : 0);
    const af = a.memo.followedAt != null ? 1 : 0, bf = b.memo.followedAt != null ? 1 : 0;
    if (bf !== af) return bf - af;
    if (b.fresh !== a.fresh) return b.fresh - a.fresh;
    return b.memo.seenAt - a.memo.seenAt;
  });
  return rows.slice(0, limit);
}

// ── 브라우저 저장소 (테스트 밖) ──

export function loadMemory(): StoryMemory {
  try { return parseMemory(localStorage.getItem(STORY_MEMORY_KEY)); } catch { return EMPTY_MEMORY; }
}

export function saveMemory(m: StoryMemory): void {
  try { localStorage.setItem(STORY_MEMORY_KEY, JSON.stringify(m)); } catch { /* 저장 못 해도 화면은 그대로 */ }
}

export interface StoryUpdateDto {
  slug: string;
  title: string;
  status: "ongoing" | "closed";
  status_label: string;
  article_count: number;
  /** 가장 최근 기사 (KST 날짜 'YYYY-MM-DD') */
  latest: { title: string; date: string } | null;
}

export async function fetchUpdates(slugs: string[]): Promise<StoryUpdateDto[] | null> {
  const list = [...new Set(slugs.filter(isValidSlug))].slice(0, 12);
  if (list.length === 0) return [];
  try {
    const r = await fetch(`/api/stories/updates?slugs=${encodeURIComponent(list.join(","))}`);
    if (!r.ok) return null;
    return (await r.json()) as StoryUpdateDto[];
  } catch {
    return null;
  }
}
