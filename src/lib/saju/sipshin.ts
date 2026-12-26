import { STEM_DATA, BRANCH_MAIN_STEM, GENERATES, CONTROLS, type Stem, type Branch, type Element, type Sipshin } from './constants';

// 일간 기준으로 다른 천간의 십신을 계산
export function getSipshin(dayMaster: Stem, target: Stem): Sipshin {
  const dmEl   = STEM_DATA[dayMaster].element;
  const dmYang = STEM_DATA[dayMaster].yang;
  const tEl    = STEM_DATA[target].element;
  const tYang  = STEM_DATA[target].yang;
  const sameYin = dmYang === tYang;

  if (tEl === dmEl) return sameYin ? '비견' : '겁재';

  if (GENERATES[dmEl] === tEl)   return sameYin ? '식신' : '상관';  // 내가 생하는
  if (CONTROLS[dmEl]  === tEl)   return sameYin ? '편재' : '정재';  // 내가 극하는
  if (GENERATES[tEl]  === dmEl)  return sameYin ? '편인' : '정인';  // 나를 생하는
  if (CONTROLS[tEl]   === dmEl)  return sameYin ? '편관' : '정관';  // 나를 극하는

  return '비견'; // fallback (발생 X)
}

/**
 * 지지의 십신 — 지지의 본기(BRANCH_MAIN_STEM)를 천간처럼 놓고 본다.
 * 2026-12-27 까지는 지지의 겉 음양으로 계산해 子·午·巳·亥 에서 정·편이 뒤집혀 있었다
 * (壬 일간의 午 가 정재가 아니라 편재, 亥 가 비견이 아니라 겁재). 다른 만세력과 같은 본기 기준으로 고쳤다.
 */
export function getBranchSipshin(dayMaster: Stem, branch: Branch): Sipshin {
  return getSipshin(dayMaster, BRANCH_MAIN_STEM[branch]);
}

// 오행 카운트 (천간 4 + 지지 4)
export function countElements(
  pillars: Array<{ stem: { element: Element }; branch: { element: Element } }>
): Record<Element, number> {
  const count: Record<Element, number> = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 };
  for (const { stem, branch } of pillars) {
    count[stem.element]++;
    count[branch.element]++;
  }
  return count;
}
