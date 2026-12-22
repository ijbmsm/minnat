/**
 * 일주(日柱) 카드 — 60갑자 공개 페이지(/saju/ilju/[pillar])와 공유 이미지(variant=me)가 같은 글을 쓴다.
 * 출생정보 없이 일주 두 글자만으로 만든다. 그래서 로그인 없이, 생년월일을 남기지 않고 공유할 수 있다.
 */
import { BRANCHES, BRANCH_DATA, STEMS, STEM_DATA, type Branch, type Element, type Stem } from './constants';
import { DAY_MASTER_PROFILE, SIPSHIN_DESC } from './interpret';
import { getBranchSipshin } from './sipshin';
import type { Sipshin } from './constants';
import { groupTraits } from './chart-traits';
import type { RoastGroup } from './roast';

/** 60갑자 — 일간·일지 음양이 같은 조합만 존재한다 */
export const ALL_ILJU: string[] = STEMS.flatMap((s) =>
  BRANCHES.filter((b) => STEM_DATA[s].yang === BRANCH_DATA[b].yang).map((b) => `${s}${b}`),
);

export function parseIlju(raw: string): { stem: Stem; branch: Branch } | null {
  let v = raw;
  try { v = decodeURIComponent(raw); } catch { /* 이미 디코드됨 */ }
  v = v.replace(/일주$/, '').trim();
  if (!ALL_ILJU.includes(v)) return null;
  return { stem: v[0] as Stem, branch: v[1] as Branch };
}

/** 일지 십신 → 일주 성향 한 구절 (일지 = 내가 깔고 앉은 자리) */
const SEAT_LINE: Record<Sipshin, string> = {
  비견: '내 편을 깔고 앉아 누구에게도 기대지 않는다',
  겁재: '승부욕을 깔고 앉아 지는 걸 못 참는다',
  식신: '재능을 깔고 앉아 하고 싶은 걸 해야 빛난다',
  상관: '자유를 깔고 앉아 틀에 갇히면 숨이 막힌다',
  편재: '큰돈 감각을 깔고 앉아 판을 크게 벌린다',
  정재: '성실함을 깔고 앉아 차곡차곡 쌓아 올린다',
  편관: '긴장을 깔고 앉아 위기에서 오히려 강해진다',
  정관: '원칙을 깔고 앉아 선을 넘지 않는다',
  편인: '직관을 깔고 앉아 남들이 못 보는 걸 본다',
  정인: '배움을 깔고 앉아 알아야 움직인다',
};

export interface IljuCard {
  pillar: string;          // 갑자
  hanja: string;           // 甲子
  stem: Stem;
  branch: Branch;
  element: Element;
  image: string;           // 큰 나무
  animal: string;          // 쥐
  keywords: string[];
  sipshin: Sipshin;
  /** 공유 카드 큰 글씨 — 술자리용 한 줄 */
  vibe: string;
  /** 일주 한 구절 */
  seat: string;
  core: string;
  strength: string;
  weakness: string;
  seatDetail: string;
  /** 60갑자 색 동물 이름 — 병술 → 붉은 개 (띠 해를 부르는 그 이름) */
  nickname: string;
  /** 60갑자 순서 (갑자=1 … 계해=60) */
  cycleNo: number;
  /** 천간합 + 지지 육합이 함께 맞는 일주 (천합지합) — 일주마다 정확히 하나 */
  match: string;
  /** 강점·약점 첫 구절 (카드용 짧은 말) */
  strengthShort: string;
  weaknessShort: string;
}

/** 오행별 띠 색 — 갑진 푸른 용, 병오 붉은 말, 기해 황금 돼지, 경자 흰 쥐, 임인 검은 호랑이 */
const ELEMENT_COLOR_WORD: Record<Element, string> = { 목: '푸른', 화: '붉은', 토: '황금', 금: '흰', 수: '검은' };
/** 천간합 짝 */
const STEM_HAP: Record<Stem, Stem> = { 갑: '기', 기: '갑', 을: '경', 경: '을', 병: '신', 신: '병', 정: '임', 임: '정', 무: '계', 계: '무' };
/** 지지 육합 짝 */
const BRANCH_HAP: Record<Branch, Branch> = { 자: '축', 축: '자', 인: '해', 해: '인', 묘: '술', 술: '묘', 진: '유', 유: '진', 사: '신', 신: '사', 오: '미', 미: '오' };

