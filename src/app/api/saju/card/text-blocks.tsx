/**
 * 카드·PDF 가 같이 쓰는 글자 상자 (satori 용).
 */

/**
 * 낱말마다 상자로 줄을 짠다. satori 의 줄바꿈은 keep-all 이어도 마침표를 낱말에서 떼어
 * 다음 줄 맨 앞에 혼자 남기는 일이 있다(2026-12-22 확인). 낱말 상자는 쪼개지지 않으니 그런 일이 없고,
 * 쪽 나누기 어림(estimateLines)과도 같은 규칙이 된다.
 */
export function Words({ text, size, lineHeight, color, weight, gap = 0.28, style }: {
  text: string; size: number; lineHeight: number; color?: string; weight?: number; gap?: number; style?: React.CSSProperties;
}) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', ...style }}>
      {text.split(/\s+/).filter(Boolean).map((w, i) => (
        // satori 는 값이 undefined 인 속성에서 죽는다 — 있을 때만 넣는다
        <span key={i} style={{ fontSize: size, lineHeight, marginRight: size * gap, ...(color ? { color } : {}), ...(weight ? { fontWeight: weight } : {}) }}>{w}</span>
      ))}
    </div>
  );
}

/** 제목 글자 크기 — 길수록 줄여서 세 줄을 넘지 않게 */
export function headlineSize(len: number, base: number): number {
  if (len <= 12) return base;
  if (len <= 20) return Math.round(base * 0.84);
  return Math.round(base * 0.7);
}

