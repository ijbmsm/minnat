/**
 * 세계 운세 카드 — "나라마다 다른 나" (2026-12-21).
 * 먹물 일주 그림 위에 다섯 나라 방식의 결과를 표 대신 줄로 얹는다. 색은 글자에만 쓴다(왼쪽 색 띠 없음).
 * fmt=tall 1080×1920 (인스타·카톡 스토리) · fmt=og 1200×630 (링크 미리보기).
 * 문구는 전부 world-card.ts 표에서 나온다. 링크로 받은 건 숫자 코드뿐이다.
 */
import type { IljuCard } from '@/lib/saju/ilju';
import { worldCardLines, type WorldCardData } from '@/lib/saju/world-card';

const GLOW: Record<string, string> = {
  목: '#8fe0a6', 화: '#ff9152', 토: '#f2c46b', 금: '#e6ecf5', 수: '#7fb0ff',
};
const TEXT = '#f6efe2';
const MUTED = 'rgba(246,239,226,0.62)';
const LINE = 'rgba(246,239,226,0.22)';

export interface WorldCardInput {
  d: WorldCardData;
  c: IljuCard;
  fmt: 'og' | 'tall';
  art: string | null;
  display: string;
  body: string;
  serif: string;
}

export function worldSerifText(c: IljuCard): string {
  return `${c.hanja} ${c.pillar} 일주 世界 나라마다 다른 나`;
}

function Bg({ art, w, h }: { art: string | null; w: number; h: number }) {
  if (!art) return <div style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, background: '#0a0807' }} />;
  const tall = h > 1350 && w === 1080;
  const iw = tall ? Math.round((1080 * h) / 1350) : w;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={art} width={iw} height={h} alt="" style={{ position: 'absolute', left: Math.round((w - iw) / 2), top: 0, width: iw, height: h }} />;
}

export function renderWorldCard(p: WorldCardInput) {
  return p.fmt === 'tall' ? tall(p) : og(p);
}

function tall({ d, c, art, display, body, serif }: WorldCardInput) {
  const glow = GLOW[c.element];
  const l = worldCardLines(d);
  return (
    <div style={{ display: 'flex', position: 'relative', width: 1080, height: 1920, background: '#0a0807', fontFamily: body }}>
      <Bg art={art} w={1080} h={1920} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, display: 'flex',
        background: 'linear-gradient(180deg, rgba(10,8,7,0.35) 0%, rgba(10,8,7,0.72) 40%, rgba(10,8,7,0.9) 100%)' }} />
      {/* 위 260px 은 스토리 앱이 덮는다 */}
      <div style={{ position: 'absolute', left: 84, right: 84, top: 280, display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontFamily: serif, fontSize: 30, letterSpacing: 10, color: glow }}>같은 생일, 다른 나라 방식</span>
        <span style={{ fontFamily: display, fontSize: 140, lineHeight: 1.08, color: TEXT, marginTop: 10, textShadow: `0 0 40px ${glow}55` }}>나라마다</span>
        <span style={{ fontFamily: display, fontSize: 140, lineHeight: 1.08, color: TEXT, textShadow: `0 0 40px ${glow}55` }}>다른 나</span>
      </div>
      <div style={{ position: 'absolute', left: 84, right: 84, bottom: 340, display: 'flex', flexDirection: 'column' }}>
        {l.rows.map((r) => (
          <div key={r.label} style={{ display: 'flex', alignItems: 'baseline', padding: '22px 0', borderBottom: `1.5px solid ${LINE}` }}>
            <span style={{ fontSize: 30, color: MUTED, width: 230 }}>{r.label}</span>
            <span style={{ fontSize: 50, fontWeight: 700, color: TEXT, marginRight: 20 }}>{r.value}</span>
            {r.sub ? <span style={{ fontSize: 28, color: MUTED }}>{r.sub}</span> : null}
          </div>
        ))}
        {l.zodiacTwist || l.cityLine ? (
          <div style={{ display: 'flex', flexDirection: 'column', marginTop: 34 }}>
            {l.cityLine ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline' }}>
                <span style={{ fontSize: 40, lineHeight: 1.4, color: TEXT, marginRight: 14 }}>{l.cityLine}</span>
                <span style={{ fontSize: 40, lineHeight: 1.4, color: glow }}>{`${d.twist!.count}글자 바뀜`}</span>
              </div>
            ) : null}
            {l.zodiacTwist ? <span style={{ fontSize: 36, color: glow, marginTop: 10 }}>{l.zodiacTwist}</span> : null}
          </div>
        ) : null}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 40, fontSize: 30, color: MUTED }}>
          <span>drinkplace.kr/saju/world</span>
        </div>
      </div>
    </div>
  );
}

function og({ d, c, art, display, body, serif }: WorldCardInput) {
  const glow = GLOW[c.element];
  const l = worldCardLines(d);
  return (
    <div style={{ display: 'flex', position: 'relative', width: 1200, height: 630, background: '#0a0807', fontFamily: body }}>
      <Bg art={art} w={1200} h={630} />
      <div style={{ position: 'absolute', left: 480, right: 0, top: 0, bottom: 0, display: 'flex',
        background: 'linear-gradient(90deg, rgba(10,8,7,0) 0%, rgba(10,8,7,0.7) 25%, rgba(10,8,7,0.86) 100%)' }} />
      <div style={{ position: 'absolute', left: 580, right: 56, top: 0, bottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <span style={{ fontFamily: serif, fontSize: 22, letterSpacing: 6, color: glow }}>같은 생일, 다른 나라 방식</span>
        <span style={{ fontFamily: display, fontSize: 76, lineHeight: 1.1, color: TEXT, marginTop: 4, textShadow: `0 0 30px ${glow}55` }}>나라마다 다른 나</span>
        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 16 }}>
          {l.rows.slice(0, 4).map((r) => (
            <div key={r.label} style={{ display: 'flex', alignItems: 'baseline', padding: '7px 0', borderBottom: `1px solid ${LINE}` }}>
              <span style={{ fontSize: 20, color: MUTED, width: 140 }}>{r.label}</span>
              <span style={{ fontSize: 30, fontWeight: 700, color: TEXT }}>{r.value}</span>
            </div>
          ))}
        </div>
        {l.cityLine ? <span style={{ fontSize: 22, color: glow, marginTop: 14 }}>{l.cityLine}</span> : null}
        <span style={{ fontSize: 18, color: MUTED, marginTop: 14 }}>drinkplace.kr</span>
      </div>
    </div>
  );
}