/** 60갑자 순번 (1~60) */
export function cycleNo(stem: Stem, branch: Branch): number {
  const s = STEMS.indexOf(stem), b = BRANCHES.indexOf(branch);
  for (let n = 0; n < 60; n++) if (n % 10 === s && n % 12 === b) return n + 1;
  return 0;
}

/** 첫 문장(마침표 앞)만 — "활기, 리더십, 긍정 에너지. 주변을…" → "활기, 리더십, 긍정 에너지" */
function firstClause(t: string): string {
  return t.split('.')[0].trim();
}

export function iljuCard(stem: Stem, branch: Branch): IljuCard {
  const p = DAY_MASTER_PROFILE[stem];
  const sd = STEM_DATA[stem];
  const bd = BRANCH_DATA[branch];
  const sip = getBranchSipshin(stem, branch);
  return {
    pillar: `${stem}${branch}`,
    hanja: `${sd.hanja}${bd.hanja}`,
    stem, branch,
    element: sd.element,
    image: sd.image,
    animal: bd.animal,
    keywords: p.keyword.slice(0, 3),
    sipshin: sip,
    vibe: p.vibe,
    seat: `${SEAT_LINE[sip]}.`,
    core: p.core,
    strength: p.strength,
    weakness: p.weakness,
    seatDetail: SIPSHIN_DESC[sip].detail,
    nickname: `${ELEMENT_COLOR_WORD[sd.element]} ${bd.animal}`,
    cycleNo: cycleNo(stem, branch),
    match: `${STEM_HAP[stem]}${BRANCH_HAP[branch]}`,
    strengthShort: firstClause(p.strength),
    weaknessShort: firstClause(p.weakness),
  };
}

/**
 * 공유 카드 디자인 — ink 먹물 카드 (api/saju/og/art-card.tsx, 배경은 scripts/ilju-art/dark.py 로 미리 그림).
 * 예전 시안: a 동물 · b 도장 · c 신분증 (me-card.tsx), hanji 한지 (art-card.tsx).
 * 바꾸려면 이 한 글자만 고치면 미리보기·저장·카톡 미리보기가 같이 바뀐다.
 */
export const ME_DEFAULT_STYLE = 'ink';
/** 디자인·문구가 바뀌면 올린다 — 카톡·CDN 이 옛 이미지를 계속 쓰지 않게 */
const ME_CARD_VERSION = '4';

/** 공유 미리보기 이미지 주소 (1200×630) — 일주 두 글자만 넘긴다. 문구는 서버가 만든다. */
export function iljuOgPath(stem: Stem, branch: Branch, group?: RoastGroup | null): string {
  return `/api/saju/og?${new URLSearchParams({ variant: 'me', stem, branch, style: ME_DEFAULT_STYLE, v: ME_CARD_VERSION, ...(group ? { g: group } : {}) }).toString()}`;
}

/** 스토리용 9:16 카드 (1080×1920) — 인스타·카톡 스토리에 꽉 차는 크기. 위아래 250px 은 앱이 덮어서 비워 둔다 */
export function iljuStoryPath(stem: Stem, branch: Branch, group?: RoastGroup | null): string {
  return `/api/saju/og?${new URLSearchParams({ variant: 'me', stem, branch, style: ME_DEFAULT_STYLE, fmt: 'tall', v: ME_CARD_VERSION, ...(group ? { g: group } : {}) }).toString()}`;
}

/** 저장용 세로 카드 (1080×1350) — 인스타·프로필에 올리기 좋은 크기 */
export function iljuCardPath(stem: Stem, branch: Branch, group?: RoastGroup | null): string {
  return `/api/saju/og?${new URLSearchParams({ variant: 'me', stem, branch, style: ME_DEFAULT_STYLE, fmt: 'story', v: ME_CARD_VERSION, ...(group ? { g: group } : {}) }).toString()}`;
}

/**
 * 한 사람의 일주 카드 — 그림·별명은 일주로, 한 줄·키워드는 그 사람 여덟 글자 전체(가장 센 묶음)로.
 * group 이 없으면(공개 일주 소개 페이지처럼 사람이 없을 때) 일주 기본 문구 그대로. (2026-12-22)
 */
export function iljuCardFor(stem: Stem, branch: Branch, group?: RoastGroup | null): IljuCard {
  const c = iljuCard(stem, branch);
  if (!group) return c;
  const t = groupTraits(group);
  return { ...c, vibe: t.line, keywords: [t.keywords[0], t.keywords[1], c.keywords[2] ?? c.keywords[0]] };
}
