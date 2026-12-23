import type { Stem, Element, Sipshin } from './constants';
import { SIPSHIN_GLOSS } from './writing-standard';

// ── 일간별 핵심 성격 ──
// 문체: docs/saju-style.md (해요체, 2026-12-23)
export const DAY_MASTER_PROFILE: Record<Stem, {
  keyword: string[];
  core: string;
  strength: string;
  weakness: string;
  vibe: string; // 술자리용 한 줄
}> = {
  갑: {
    keyword: ['리더십', '고집', '직진'],
    core: '큰 나무처럼 곧게 자라요. 한번 정하면 잘 꺾이지 않아요.',
    strength: '추진력과 정직함, 의리가 강해요. 목표가 생기면 곧장 달려가요.',
    weakness: '융통성이 부족한 편이에요. 타협이 어려워서 고집이 세다는 말을 듣기 쉬워요.',
    vibe: '리더를 안 맡으면 오히려 불안한 타입이에요. 막상 맡기면 잘해내요.',
  },
  을: {
    keyword: ['적응력', '눈치', '유연'],
    core: '덩굴처럼 감고 올라가요. 겉은 부드러워도 속은 단단해요.',
    strength: '사교성과 공감 능력, 상황 파악이 뛰어나요. 어디서든 금방 자리를 잡아요.',
    weakness: '우유부단해 보일 때가 있어요. 속마음을 잘 드러내지 않아요.',
    vibe: '다 맞춰 주는 듯하다가 결국 자기 뜻대로 해요.',
  },
  병: {
    keyword: ['에너지', '존재감', '낙관'],
    core: '태양처럼 환해요. 그 자리에 있는 것만으로 분위기가 살아나요.',
    strength: '활기가 넘치고 앞에 나서는 걸 잘해요. 주변 사람까지 밝게 만들어요.',
    weakness: '충동적이고 자기중심적일 때가 있어요. 관심을 못 받으면 힘들어해요.',
    vibe: '모임이 시작되는 순간부터 자연스럽게 주인공이 돼요.',
  },
  정: {
    keyword: ['집중력', '감성', '섬세'],
    core: '촛불처럼 작지만 강렬해요. 한 가지를 오래 파고들어요.',
    strength: '집중력이 좋고 꼼꼼하며 진심을 다해요. 한번 믿으면 끝까지 가요.',
    weakness: '걱정이 많은 편이에요. 상처를 잘 받고 오래 기억해요.',
    vibe: '겉으론 조용한데 속으로는 생각이 정말 많아요.',
  },
  무: {
    keyword: ['안정', '포용', '신뢰'],
    core: '큰 산처럼 든든해요. 잘 흔들리지 않고 다 받아 줘요.',
    strength: '믿음직하고 참을성과 포용력이 있어요. 오래가는 관계를 만들어요.',
    weakness: '변화를 꺼리는 편이에요. 느리다는 말을 듣기 쉬워요.',
    vibe: '갑자기 이직하거나 이사하는 타입은 아니에요. 그래서 곁에 있으면 안심돼요.',
  },
  기: {
    keyword: ['현실', '배려', '부지런'],
    core: '기름진 논밭처럼 넉넉해요. 무엇이든 잘 키워 내요.',
    strength: '실용적이고 배려심이 있으며 성실해요. 티 나지 않게 사람들을 챙겨요.',
    weakness: '걱정이 많은 편이에요. 걱정이 지나치면 소심해지기도 해요.',
    vibe: '말하지 않아도 필요한 걸 알고 미리 챙겨 둬요.',
  },
  경: {
    keyword: ['정의', '직설', '원칙'],
    core: '다듬기 전 원석처럼 강하고 거칠어요. 하고 싶은 말은 다 하는 편이에요.',
    strength: '결단력과 정의감, 추진력이 강해요. 옳다고 생각하면 밀고 나가요.',
    weakness: '정이 없어 보일 때가 있어요. 공감을 말로 표현하는 게 서툴러요.',
    vibe: '쓴소리를 할 때도 표정 하나 안 변해요.',
  },
  신: {
    keyword: ['완벽', '자존심', '심미'],
    core: '보석처럼 예민하고 아름다워요. 스스로 정한 기준이 높아요.',
    strength: '완성도와 미적 감각, 자기관리가 남달라요. 작은 부분까지 신경 써요.',
    weakness: '상처를 잘 받는 편이에요. 자존심 때문에 손해를 볼 때도 있어요.',
    vibe: '기분이 상해도 티는 안 내는데 절대 잊지 않아요.',
  },
  임: {
    keyword: ['자유', '기획', '다재다능'],
    core: '큰 강처럼 넓고 자유로워요. 생각하고 움직이는 폭이 넓어요.',
    strength: '창의성과 기획력, 적응력이 좋아요. 새로운 것을 빨리 익혀요.',
    weakness: '변덕이 있는 편이에요. 한 가지를 오래 하기보다 여러 가지를 건드려서 끈기가 약할 수 있어요.',
    vibe: '아이디어는 끝없이 나오는데 실행은 종종 흐지부지돼요.',
  },
  계: {
    keyword: ['직관', '감수성', '친화력'],
    core: '이슬비처럼 은은해요. 말하지 않아도 다 느껴요.',
    strength: '공감을 잘하고 직관과 섬세함이 뛰어나요. 사람 마음을 잘 읽어요.',
    weakness: '결정을 자꾸 미룰 때가 있어요. 자기 감정을 정리하기 어려워하기도 해요.',
    vibe: '겉은 조용한데 속에서는 드라마 50부작이 펼쳐져요.',
  },
};

