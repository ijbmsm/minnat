/**
 * 열두 동물 그림 — 지지(일지)를 그림으로. Fluent Emoji Flat(MIT), public/saju/animals/LICENSE.txt
 * 화면(saju-visual)과 공유 카드 이미지(api/saju/og)가 같은 파일을 쓴다.
 */
import type { Branch } from './constants';

const ANIMAL_FILE: Record<Branch, string> = {
  자: "rat",
  축: "ox",
  인: "tiger",
  묘: "rabbit",
  진: "dragon",
  사: "snake",
  오: "horse",
  미: "sheep",
  신: "monkey",
  유: "rooster",
  술: "dog",
  해: "pig",
};

export function animalPath(branch: Branch): string {
  return `/saju/animals/${ANIMAL_FILE[branch]}.svg`;
}
