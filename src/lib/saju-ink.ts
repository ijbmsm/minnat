/**
 * 사주 화면 팔레트. 정치 화면(globals.css 토큰)과 달리 한지·먹 느낌의 따뜻한 색을 쓴다.
 * 여러 파일에 복사돼 있던 값을 한 곳으로 모았다.
 *
 * 2026-12-15: 값은 CSS 변수(globals.css 의 --sj-*)를 가리킨다 — 다크는 먹 바탕에 한지색 글자,
 * 라이트는 한지 바탕에 먹 글자. 그래서 hex 뒤에 알파를 붙이는 식(`${INK.gold}22`)은 더 못 쓴다.
 * 투명도를 줄 때는 mix(INK.gold, 0x22) 처럼 쓴다.
 * ink45 는 작은 글자에도 쓰이므로 두 테마 모두 대비 4.5:1 이상이 되게 맞췄다.
 */
export const INK = {
  bg:       "var(--sj-bg)",
  bgRaise:  "var(--sj-bg-raise)",
  card:     "var(--sj-card)",
  cardLine: "var(--sj-card-line)",
  hair:     "var(--sj-hair)",
  ink:      "var(--sj-ink)",
  ink70:    "var(--sj-ink70)",
  ink45:    "var(--sj-ink45)",
  ink28:    "var(--sj-ink28)",
  gold:     "var(--sj-gold)",
  /**
   * 이 사람의 강조색 — 결과 화면 맨 바깥이 --sj-accent 를 일간 오행 색으로 정한다 (2026-12-22 "색이 너무 없다").
   * 정해 두지 않은 화면에서는 금색(라이트는 빨강)으로 떨어진다. 한 화면에 이 색 하나만 강조로 쓴다.
   */
  accent:   "var(--sj-accent, var(--sj-gold))",
  /** 칸 안의 옅은 바탕 — 강조색을 섞지 않은 중립 회색 (2026-12-22 "색이 너무 많다" 의견) */
  panel:    "rgb(var(--sj-ink-rgb) / 0.04)",
  /** 금색 버튼 위 글자 */
  onGold:   "var(--sj-on-gold)",
} as const;

/**
 * 색에 투명도를 준다. alpha 는 0~1 또는 예전 hex 알파 바이트(0x22 = 13%).
 * hex 든 CSS 변수든 상관없이 동작한다.
 */
export function mix(color: string, alpha: number): string {
  const a = alpha > 1 ? alpha / 255 : alpha;
  return `color-mix(in srgb, ${color} ${Math.round(a * 1000) / 10}%, transparent)`;
}