// ── 오행 과다·부족 멘트 ──
type Balance = 'excess' | 'lack';

export const ELEMENT_COMMENT: Record<Element, Record<Balance, string>> = {
  // 2026-12-23 글 기준(writing-standard BAD_NEWS_RULE): 모자라거나 넘치는 쪽을 말하면 그때 해 볼 것 하나를 같이 쓴다
  목: {
    excess: '고집이 세고 가는 방향이 뚜렷해요. 한번 정한 건 잘 안 바꾸니, 큰 결정 전에 다른 사람 말을 하나 들어 보는 게 좋아요.',
    lack:   '밀고 나가는 힘이 약해 결정을 자꾸 미루기 쉬워요. 고를 게 생기면 마감 날짜부터 정해 두는 게 좋아요.',
  },
  화: {
    excess: '열정이 넘치고 표현을 잘해요. 즉흥적으로 정하기 쉬우니, 돈 드는 결정은 하루 묵혔다가 하는 게 좋아요.',
    lack:   '활력이 가라앉기 쉽고 의욕이 바깥 자극에 많이 좌우돼요. 해가 있을 때 몸을 움직이는 일정을 하나 넣어 두는 게 좋아요.',
  },
  토: {
    excess: '안정을 좋아해서 새로 시작하는 데 시간이 걸리기 쉬워요. 바꾸고 싶은 건 작게 한 가지부터 시작해 보세요.',
    lack:   '중심을 잡기 어려워 붕 뜬 느낌이 들 때가 많아요. 하루 일과에 같은 시간 같은 일 하나를 정해 두는 게 좋아요.',
  },
  금: {
    excess: '원칙이 뚜렷하고 완벽을 바라기 쉬워요. 남에게 기준을 말할 땐 한 가지만 골라 말하는 게 좋아요.',
    lack:   '시작한 일을 매듭짓기 어려울 때가 많아요. 일을 시작할 때 끝낼 날을 먼저 적어 두는 게 좋아요.',
  },
  수: {
    excess: '계획은 철저한데 실행보다 분석에서 막히기 쉬워요. 생각이 길어지면 작은 것 하나를 먼저 해 보세요.',
    lack:   '옳고 그름을 딱 잘라 나누기 쉬워요. 부딪힐 때는 상대 말을 한 번 그대로 다시 말해 보는 게 좋아요.',
  },
};

// ── 십신 설명 ──
// detail 첫 문장은 그 십신이 무슨 뜻인지 쉬운 말로 먼저 말한다 (docs/saju-style.md 2장).
export const SIPSHIN_DESC: Record<Sipshin, { short: string; detail: string }> = {
  비견: {
    short: SIPSHIN_GLOSS.비견,
    detail: '나와 같은 기운이라 동료처럼 곁을 지켜 줘요. 독립심과 자존심이 강하고, 경쟁심만큼 의리도 있어요.',
  },
  겁재: {
    short: SIPSHIN_GLOSS.겁재,
    detail: '나와 닮았지만 더 세게 맞서는 기운이에요. 추진력과 승부욕이 강해서 돈이 크게 들어오기도, 크게 나가기도 해요.',
  },
  식신: {
    short: SIPSHIN_GLOSS.식신,
    detail: '내 안의 것을 자연스럽게 꺼내는 기운이에요. 표현력이 풍부하고 낙천적이며, 예술이나 요리, 말재주에서 재능이 드러나요.',
  },
  상관: {
    short: SIPSHIN_GLOSS.상관,
    detail: '틀을 깨고 내 식대로 드러내는 기운이에요. 위아래를 크게 따지지 않아서, 재능은 남다르지만 규칙과 부딪히기 쉬워요.',
  },
  편재: {
    short: SIPSHIN_GLOSS.편재,
    detail: '크게 움직이는 돈과 사람을 뜻하는 기운이에요. 인맥이 넓고 사업 감각이 있어 큰 걸 노리지만, 그만큼 위험도 커요.',
  },
  정재: {
    short: SIPSHIN_GLOSS.정재,
    detail: '꾸준히 모으는 돈을 뜻하는 기운이에요. 현실적이고 절약을 잘해서 착실히 쌓아 가요.',
  },
  편관: {
    short: SIPSHIN_GLOSS.편관,
    detail: '나를 세게 다그치는 압박의 기운이에요. 카리스마가 있고 도전을 즐기지만, 그게 스트레스가 되기도 해요.',
  },
  정관: {
    short: SIPSHIN_GLOSS.정관,
    detail: '나를 바르게 다잡는 규칙의 기운이에요. 원칙을 지키고 체면을 챙기며, 사회에서 인정받는 걸 중요하게 여겨요.',
  },
  편인: {
    short: SIPSHIN_GLOSS.편인,
    detail: '남다른 방식으로 배우는 기운이에요. 영감과 직관이 강하지만, 생각이 한쪽으로 치우칠 때도 있어요.',
  },
  정인: {
    short: SIPSHIN_GLOSS.정인,
    detail: '나를 돌보고 가르쳐 주는 기운이에요. 배움에 공을 들이고, 보호받는 관계 속에서 바르게 커 가요.',
  },
};

