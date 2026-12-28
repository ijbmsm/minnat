/**
 * 내 2027 그래프 카드 (1080×1350) — 새해 운세 무료 결과의 "내 2027" 칸을 그림 한 장으로 (2026-12-28).
 * 총점·해의 한 줄·상위 %·가장 높은 달과 낮은 달·열두 달 능선. 생일·이름·일주는 넣지 않는다.
 * 능선은 화면(HanjiRidge)과 같은 모양·같은 붓 결이다 (lib/saju/ridge-shape). 글자는 여기서 얹는다.
 */
import { graphCardLines, graphCardPeak, type GraphCardData } from '@/lib/saju/report2027-card';
import { RIDGE, ridgeShape, ridgeSvg } from '@/lib/saju/ridge-shape';
import { SUMUK } from './sumuk-card';

export interface GraphCardInput {
  d: GraphCardData;
  paper: string | null;
  logo: string | null;
  body: string;
  serif: string;
  display: string;
  /** 붓 결 필터를 쓸지 — 이미지 생성기가 필터를 못 그리는 환경이면 끈다 */
  brush?: boolean;
}

const MONTHS = Array.from({ length: 12 }, (_, i) => (i === 0 ? '1월' : String(i + 1)));

/** 본문(고딕) 글꼴을 잘라 받을 글자 */
export function graphBodyText(d: GraphCardData): string {
  const l = graphCardLines(d);
  return `${l.rank.before}${l.rank.bold}${l.rank.after}가장 높은 달은 , 가장 낮은 달은 이에요.${l.bestText}${l.worstText}${l.site}0123456789월·%`;
}
/** 명조 글꼴을 잘라 받을 글자 */
export function graphSerifText(d: GraphCardData): string {
  const l = graphCardLines(d);
  return `${l.kicker}${l.title}${l.head}${l.peakText}頂0123456789월점,`;
}

export function renderGraphCard(p: GraphCardInput) {
  const l = graphCardLines(p.d);
  const peak = graphCardPeak(p.d);
  const shape = ridgeShape(p.d.totals);
  const svg = ridgeSvg(p.d.totals, { ink: SUMUK.ink, seal: SUMUK.seal, peak, brush: p.brush });
  const S = 1080 / RIDGE.W;
  const ridgeTop = 704, ridgeH = Math.round(RIDGE.H * S);
  const pk = shape?.pts[peak];
  const flagX = pk ? pk[0] * S : 0, flagY = pk ? ridgeTop + (pk[1] - 46) * S : 0, flag = 24 * S;
  const labelLeft = pk ? pk[0] <= RIDGE.W - 150 : true;
  const sub = { display: 'flex', alignItems: 'baseline', fontSize: 36, lineHeight: 1.6, color: SUMUK.ink2 } as const;
  const strong = { fontWeight: 700, color: SUMUK.ink } as const;
  return (
    <div style={{ display: 'flex', position: 'relative', width: 1080, height: 1350, background: SUMUK.paper, fontFamily: p.body, color: SUMUK.ink }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {p.paper && <img src={p.paper} width={1080} height={1350} style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1350 }} />}

      <div style={{ position: 'absolute', left: 76, right: 76, top: 70, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontFamily: p.serif, fontSize: 34, color: SUMUK.seal }}>{l.kicker}</span>
          <span style={{ fontFamily: p.display, fontSize: 104, lineHeight: 1.15, marginTop: 4 }}>{l.title}</span>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {p.logo && <img src={p.logo} width={84} height={86} style={{ width: 84, height: 86 }} />}
      </div>

      <div style={{ position: 'absolute', left: 64, right: 64, top: 284, display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontFamily: p.serif, fontSize: 66, fontWeight: 700, lineHeight: 1.36, wordBreak: 'keep-all' }}>{l.head}</span>
        <div style={{ ...sub, marginTop: 26 }}>
          <span>{l.rank.before.replace(/ $/, '\u00a0')}</span>
          {l.rank.bold && <span style={strong}>{l.rank.bold}</span>}
          {l.rank.after && <span>{l.rank.after}</span>}
        </div>
        <div style={sub}>
          <span>가장 높은 달은&nbsp;</span><span style={strong}>{l.bestText}</span>
          <span>, 가장 낮은 달은&nbsp;</span><span style={strong}>{l.worstText}</span><span>이에요.</span>
        </div>
      </div>

      {/* eslint-disable-next-line @next/next/no-img-element */}
      {svg && <img src={`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`} width={1080} height={ridgeH} style={{ position: 'absolute', left: 0, top: ridgeTop, width: 1080, height: ridgeH }} />}

      {pk && (
        <div style={{ position: 'absolute', left: flagX, top: flagY, width: flag, height: flag, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: p.serif, fontSize: 26, fontWeight: 700, color: '#F6E9DA' }}>頂</div>
      )}
      {pk && (
        <div style={{ position: 'absolute', top: flagY - 2, height: flag + 4, display: 'flex', alignItems: 'center', fontFamily: p.serif, fontSize: 29, fontWeight: 700,
          ...(labelLeft ? { left: flagX + flag + 12 } : { right: 1080 - flagX + 12 }) }}>{l.peakText}</div>
      )}

      {shape && MONTHS.map((m, i) => (
        <div key={m} style={{ position: 'absolute', left: shape.pts[i][0] * S - 50, top: ridgeTop + ridgeH - 44, width: 100, display: 'flex', justifyContent: 'center',
          fontFamily: p.serif, fontSize: 29, fontWeight: i === peak ? 700 : 400, color: i === peak ? SUMUK.ink : SUMUK.ink3 }}>{m}</div>
      ))}

      <div style={{ position: 'absolute', left: 76, right: 76, bottom: 64, display: 'flex', justifyContent: 'center', fontSize: 30, color: SUMUK.ink3, letterSpacing: 1 }}>{l.site}</div>
    </div>
  );
}
