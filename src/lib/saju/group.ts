/**
 * 단톡방 궁합 — 3~8명. 규칙 엔진만 쓴다 (LLM 없음).
 *
 * 한 사람마다 저장하는 건 일주(일간·일지), 오행 세기 비율, 재성·비겁 개수뿐이다.
 * 생년월일은 계산할 때만 쓰고 저장하지 않는다. 짝 점수는 친구 궁합(compareCharts, relation 'friend')
 * 그대로라서 1:1 케미 링크와 같은 두 사람이면 같은 % 가 나온다.
 */
import { compareCharts, type CompatLevel } from './compat';
import { chemiOf, cleanName } from './chemi';
import type { Branch, Element, Stem } from './constants';
import type { FourPillars } from './engine';
import type { ChartFacts } from './chart';
import { ashtakoota, type KundaliMatch, type MoonFacts } from './kundali';

export const GROUP_MIN = 3;
export const GROUP_MAX = 8;
export const GROUP_TTL_DAYS = 30;
/** 내 결과에서 "단톡방 궁합"을 누르면 생일을 sessionStorage 여기에 넣어 두고 온다 (주소에는 안 싣는다) */
export const GROUP_ME_KEY = 'saju:group-me';

/** 방에 들어온 한 사람 — 화면·계산에 쓰는 것만 (생년월일 없음) */
export interface GroupMember {
  id: string;
  name: string;
  stem: Stem;
  branch: Branch;
  /** 오행 세기 비율 (analyzeChart().advanced.strengths.ratios) */
  ratios: Record<Element, number>;
  /** 재성(편재·정재) 글자 수 — 돈이 드나드는 자리 */
  money: number;
  /** 비겁(비견·겁재) 글자 수 — 친구 몫까지 챙기는 자리 */
  pals: number;
  /** 인도 쿤달리용 달자리. 이 칸이 생기기 전에 들어온 사람은 null */
  moon: MoonFacts | null;
}

/** 원국 분석에서 저장할 몇 가지만 뽑는다 (서버가 계산 직후 부른다) */
export function memberFacts(chart: ChartFacts): Pick<GroupMember, 'stem' | 'branch' | 'ratios' | 'money' | 'pals'> {
  const t = chart.tenGodCounts;
  return {
    stem: chart.fp.day.stem,
    branch: chart.fp.day.branch,
    ratios: chart.advanced.strengths.ratios,
    money: (t['편재'] ?? 0) + (t['정재'] ?? 0),
    pals: (t['비견'] ?? 0) + (t['겁재'] ?? 0),
  };
}

export interface GroupPair {
  a: number;
  b: number;
  pct: number;
  level: CompatLevel;
  line: string;
  /** 인도 쿤달리 36점. 둘 중 한 명이라도 달자리가 없으면 null */
  kundali: KundaliMatch | null;
}

export interface GroupResult {
  /** 점수 높은 순. 같으면 먼저 들어온 사람 순 */
  pairs: GroupPair[];
  best: GroupPair;
  worst: GroupPair;
  /** 지뢰라고 불러도 될 만큼 낮은가 (45 미만) */
  landmine: boolean;
  payer: { idx: number; why: string };
  /** 인도 쿤달리 36점이 제일 높은 둘 (점수가 있는 짝이 없으면 null) */
  kundaliBest: GroupPair | null;
}

/** compareCharts 는 친구 궁합에서 일주와 오행 비율만 본다 — 나머지 원국은 필요 없다 */
function asPillars(m: GroupMember): FourPillars {
  return { day: { stem: m.stem, branch: m.branch } } as unknown as FourPillars;
}

export function pairChemi(x: GroupMember, y: GroupMember): Omit<GroupPair, 'a' | 'b'> {
  const an = compareCharts(asPillars(x), asPillars(y), x.ratios, y.ratios, { relation: 'friend' });
  return { ...chemiOf(an, 'friend'), kundali: x.moon && y.moon ? ashtakoota(x.moon, y.moon) : null };
}

const LANDMINE_LINE: Record<CompatLevel, string> = {
  '천생연분': '이 방은 지뢰가 없어요. 제일 낮은 둘도 잘 맞아요.',
  '좋음':     '이 방은 지뢰가 없어요. 제일 낮은 둘도 무난해요.',
  '보통':     '둘이 같은 메뉴 고르면 오래 걸려요.',
  '노력 필요': '둘만 남기면 조용해져요. 사이에 한 명 앉히는 게 좋아요.',
  '주의':     '둘이 같은 편 먹으면 게임이 안 끝나요.',
};

/**
 * 오늘 술값 — 재성(돈과 내가 다루는 것)이 제일 많은 사람. 같으면 비겁(편들어 주는 동료), 그래도 같으면 먼저 들어온 사람.
 * 다 0 이면 비겁만으로 고른다.
 */
function pickPayer(ms: GroupMember[]): { idx: number; why: string } {
  let idx = 0;
  for (let i = 1; i < ms.length; i++) {
    const a = ms[i], b = ms[idx];
    if (a.money > b.money || (a.money === b.money && a.pals > b.pals)) idx = i;
  }
  const p = ms[idx];
  const why = p.money > 0
    ? `돈과 내가 다루는 것(재성)이 ${p.money}개로 제일 많아요.`
    : p.pals > 0
      ? `편들어 주는 동료(비겁)가 ${p.pals}개로 제일 많아요.`
      : '눈에 띄게 많은 사람이 없어서, 먼저 들어온 사람이 내는 게 좋아요.';
  return { idx, why };
}

/** 3명부터 결과가 나온다. 그 전에는 null */
export function groupResult(members: GroupMember[]): GroupResult | null {
  const ms = members.slice(0, GROUP_MAX);
  if (ms.length < GROUP_MIN) return null;
  const pairs: GroupPair[] = [];
  for (let a = 0; a < ms.length; a++) {
    for (let b = a + 1; b < ms.length; b++) {
      pairs.push({ a, b, ...pairChemi(ms[a], ms[b]) });
    }
  }
  pairs.sort((x, y) => y.pct - x.pct || x.a - y.a || x.b - y.b);
  const best = pairs[0];
  const low = pairs[pairs.length - 1];
  const worst = { ...low, line: LANDMINE_LINE[low.level] };
  let kundaliBest: GroupPair | null = null;
  for (const p of pairs) {
    if (p.kundali && (!kundaliBest || p.kundali.total > kundaliBest.kundali!.total)) kundaliBest = p;
  }
  return { pairs, best, worst, landmine: low.pct < 45, payer: pickPayer(ms), kundaliBest };
}

/** 방 이름 — 비우면 "우리 단톡방" */
export function groupTitle(title: string | null | undefined): string {
  return cleanName(title) || '우리 단톡방';
}

/** 미리보기 이미지 주소 (1200×630). 결과는 가리고 누가 들어왔는지만 보인다 */
export function groupOgPath(title: string | null | undefined, members: Pick<GroupMember, 'stem' | 'branch'>[]): string {
  const q = new URLSearchParams({
    variant: 'group',
    t: groupTitle(title),
    p: members.slice(0, GROUP_MAX).map((m) => `${m.stem}${m.branch}`).join(','),
    v: '2',
  });
  return `/api/saju/og?${q.toString()}`;
}
