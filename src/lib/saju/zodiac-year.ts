/**
 * 띠별 한 해 풀이 — "2027 말띠 운세" 같은 검색에 답하는 공개 페이지용. LLM 을 쓰지 않는다 (비용 0).
 *
 * 띠(태어난 해의 지지)와 그해 지지 사이의 전통 관계(본명·육합·삼합·충·형·해·파·원진)를 계산하고,
 * 달마다 월지와의 관계로 "잘 풀리는 달(화면 이름, 예전 \"기운이 맞는 달\") / 부딪히는 달"을 고른다. 풀이는 전통 명리의 해석으로만 적고
 * 단정하지 않는다 — 띠는 여덟 글자 중 한 글자라 같은 띠도 사람마다 다르다.
 */
import type { Branch } from './constants';
import { monthPillarOf, yearPillarOf } from './flow';

export interface Tti {
  branch: Branch;
  slug: string;
  name: string; // "말띠"
  animal: string; // "말"
}

export const TTI: readonly Tti[] = [
  { branch: '자', slug: 'rat', name: '쥐띠', animal: '쥐' },
  { branch: '축', slug: 'ox', name: '소띠', animal: '소' },
  { branch: '인', slug: 'tiger', name: '호랑이띠', animal: '호랑이' },
  { branch: '묘', slug: 'rabbit', name: '토끼띠', animal: '토끼' },
  { branch: '진', slug: 'dragon', name: '용띠', animal: '용' },
  { branch: '사', slug: 'snake', name: '뱀띠', animal: '뱀' },
  { branch: '오', slug: 'horse', name: '말띠', animal: '말' },
  { branch: '미', slug: 'sheep', name: '양띠', animal: '양' },
  { branch: '신', slug: 'monkey', name: '원숭이띠', animal: '원숭이' },
  { branch: '유', slug: 'rooster', name: '닭띠', animal: '닭' },
  { branch: '술', slug: 'dog', name: '개띠', animal: '개' },
  { branch: '해', slug: 'pig', name: '돼지띠', animal: '돼지' },
];

export function ttiBySlug(slug: string): Tti | null {
  return TTI.find((t) => t.slug === slug) ?? null;
}

export type Relation = '본명' | '육합' | '삼합' | '충' | '형' | '해' | '파' | '원진';

const pair = (a: Branch, b: Branch) => [a, b].sort().join('');
const set = (pairs: [Branch, Branch][]) => new Set(pairs.map(([a, b]) => pair(a, b)));

const YUKHAP = set([['자', '축'], ['인', '해'], ['묘', '술'], ['진', '유'], ['사', '신'], ['오', '미']]);
const SAMHAP: Branch[][] = [['신', '자', '진'], ['인', '오', '술'], ['사', '유', '축'], ['해', '묘', '미']];
const CHUNG = set([['자', '오'], ['축', '미'], ['인', '신'], ['묘', '유'], ['진', '술'], ['사', '해']]);
const HYEONG = set([['인', '사'], ['사', '신'], ['인', '신'], ['축', '술'], ['술', '미'], ['축', '미'], ['자', '묘']]);
const HAE = set([['자', '미'], ['축', '오'], ['인', '사'], ['묘', '진'], ['신', '해'], ['유', '술']]);
const PA = set([['자', '유'], ['축', '진'], ['인', '해'], ['묘', '오'], ['사', '신'], ['술', '미']]);
const WONJIN = set([['자', '미'], ['축', '오'], ['인', '유'], ['묘', '신'], ['진', '해'], ['사', '술']]);

/** 두 지지의 전통 관계 (여럿일 수 있다). 같은 지지면 본명 */
export function relationsOf(a: Branch, b: Branch): Relation[] {
  if (a === b) return ['본명'];
  const k = pair(a, b);
  const out: Relation[] = [];
  if (YUKHAP.has(k)) out.push('육합');
  if (SAMHAP.some((g) => g.includes(a) && g.includes(b))) out.push('삼합');
  if (CHUNG.has(k)) out.push('충');
  if (HYEONG.has(k)) out.push('형');
  if (HAE.has(k)) out.push('해');
  if (PA.has(k)) out.push('파');
  if (WONJIN.has(k)) out.push('원진');
  return out;
}

export const RELATION_TEXT: Record<Relation, { title: string; body: string }> = {
  본명: { title: '본명년', body: '태어난 해와 같은 띠가 돌아오는 해예요. 변화가 많고 스스로를 돌아보게 되는 일이 잦아요.' },
  육합: { title: '육합', body: '내 띠와 그해의 띠 글자(지지)가 서로 짝을 이루는 사이예요. 사람과 일이 잘 맞물리기 쉬운 해예요.' },
  삼합: { title: '삼합', body: '세 띠가 한 방향으로 힘을 모으는 무리에 함께 들어요. 하려는 일에 힘이 모이기 쉬운 해예요.' },
  충: { title: '충', body: '내 띠와 그해의 띠가 정면으로 부딪히는 사이예요. 이사·이직처럼 자리가 바뀌기 쉬운 해라, 큰 이동은 서두르지 말고 한 달 더 알아보는 게 좋아요.' },
  형: { title: '형', body: '서로 날을 세우는 사이라 마찰이 생기거나 고쳐야 할 일이 생기기 쉬운 해예요. 서류·계약은 한 번 더 확인하는 게 좋아요.' },
  해: { title: '해', body: '서로 조금씩 손해를 끼치는 사이라 가까운 사람과 오해가 생기기 쉬워요. 서운한 일은 그 주 안에 말로 푸는 게 좋아요.' },
  파: { title: '파', body: '서로 깨뜨리는 사이라 세워 둔 계획이 한 번 틀어지기 쉬워요. 큰 계획은 미리 대안 하나를 정해 두는 게 좋아요.' },
  원진: { title: '원진', body: '괜히 서로 밉게 보이는 사이라 서운한 마음이 쌓이기 쉬워요. 말을 조금 아끼는 게 좋아요.' },
};

