/**
 * 산 능선 그림의 모양 — 점수 열을 능선 곡선으로 (2026-12-28).
 * 화면(saju-hanji HanjiRidge)과 그래프 카드 이미지(api/saju/og graph-card)가 같은 모양을 쓴다.
 * 여기는 좌표 계산뿐이다. 붓 결(필터)·색은 그리는 쪽이 입힌다.
 */

export const RIDGE = { W: 680, H: 300, padX: 34, top: 78, base: 236 } as const;

type Pt = [number, number];

export interface RidgeShape {
  /** 칸마다의 꼭짓점 (점수 순서 그대로) */
  pts: Pt[];
  /** 앞산 윤곽선 */
  frontLine: string;
  /** 앞산·가운데 산·먼 산의 면 */
  frontArea: string;
  midArea: string;
  farArea: string;
}

// 부드러운 곡선 (Catmull-Rom → 베지어)
const curve = (q: Pt[]) => q.map((p, i) => {
  if (i === 0) return `M${p[0]},${p[1]}`;
  const p0 = q[i - 2] ?? q[i - 1], p1 = q[i - 1], p3 = q[i + 1] ?? p;
  return `C${p1[0] + (p[0] - p0[0]) / 6},${p1[1] + (p[1] - p0[1]) / 6} ${p[0] - (p3[0] - p1[0]) / 6},${p[1] - (p3[1] - p1[1]) / 6} ${p[0]},${p[1]}`;
}).join(' ');

/** 점수가 둘보다 적으면 null */
export function ridgeShape(scores: number[]): RidgeShape | null {
  const { W, H, padX, top, base } = RIDGE;
  if (scores.length < 2) return null;
  const lo = Math.min(...scores), hi = Math.max(...scores);
  const X = (i: number) => padX + (i * (W - padX * 2)) / (scores.length - 1);
  const Y = (v: number) => top + (1 - (v - lo) / Math.max(1, hi - lo)) * (base - top - 46);
  const pts = scores.map((v, i) => [X(i), Y(v)] as Pt);
  const area = (q: Pt[]) => `${curve(q)} L${q[q.length - 1][0] + 40},${H} L${q[0][0] - 40},${H} Z`;
  const wide = (q: Pt[]): Pt[] => [[-30, q[0][1] + 8], ...q, [W + 30, q[q.length - 1][1] + 10]];
  const front = wide(pts);
  const mid = wide(pts.map(([x, y], i) => [x - 26, y * 0.55 + 62 + Math.sin(i * 1.9) * 12] as Pt));
  const far = wide(pts.map(([x, y], i) => [x + 34, y * 0.32 + 70 + Math.cos(i * 1.3) * 9] as Pt));
  return { pts, frontLine: curve(front), frontArea: area(front), midArea: area(mid), farArea: area(far) };
}

/**
 * 카드 이미지에 넣는 능선 — 글자 없는 SVG 한 장 (글자는 카드가 얹는다. 이미지 생성기는 SVG 안 글자에 글꼴을 못 입힌다).
 * 붓 결 필터는 화면의 HanjiRidge 와 같은 값이다. brush=false 면 필터 없이 그린다.
 */
export function ridgeSvg(scores: number[], o: { ink: string; seal: string; peak: number; brush?: boolean }): string | null {
  const s = ridgeShape(scores);
  if (!s) return null;
  const { W, H } = RIDGE;
  const brush = o.brush !== false;
  const f = (id: string) => (brush ? ` filter="url(#${id})"` : '');
  const p = s.pts[o.peak];
  const flag = p
    ? `<line x1="${p[0]}" y1="${p[1] - 6}" x2="${p[0]}" y2="${p[1] - 46}" stroke="${o.ink}" stroke-width="1.2"/><rect x="${p[0]}" y="${p[1] - 46}" width="24" height="24" fill="${o.seal}"/>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs>
<filter id="b" x="-5%" y="-10%" width="110%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.016 0.045" numOctaves="3" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="13" xChannelSelector="R" yChannelSelector="G" result="d"/><feTurbulence type="fractalNoise" baseFrequency="0.035 0.9" numOctaves="2" seed="9" result="g"/><feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.5 0 0 0 0.12" result="ga"/><feComposite in="d" in2="ga" operator="in"/></filter>
<filter id="w" x="-5%" y="-10%" width="110%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.03" numOctaves="3" seed="11" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="18" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="2.2"/></filter>
<linearGradient id="fr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.ink}" stop-opacity="0.92"/><stop offset="0.34" stop-color="${o.ink}" stop-opacity="0.5"/><stop offset="0.78" stop-color="${o.ink}" stop-opacity="0"/></linearGradient>
<linearGradient id="bk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.ink}" stop-opacity="1"/><stop offset="0.7" stop-color="${o.ink}" stop-opacity="0"/></linearGradient>
</defs>
<path d="${s.farArea}" fill="url(#bk)" opacity="0.13"${f('w')}/>
<path d="${s.midArea}" fill="url(#bk)" opacity="0.24"${f('w')}/>
<path d="${s.frontArea}" fill="url(#fr)"${f('b')}/>
<path d="${s.frontLine}" fill="none" stroke="${o.ink}" stroke-width="3.2" stroke-linecap="round" opacity="0.9"${f('b')}/>
${flag}
</svg>`;
}
