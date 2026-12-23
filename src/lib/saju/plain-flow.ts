/**
 * 흐름(대운·세운)과 신살을 화면에 보여 줄 때 쓰는 쉬운 말 표.
 *
 * 화면 전용 문구다 — LLM 프롬프트에는 들어가지 않는다.
 * 원칙: 평범한 말, 겁주지 않기, 단정하지 않기 ("반드시"·"불행" 같은 말 금지).
 * 순수 데이터 + 작은 함수라 테스트로 금지어·빠진 항목을 지킨다.
 */
import type { Sipshin, Stem, Branch, Element } from './constants';
import { STEM_DATA, BRANCH_DATA } from './constants';
import { getSipshin, getBranchSipshin } from './sipshin';
import { seyunPillar, type SinsalResult } from './chart';

/** 십신을 두세 낱말로 — 칩·타일에 붙인다. */
export const SIPSHIN_PLAIN: Record<Sipshin, string> = {
  비견: '나와 닮은 사람·동료',
  겁재: '경쟁·함께 뛰는 힘',
  식신: '재주·꾸준한 표현',
  상관: '말솜씨·새로운 시도',
  편재: '활동·큰 돈의 흐름',
  정재: '꾸준한 수입·살림',
  편관: '도전·무거운 책임',
  정관: '규칙·자리·신뢰',
  편인: '독특한 생각·직감',
  정인: '배움·도와주는 사람',
};

/** 한 해(세운)의 천간 십신 → 그해를 한 줄로. OlhaeTab·올해/내년 타일이 쓴다. */
export const SEUN_PHRASE: Record<Sipshin, string> = {
  비견: '내 힘으로 밀고 나가는 해',
  겁재: '함께 뛰고 견주며 크는 해',
  식신: '하던 일이 손에 붙고 결과가 쌓이는 해',
  상관: '말과 아이디어가 앞서 나가는 해',
  편재: '활동 반경과 돈의 흐름이 넓어지는 해',
  정재: '차곡차곡 모으고 살림을 다지는 해',
  편관: '맡는 일이 커지고 버티는 힘이 붙는 해',
  정관: '규칙과 자리가 생기는 해',
  편인: '혼자 깊이 파고들기 좋은 해',
  정인: '배우고 도움받기 좋은 해',
};

/** 10년(대운)의 천간 십신 → 몇 낱말. 대운 띠에 붙인다. */
export const DAEUN_PLAIN: Record<Sipshin, string> = {
  비견: '내 길을 세우는 시기',
  겁재: '사람과 겨루며 크는 시기',
  식신: '재주가 무르익는 시기',
  상관: '틀을 바꿔 보는 시기',
  편재: '넓게 움직이는 시기',
  정재: '기반을 다지는 시기',
  편관: '큰 책임을 견디며 크는 시기',
  정관: '자리를 잡는 시기',
  편인: '생각이 깊어지는 시기',
  정인: '배우고 채우는 시기',
};

/** 신살 이름 → 한 줄. chart.ts 의 desc 는 전문가용이라 화면에는 이걸 쓴다. */
export const SINSAL_PLAIN: Record<string, string> = {
  도화살:   '사람을 끄는 매력이 있어 눈에 잘 띄어요.',
  역마살:   '한곳에 머물기보다 움직이며 기회를 만나요.',
  화개살:   '혼자 몰두하는 시간에서 재능이 자라요.',
  천을귀인: '어려울 때 도와주는 사람이 곁에 나타나기 쉬워요.',
  양인살:   '한번 정하면 끝까지 밀고 가는 힘이 세요.',
  백호대살: '기운이 강하고 행동이 빨라요. 서두를 때 한 박자 쉬면 좋아요.',
  원진살:   '가까운 사이에서 작은 서운함이 쌓이기 쉬워요. 말로 푸는 게 좋아요.',
  귀문관살: '감각이 예민하고 직감이 좋아요. 쉬는 시간을 챙기면 좋아요.',
  겁살:     '뜻밖의 변화가 생기기 쉬워요. 큰 결정은 한 번 더 살펴보세요.',
  재살:     '말이 오가는 자리에서 조심하면 좋아요. 기록을 남겨 두면 든든해요.',
  천살:     '내 뜻대로 안 되는 일도 있어요. 여유 있게 계획하면 좋아요.',
  지살:     '이사·출장처럼 자리를 옮기며 일이 풀리기 쉬워요.',
  망신살:   '드러나는 자리가 많아요. 말과 행동을 한 번 더 다듬으면 좋아요.',
  장성살:   '앞에 서서 이끄는 힘이 있어요.',
  반안살:   '안정된 자리에서 실력을 차곡차곡 쌓는 편이에요.',
  육해살:   '사람 사이 거리 조절이 중요해요. 내 몫은 분명히 해 두면 좋아요.',
};

/** 관계 섹션에 붙일 만한 신살 — 사람·매력·인연과 닿는 것만. */
export const RELATION_SINSAL = ['도화살', '천을귀인', '역마살', '화개살', '원진살', '귀문관살', '장성살'] as const;

/** 같은 이름이 여러 번(원진살 두 쌍 등) 나와도 한 번만, 순서는 처음 나온 대로. */
export function uniqueSinsal(list: SinsalResult[]): SinsalResult[] {
  const seen = new Set<string>();
  return list.filter(s => (seen.has(s.name) ? false : (seen.add(s.name), true)));
}

/** 관계 섹션용 신살 칩 — 최대 n 개, 쉬운 한 줄이 있는 것만. */
export function relationSinsal(list: SinsalResult[], n = 4): { name: string; line: string }[] {
  const order = new Map<string, number>(RELATION_SINSAL.map((name, i) => [name, i]));
  return uniqueSinsal(list)
    .filter(s => order.has(s.name) && SINSAL_PLAIN[s.name])
    .sort((a, b) => (order.get(a.name)! - order.get(b.name)!))
    .slice(0, n)
    .map(s => ({ name: s.name, line: SINSAL_PLAIN[s.name] }));
}

export interface YearFlow {
  year: number;
  stem: Stem;
  branch: Branch;
  stemElement: Element;
  branchElement: Element;
  sipshinStem: Sipshin;
  sipshinBranch: Sipshin;
  /** 천간 십신 기준 한 줄 */
  phrase: string;
}

/** 그해 간지와 나(일간) 기준 십신, 한 줄 문구. */
export function yearFlow(dayStem: Stem, year: number): YearFlow {
  const p = seyunPillar(year);
  const ss = getSipshin(dayStem, p.stem);
  return {
    year,
    stem: p.stem,
    branch: p.branch,
    stemElement: STEM_DATA[p.stem].element,
    branchElement: BRANCH_DATA[p.branch].element,
    sipshinStem: ss,
    sipshinBranch: getBranchSipshin(dayStem, p.branch),
    phrase: SEUN_PHRASE[ss],
  };
}
