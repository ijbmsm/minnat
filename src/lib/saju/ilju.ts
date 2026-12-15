/**
 * 일주(日柱) 카드 — 60갑자 공개 페이지(/saju/ilju/[pillar])와 공유 이미지(variant=me)가 같은 글을 쓴다.
 * 출생정보 없이 일주 두 글자만으로 만든다. 그래서 로그인 없이, 생년월일을 남기지 않고 공유할 수 있다.
 */
import { BRANCHES, BRANCH_DATA, STEMS, STEM_DATA, type Branch, type Element, type Stem } from './constants';
import { DAY_MASTER_PROFILE, SIPSHIN_DESC } from './interpret';
import { getBranchSipshin } from './sipshin';
import type { Sipshin } from './constants';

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
  };
}

/** 공유 미리보기 이미지 주소 (1200×630) — 일주 두 글자만 넘긴다. 문구는 서버가 만든다. */
export function iljuOgPath(stem: Stem, branch: Branch): string {
  return `/api/saju/og?${new URLSearchParams({ variant: 'me', stem, branch, v: '2' }).toString()}`;
}