// ── 궁합 키워드 (일간 × 일간) ──
// 일단 오행 조합 기준 간단 버전
type CompatLevel = '최상' | '상' | '중' | '하';

export interface CompatResult {
  level: CompatLevel;
  emoji: string;
  comment: string;
}

const C_WOOD_FIRE = '나무가 불을 살리듯 서로 힘이 나요. 불꽃이 튀는 사이예요.';
const C_WOOD_EARTH = '나무가 흙을 파고드는 관계라 부딪히기 쉬워요. 누가 앞장설지 다툼이 잦아요.';
const C_METAL_WOOD = '쇠가 나무를 베는 관계라 한쪽이 상처받기 쉬워요.';
const C_WATER_WOOD = '물이 나무를 키우듯 한쪽이 다른 쪽을 길러 주는 사이예요.';
const C_FIRE_EARTH = '불이 흙을 데우듯 불 쪽이 이끌고 흙 쪽이 따라가요.';
const C_FIRE_METAL = '불이 쇠를 녹이는 관계라 차분한 쪽과 뜨거운 쪽이 자주 부딪혀요.';
const C_WATER_FIRE = '물이 불을 끄는 관계라 감정을 누르게 되고 다툼이 잦아요.';
const C_EARTH_METAL = '흙이 쇠를 품어 키우듯 서로 채워 주는 안정적인 사이예요.';
const C_EARTH_WATER = '흙이 물을 막는 관계지만, 서로 균형을 맞춰 가는 경우가 많아요.';
const C_METAL_WATER = '쇠에 물이 맺히듯 한쪽이 다른 쪽을 이끌어 주는 선후배 같은 사이예요.';

const COMPAT_TABLE: Partial<Record<Element, Partial<Record<Element, CompatResult>>>> = {
  목: {
    목: { level: '중', emoji: '🌲', comment: '둘 다 고집이 세서 크게 다투거나 단단히 뭉치거나, 중간이 잘 없어요.' },
    화: { level: '최상', emoji: '🔥', comment: C_WOOD_FIRE },
    토: { level: '하', emoji: '⚡', comment: C_WOOD_EARTH },
    금: { level: '하', emoji: '⚔️', comment: C_METAL_WOOD },
    수: { level: '상', emoji: '💧', comment: C_WATER_WOOD },
  },
  화: {
    목: { level: '최상', emoji: '🔥', comment: C_WOOD_FIRE },
    화: { level: '중', emoji: '☀️', comment: '둘 다 뜨거워서 크게 터지기도 하고, 너무 뜨거워 지치기도 해요.' },
    토: { level: '상', emoji: '🌋', comment: C_FIRE_EARTH },
    금: { level: '하', emoji: '⚡', comment: C_FIRE_METAL },
    수: { level: '하', emoji: '🌊', comment: C_WATER_FIRE },
  },
  토: {
    목: { level: '하', emoji: '⚡', comment: C_WOOD_EARTH },
    화: { level: '상', emoji: '🌋', comment: C_FIRE_EARTH },
    토: { level: '중', emoji: '🪨', comment: '안정적이지만 변화가 적어요. 지루할 수는 있어도 편안해요.' },
    금: { level: '최상', emoji: '💎', comment: C_EARTH_METAL },
    수: { level: '상', emoji: '🌿', comment: C_EARTH_WATER },
  },
  금: {
    목: { level: '하', emoji: '⚔️', comment: C_METAL_WOOD },
    화: { level: '하', emoji: '⚡', comment: C_FIRE_METAL },
    토: { level: '최상', emoji: '💎', comment: C_EARTH_METAL },
    금: { level: '중', emoji: '⚙️', comment: '원칙이 맞으면 강한 팀이 돼요. 안 맞으면 서로 날카로워져요.' },
    수: { level: '상', emoji: '✨', comment: C_METAL_WATER },
  },
  수: {
    목: { level: '상', emoji: '💧', comment: C_WATER_WOOD },
    화: { level: '하', emoji: '🌊', comment: C_WATER_FIRE },
    토: { level: '상', emoji: '🌿', comment: C_EARTH_WATER },
    금: { level: '상', emoji: '✨', comment: C_METAL_WATER },
    수: { level: '최상', emoji: '🌊', comment: '생각이 잘 통하고 서로 마음을 잘 알아줘요. 다만 너무 닮아서 결정을 못 내릴 때가 있어요.' },
  },
};

export function getCompat(el1: Element, el2: Element): CompatResult {
  return COMPAT_TABLE[el1]?.[el2] ?? { level: '중', emoji: '🤝', comment: '무난한 사이예요. 서로 노력하면 잘 맞아요.' };
}
