import { INK } from "@/lib/saju-ink";

/**
 * 캡처 워터마크 — 사람들은 공유 버튼보다 캡처를 많이 하니, 캡처에 출처가 남게 카드 구석에 작게 찍는다.
 * 눈에 거슬리지 않게 작고 흐리게. 링크가 아니라 글자다 (캡처에서 읽히는 게 목적).
 */
export function CaptureMark({ align = "right", style }: { align?: "left" | "right" | "center"; style?: React.CSSProperties }) {
  return (
    <div aria-hidden style={{ fontFamily: 'var(--font-sans), "Apple SD Gothic Neo", sans-serif', fontSize: 11, letterSpacing: 0.4,
      color: INK.ink45, textAlign: align, userSelect: "none", ...style }}>
      drinkplace.kr/saju
    </div>
  );
}
