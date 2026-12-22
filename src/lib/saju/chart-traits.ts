/**
 * 결과 대표 카드의 한 줄 · 키워드 — 여덟 글자 전체에서 (규칙 계산, LLM 없음).
 *
 * 2026-12-22: 예전엔 일간 열 글자마다 정해 둔 문구(DAY_MASTER_PROFILE.vibe·keyword·strength)를
 * 그대로 썼다. 병(丙)이면 누구든 "파티장 주인공 · #에너지 #존재감" 이 나와서, 같은 병화라도
 * 나머지 일곱 글자가 전혀 다른 사람에게 엉뚱하게 읽혔다 (사용자 의견).
 * 이제는 원국 전체의 오행 비율을 십신 다섯 묶음으로 나눈 가장 센 묶음(팩폭 3줄과 같은 기준),
 * 신강·신약, 비어 있는 오행으로 고른다. 일간 이미지는 "타고난 글자" 로 한 번만 언급한다.
 *
 * 묶음별 문구는 명리의 통설(인성=받아들이고 생각함, 식상=표현, 비겁=주관, 재성=실속, 관성=책임)을
 * 쉬운 말로 옮긴 것이다. 특정 사람에게 맞춘 값이 아니다.
 */
import { ELEMENTS, STEM_DATA, type Element, type Stem } from './constants';
import { roastGroupOf, type BodyStrength, type RoastGroup } from './roast';
import { analyzeChart } from './chart';
import type { FourPillars } from './engine';

export interface ChartTraits {
  /** 가장 센 십신 묶음 */
  group: RoastGroup;
  /** 대표 카드 굵은 한 줄 */
  line: string;
  /** 키워드 3개 */
  keywords: [string, string, string];
  /** 한 문단 설명 — 타고난 글자(일간)와 실제 여덟 글자가 어떻게 다른지 */
  detail: string;
  /** 묶음의 쉬운 이름 — "생각하고 받아들이는 힘(인성)". 괄호는 AI 프롬프트용, 화면 문장(detail)엔 괄호 없이 쓴다 */
  plain: string;
  /** 같은 묶음에서 나오는 조심할 점 한 줄 — 만세력 탭 '주의' (강점 줄과 같은 근거) */
  caution: string;
}

const GROUP: Record<RoastGroup, { line: string; keywords: [string, string]; plain: string; caution: string }> = {
  비겁: {
    line: '남한테 기대기보다 내 방식대로 끝까지 가는 사람이에요.',
    keywords: ['주관', '자기 페이스'],
    plain: '내 뜻대로 밀고 가는 힘(비겁)',
    caution: '남의 말을 듣기 전에 내 방식부터 밀고 나가기 쉬워요.',
  },
  식상: {
    line: '머릿속에 있는 걸 말이나 결과물로 꺼낼 때 살아나는 사람이에요.',
    keywords: ['표현력', '호기심'],
    plain: '밖으로 풀어내는 힘(식상)',
    caution: '말이 먼저 나가서 나중에 수습할 일이 생기기 쉬워요.',
  },
  재성: {
    line: '눈앞의 일을 현실적으로 따져서 실속을 챙기는 사람이에요.',
    keywords: ['현실감', '실속'],
    plain: '현실을 챙기는 힘(재성)',
    caution: '손익을 따지다가 사람 마음을 놓치기 쉬워요.',
  },
  관성: {
    line: '맡은 일은 끝까지 책임지고 선을 잘 지키는 사람이에요.',
    keywords: ['책임감', '원칙'],
    plain: '나를 다잡는 힘(관성)',
    caution: '스스로를 너무 다그쳐서 쉬는 걸 자꾸 미루기 쉬워요.',
  },
  인성: {
    line: '먼저 듣고 오래 생각한 다음에 움직이는 사람이에요.',
    keywords: ['생각이 깊음', '배려'],
    plain: '생각하고 받아들이는 힘(인성)',
    caution: '생각이 길어져서 시작이 늦어지기 쉬워요.',
  },
};

const GROUPS = Object.keys(GROUP) as RoastGroup[];

/** 공유 카드 주소의 g= 값 검사 */
export function parseTraitGroup(v: string | null | undefined): RoastGroup | null {
  return v && (GROUPS as string[]).includes(v) ? (v as RoastGroup) : null;
}

/** 묶음만 알 때 (일주 카드 그림) — 한 줄과 키워드 둘 */
export function groupTraits(group: RoastGroup): { line: string; keywords: [string, string] } {
  return { line: GROUP[group].line, keywords: GROUP[group].keywords };
}

const BODY_KEYWORD: Record<BodyStrength, string> = {
  strong: '뚝심',
  weak: '유연함',
  neutral: '균형감',
};

const OH_WORD: Record<Element, string> = { 목: '나무', 화: '불', 토: '흙', 금: '쇠', 수: '물' };

/** 같은 사주면 늘 같은 결과 */
export function chartTraits(
  stem: Stem,
  ratios: Record<Element, number>,
  body: BodyStrength,
  /** 일간 이미지 (예: 태양). 없으면 일간 글자만 */
  image?: string | null,
): ChartTraits {
  const group = roastGroupOf(stem, ratios);
  const g = GROUP[group];
  const dmEl = STEM_DATA[stem].element;
  const empty = ELEMENTS.filter(e => (ratios[e] ?? 0) <= 0);
  // 2026-12-22 외부 검토: "태양(병화) 글자를 타고났지만" 은 한국 사람이 안 쓰는 말이고,
  // "받아들이고 생각하는 기운(인성)이 가장 커요" 는 "기운이 크다" 반복 + 괄호 용어라 해설서처럼 읽힌다.
  const born = image ? `${image}에 비유하는 ${stem}${dmEl}` : `${stem}${dmEl}`;
  const plainNoTerm = g.plain.replace(/\s*\([^)]*\)/g, '');
  const detail = group === '비겁'
    ? `${born}의 성향을 타고났고, 여덟 글자 전체로 봐도 ${plainNoTerm}이 강한 편이에요.`
    : `${born}의 성향이 있지만, 여덟 글자 전체로 보면 ${plainNoTerm}이 더 강한 편이에요.`;
  const emptyLine = empty.length
    ? ` ${empty.map(e => `${OH_WORD[e]}(${e})`).join('·')} 기운은 비어 있어요.`
    : '';
  return {
    group,
    line: g.line,
    keywords: [g.keywords[0], g.keywords[1], BODY_KEYWORD[body]],
    detail: detail + emptyLine,
    plain: g.plain,
    caution: g.caution,
  };
}

/** 원국(FourPillars)에서 바로 — 서버 요약·공유 페이지용 */
export function chartTraitsOf(fp: FourPillars, opts: { applyHapHwa?: boolean } = {}): ChartTraits {
  const c = analyzeChart(fp, opts);
  const stem = fp.day.stem;
  return chartTraits(stem, c.advanced.strengths.ratios, c.advanced.bodyStrength, STEM_DATA[stem].image);
}
