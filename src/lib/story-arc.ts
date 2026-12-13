import type { Storyline } from "@/types";

/**
 * 기승전결 표지 — 장 순서와 사안 상태만으로 정한다 (DB·AI 를 거치지 않아 늘 같은 결과).
 * 첫 장은 발단, 마지막 장은 끝났으면 결말·진행 중이면 지금, 그 사이는 전개,
 * 장이 넷 이상이면 마지막 바로 앞을 전환점으로 둔다.
 */
export function arcStage(index: number, total: number, status: Storyline["status"]): string {
  const last = total - 1;
  if (index === last) return status === "closed" ? "결말" : "지금";
  if (index === 0) return "발단";
  if (total >= 4 && index === last - 1) return "전환";
  return "전개";
}
