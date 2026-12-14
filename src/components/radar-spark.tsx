import type { RadarHour } from "@/lib/radar";

/**
 * 지금 뜨는 이슈 옆 작은 선 — 최근 시간대별 언급 수(뉴스+커뮤니티+트렌드).
 * "급상승" 이라는 말 대신 오른쪽 끝이 치솟는 모양으로 바로 보이게 한다.
 * 서버에서 그리는 SVG 라 스크립트가 필요 없고, 선 그리기는 CSS(줄임 동작이면 없음).
 */
export function RadarSpark({ hours, className = "" }: { hours: RadarHour[] | undefined; className?: string }) {
  if (!hours || hours.length < 4) return null;
  const tot = hours.map((h) => h.news + h.community + h.trend);
  const max = Math.max(...tot);
  if (max <= 0) return null;
  const W = 64;
  const H = 22;
  const pad = 2;
  const pts = tot.map((v, i) => [
    (i / (tot.length - 1)) * W,
    H - pad - (v / max) * (H - pad * 2),
  ] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const area = `${line} L${W} ${H} L0 ${H} Z`;
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width={W}
      height={H}
      className={className}
      overflow="visible"
      role="img"
      aria-label={`최근 ${hours.length}시간 언급 수 추이`}
    >
      <path d={area} fill="var(--accent-soft)" />
      <path d={line} pathLength={1} className="spark-line" fill="none" stroke="var(--accent)" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={lx} cy={ly} r={2} fill="var(--accent)" />
    </svg>
  );
}