export const NO_RELATION_TEXT = '그해의 띠와 특별히 묶이거나 부딪히는 사이가 아니에요. 큰 흔들림 없이 내 흐름대로 가는 해예요.';

export interface MonthMark {
  /** 양력 연·월 (그달 15일 기준 월주) */
  year: number;
  month: number;
  branch: Branch;
  relations: Relation[];
}

export interface TtiYear {
  tti: Tti;
  year: number;
  yearStem: string;
  yearBranch: Branch;
  relations: Relation[];
  /** 띠와 묶이는(육합·삼합) 달 */
  goodMonths: MonthMark[];
  /** 띠와 부딪히는(충) 달 */
  roughMonths: MonthMark[];
  /** 이 띠로 태어난 해 (입춘 기준이라 1월~2월 초 생은 전년 띠) */
  birthYears: number[];
}

/** 사주로 본 한 해 = 입춘(양력 2월) ~ 다음 해 1월 */
function sajuMonths(year: number): { year: number; month: number }[] {
  const out = [];
  for (let m = 2; m <= 12; m++) out.push({ year, month: m });
  out.push({ year: year + 1, month: 1 });
  return out;
}

export function ttiYear(tti: Tti, year: number, birthFrom = 1940, birthTo = year - 1): TtiYear {
  const yp = yearPillarOf(year);
  const months: MonthMark[] = sajuMonths(year).map(({ year: y, month }) => {
    const b = monthPillarOf(y, month).branch;
    return { year: y, month, branch: b, relations: b === tti.branch ? [] : relationsOf(tti.branch, b) };
  });
  const birthYears: number[] = [];
  for (let y = birthFrom; y <= birthTo; y++) if (yearPillarOf(y).branch === tti.branch) birthYears.push(y);
  return {
    tti,
    year,
    yearStem: yp.stem,
    yearBranch: yp.branch,
    relations: relationsOf(tti.branch, yp.branch),
    goodMonths: months.filter((m) => m.relations.includes('육합') || m.relations.includes('삼합')),
    roughMonths: months.filter((m) => m.relations.includes('충')),
    birthYears,
  };
}

export function ttiPagePath(year: number, slug: string): string {
  return `/saju/${year}/tti/${slug}`;
}


/**
 * 삼재 — 띠가 속한 삼합 무리의 "마지막 글자 다음" 세 해. 첫해 들삼재, 둘째 해 눌삼재, 셋째 해 날삼재.
 * 신자진띠 → 인묘진년, 인오술띠 → 신유술년, 사유축띠 → 해자축년, 해묘미띠 → 사오미년.
 */
const SAMJAE_YEARS: [Branch[], Branch[]][] = [
  [['신', '자', '진'], ['인', '묘', '진']],
  [['인', '오', '술'], ['신', '유', '술']],
  [['사', '유', '축'], ['해', '자', '축']],
  [['해', '묘', '미'], ['사', '오', '미']],
];
export type Samjae = '들삼재' | '눌삼재' | '날삼재';
const SAMJAE_ORDER: Samjae[] = ['들삼재', '눌삼재', '날삼재'];

export function samjaeOf(tti: Branch, year: number): Samjae | null {
  const yb = yearPillarOf(year).branch;
  const g = SAMJAE_YEARS.find(([group]) => group.includes(tti));
  if (!g) return null;
  const i = g[1].indexOf(yb);
  return i < 0 ? null : SAMJAE_ORDER[i];
}

/**
 * 그해가 삼재인지와 삼재 세 해 — 그해가 삼재면 그 세 해, 아니면 다음에 오는 세 해.
 * 새해 운세의 삼재 편이 쓴다 (계산만).
 */
export function samjaeSpan(tti: Branch, year: number): { now: Samjae | null; from: number; to: number } {
  const now = samjaeOf(tti, year);
  if (now) { const from = year - SAMJAE_ORDER.indexOf(now); return { now, from, to: from + 2 }; }
  for (let y = year + 1; y <= year + 12; y++) if (samjaeOf(tti, y) === '들삼재') return { now: null, from: y, to: y + 2 };
  return { now: null, from: year + 1, to: year + 3 }; // 열두 해 안에 반드시 온다 — 여기까지 오지 않는다
}

export const SAMJAE_PATH = (year: number) => `/saju/${year}/samjae`;
