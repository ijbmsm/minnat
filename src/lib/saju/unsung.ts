/**
 * 12운성 — 천간 하나가 지지 위에서 어느 단계인지. 순수 함수, IO 없음.
 *
 * 2026-12-23 기준(docs/saju-style.md §2): 사이트 전체가 **일간 기준(봉법)** 하나로 센다.
 * 예전 종합 풀이의 만세력 탭은 기둥마다 자기 천간으로 셌고(거법), 2027 정밀 풀이 표는 일간 기준이라
 * 같은 사람이 두 화면에서 다른 값을 봤다. 화면은 표 머리에 "일간 기준" 을 적는다.
 */
import { STEM_DATA, type Branch, type Element, type Stem } from './constants';

export const UNSUNG_NAMES = ['장생', '목욕', '관대', '건록', '제왕', '쇠', '병', '사', '묘', '절', '태', '양'] as const;
export type Unsung = typeof UNSUNG_NAMES[number];

const BR: readonly Branch[] = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
const YANG_START: Record<Element, number> = { 목: 11, 화: 2, 토: 2, 금: 5, 수: 8 };
const YIN_START: Record<Element, number> = { 목: 6, 화: 9, 토: 9, 금: 0, 수: 3 };

/** stem 이 branch 위에서 몇 번째 단계인지. 양간은 순행, 음간은 역행 */
export function unsungOf(stem: Stem, branch: Branch): Unsung {
  const { yang, element } = STEM_DATA[stem];
  const bi = BR.indexOf(branch);
  const start = yang ? YANG_START[element] : YIN_START[element];
  const off = yang ? (bi - start + 12) % 12 : (start - bi + 12) % 12;
  return UNSUNG_NAMES[off];
}

/** 화면 기준 — 일간(dayStem)을 각 기둥의 지지에 놓고 센다 */
export function unsungByDayStem(dayStem: Stem, branch: Branch): Unsung {
  return unsungOf(dayStem, branch);
}

/** 단계마다 한 줄 쉬운 뜻 (해요체 칩·표 아래 글씨용 짧은 말) */
export const UNSUNG_PLAIN: Record<Unsung, string> = {
  장생: '막 태어나 자라는 힘', 목욕: '들뜨고 꾸미는 힘', 관대: '자신감이 붙는 때', 건록: '제 몫을 하는 힘',
  제왕: '가장 센 때', 쇠: '힘을 아끼는 때', 병: '기운이 약해진 때', 사: '멈춰 돌아보는 때',
  묘: '안으로 모으는 때', 절: '끊고 새로 시작하는 때', 태: '새 싹이 생기는 때', 양: '조용히 기르는 때',
};
