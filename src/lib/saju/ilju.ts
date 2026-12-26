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

/**
 * 일지 십신 → 일주 성향 한 구절. 해요체 (docs/saju-style.md).
 * 일간 성격 한 줄(vibe) 바로 뒤에 붙어 나온다 — 성격 전체를 단정하지 않고("성실해서") 한쪽 면으로 좁혀 쓴다("~만큼은", "~는 편이에요").
 * 2026-12-27 까지는 전부 "~을 깔고 앉아" 였다 (명리 말 "깔고 앉은 자리" 에서 왔는데, 일상어로는 쓰지 않고 뭉갠다는 뜻으로 읽혔다).
 */
const SEAT_LINE: Record<Sipshin, string> = {
  비견: '남에게 기대기보다 혼자 해내는 쪽이 편해요',
  겁재: '지는 걸 싫어해서 경쟁이 붙으면 쉽게 물러서지 않아요',
  식신: '좋아하는 일을 만나면 시간 가는 줄 모르고 빠져들어요',
  상관: '자유로운 걸 좋아해서 틀에 갇히면 금방 답답해져요',
  편재: '한곳에 묶이기보다 판을 넓게 보고 기회를 찾아 움직여요',
  정재: '돈과 시간은 허투루 쓰지 않고 꼼꼼하게 따져 봐요',
  편관: '긴장 속에서 버티는 힘이 있어서 위기에 오히려 강해져요',
  정관: '원칙을 중요하게 여겨서 선을 잘 넘지 않아요',
  편인: '눈치가 빨라서 분위기가 달라지면 먼저 알아채요',
  정인: '충분히 이해해야 마음이 놓여서 먼저 알아본 다음에 움직여요',
};

/**
 * 공유 카드 "잘하는 것 / 조심할 것" 줄에 쓰는 짧은 말 (명사 묶음 라벨).
 * 예전엔 strength·weakness 첫 구절을 잘라 썼는데, 그 글이 해요체 문장이 되면서 따로 둔다. (2026-12-23)
 */
const STRENGTH_SHORT: Record<Stem, string> = {
  갑: '추진력, 정직함, 의리', 을: '사교성, 공감 능력, 눈치', 병: '활기, 리더십, 밝은 기운',
  정: '집중력, 꼼꼼함, 진심', 무: '믿음직함, 인내, 포용력', 기: '실용성, 배려심, 성실함',
  경: '결단력, 정의감, 추진력', 신: '완성도, 미적 감각, 자기관리', 임: '창의성, 기획력, 적응력',
  계: '공감, 직관력, 섬세함',
};
const WEAKNESS_SHORT: Record<Stem, string> = {
  갑: '굽히지 않는 고집', 을: '드러내지 않는 속마음', 병: '앞서가는 충동',
  정: '많은 걱정, 오래가는 상처', 무: '변화를 꺼리는 마음', 기: '지나친 걱정',
  경: '서툰 공감 표현', 신: '쉽게 다치는 자존심', 임: '변덕, 약한 끈기',
  계: '자꾸 미루는 결정',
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
  /** 강점·약점 짧은 말 (카드용 라벨) */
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
    strengthShort: STRENGTH_SHORT[stem],
    weaknessShort: WEAKNESS_SHORT[stem],
  };
}

/**
 * 공유 카드 디자인 — sumuk 한지 카드 (api/saju/og/sumuk-card.tsx, 2026-12-23: 한지 바탕에 일간 오행 색 띠 동물).
 * 예전 시안: ink 먹물 · hanji 한지 (art-card.tsx), a 동물 · b 도장 · c 신분증 (me-card.tsx).
 * 바꾸려면 이 한 글자만 고치면 미리보기·저장·카톡 미리보기가 같이 바뀐다.
 */
export const ME_DEFAULT_STYLE = 'sumuk';
/** 디자인·문구가 바뀌면 올린다 — 카톡·CDN 이 옛 이미지를 계속 쓰지 않게 */
const ME_CARD_VERSION = '6';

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
