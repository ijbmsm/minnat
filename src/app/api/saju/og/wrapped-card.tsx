/**
 * 2027 Wrapped 카드 3장 — 먹물 일주 그림 위에 얹는다.
 *   n=1 내 2027 키워드 · n=2 좋은 달·조심할 달 · n=3 일·돈·연애
 * fmt=og 1200×630 (링크 미리보기) · fmt=story 1080×1350 (저장·스토리).
 * 문구는 전부 wrapped.ts 표에서 나온다. 링크로 받은 건 숫자 코드뿐이다.
 */
import type { IljuCard } from '@/lib/saju/ilju';
import {
  WRAPPED_DOMAIN_LABEL, WRAPPED_DOMAIN_TONE, WRAPPED_DOMAIN_ORDER, wrappedLines, type WrappedData,
} from '@/lib/saju/wrapped';

const GLOW: Record<string, string> = {
  목: '#8fe0a6', 화: '#ff9152', 토: '#f2c46b', 금: '#e6ecf5', 수: '#7fb0ff',
};
const TEXT = '#f6efe2';
const MUTED = 'rgba(246,239,226,0.62)';
const LINE = 'rgba(246,239,226,0.22)';

export interface WrappedCardInput {
  w: WrappedData;
  c: IljuCard;
  n: 1 | 2 | 3;
  fmt: 'og' | 'story';
  art: string | null;
  display: string;
  body: string;
  serif: string;
}

/** 본문 글꼴 서브셋 */
export function wrappedCardText(w: WrappedData): string {
  const l = wrappedLines(w);
  return [
    l.phrase, l.toneWord, l.monthsNote, '내 키워드 총운 좋은 달 조심할 달 분야별 이 가장 좋아요 월 · / drinkplace.kr 0123456789',
    ...Object.values(WRAPPED_DOMAIN_TONE),
  ].join(' ');
}
/** 명조·붓글씨 서브셋 */
export function wrappedSerifText(w: WrappedData, c: IljuCard): string {
  const l = wrappedLines(w);
  return `${l.kicker} 丁未 ${c.nickname} ${l.keyword} ${Object.values(WRAPPED_DOMAIN_LABEL).join('')} 0123456789월·/`;
}

export function renderWrappedCard(p: WrappedCardInput) {
  const { fmt, art } = p;
  const W = fmt === 'story' ? 1080 : 1200;
  const H = fmt === 'story' ? 1350 : 630;
  const story = fmt === 'story';
  return (
    <div style={{ display: 'flex', position: 'relative', width: W, height: H, background: '#0a0807', fontFamily: p.body }}>
      {art
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={art} width={W} height={H} alt="" style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }} />
        : null}
      {story
        ? <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 900, display: 'flex',
            background: 'linear-gradient(180deg, rgba(10,8,7,0) 0%, rgba(10,8,7,0.78) 45%, rgba(10,8,7,0.92) 100%)' }} />
        : <div style={{ position: 'absolute', left: 520, right: 0, top: 0, bottom: 0, display: 'flex',
            background: 'linear-gradient(90deg, rgba(10,8,7,0) 0%, rgba(10,8,7,0.6) 30%, rgba(10,8,7,0.74) 100%)' }} />}
      <Header {...p} />
      <div style={story
        ? { position: 'absolute', left: 84, right: 84, bottom: 84, display: 'flex', flexDirection: 'column' }
        : { position: 'absolute', left: 600, right: 56, top: 92, bottom: 40, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        {p.n === 1 ? <Keyword {...p} /> : p.n === 2 ? <Months {...p} /> : <Domains {...p} />}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: story ? 48 : 22, fontSize: story ? 24 : 18, color: MUTED }}>
          <span>drinkplace.kr</span>
        </div>
      </div>
    </div>
  );
}

function Header({ w, c, n, fmt, serif }: WrappedCardInput) {
  const story = fmt === 'story';
  const glow = GLOW[c.element];
  return (
    <div style={{
      position: 'absolute', left: story ? 84 : 600, right: story ? 84 : 56, top: story ? 78 : 44,
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontFamily: serif,
    }}>
      <span style={{ fontSize: story ? 30 : 22, letterSpacing: story ? 8 : 5, color: glow }}>{`${w.year} 丁未 · ${c.nickname}`}</span>
      <span style={{ fontSize: story ? 26 : 20, color: MUTED }}>{`${n}/3`}</span>
    </div>
  );
}

function Label({ children, fmt }: { children: string; fmt: 'og' | 'story' }) {
  return <span style={{ fontSize: fmt === 'story' ? 32 : 22, color: MUTED }}>{children}</span>;
}

function Keyword({ w, c, fmt, display }: WrappedCardInput) {
  const story = fmt === 'story';
  const l = wrappedLines(w);
  const glow = GLOW[c.element];
  const big = (story ? 190 : 120) * (l.keyword.length > 4 ? 0.8 : 1);
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <Label fmt={fmt}>내 2027 키워드</Label>
      <span style={{ fontFamily: display, fontSize: big, lineHeight: 1.1, color: TEXT, marginTop: story ? 10 : 4, whiteSpace: 'nowrap', textShadow: `0 0 36px ${glow}66` }}>{l.keyword}</span>
      <span style={{ fontSize: story ? 44 : 30, lineHeight: 1.45, color: TEXT, marginTop: story ? 18 : 10, wordBreak: 'keep-all' }}>{l.phrase}</span>
      <div style={{ display: 'flex', alignItems: 'baseline', marginTop: story ? 40 : 22, paddingTop: story ? 26 : 16, borderTop: `1.5px solid ${LINE}` }}>
        <span style={{ fontSize: story ? 30 : 22, color: MUTED, marginRight: 14 }}>총운</span>
        <span style={{ fontSize: story ? 64 : 44, fontWeight: 700, color: glow, marginRight: 18 }}>{String(w.score)}</span>
        <span style={{ fontSize: story ? 36 : 26, color: TEXT }}>{l.toneWord}</span>
      </div>
    </div>
  );
}

function Months({ w, c, fmt, display }: WrappedCardInput) {
  const story = fmt === 'story';
  const l = wrappedLines(w);
  const glow = GLOW[c.element];
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <Label fmt={fmt}>2027 좋은 달</Label>
      <span style={{ fontFamily: display, fontSize: story ? 168 : 108, lineHeight: 1.1, color: TEXT, marginTop: story ? 10 : 4, whiteSpace: 'nowrap', textShadow: `0 0 36px ${glow}66` }}>{l.bestLine}</span>
      <div style={{ display: 'flex', alignItems: 'baseline', marginTop: story ? 34 : 18, paddingTop: story ? 26 : 16, borderTop: `1.5px solid ${LINE}` }}>
        <span style={{ fontSize: story ? 32 : 22, color: MUTED, marginRight: 16 }}>조심할 달</span>
        <span style={{ fontSize: story ? 60 : 40, fontWeight: 700, color: TEXT }}>{l.worstLine}</span>
      </div>
      <span style={{ fontSize: story ? 38 : 26, lineHeight: 1.45, color: TEXT, marginTop: story ? 22 : 12, wordBreak: 'keep-all' }}>{l.monthsNote}</span>
    </div>
  );
}

function Domains({ w, c, fmt, serif }: WrappedCardInput) {
  const story = fmt === 'story';
  const glow = GLOW[c.element];
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <Label fmt={fmt}>2027 분야별</Label>
      {WRAPPED_DOMAIN_ORDER.map((d, i) => {
        const x = w.domains[d];
        const good = x.tone === '대길' || x.tone === '길';
        return (
          <div key={d} style={{
            display: 'flex', alignItems: 'baseline', marginTop: i === 0 ? (story ? 22 : 12) : 0,
            padding: story ? '26px 0' : '14px 0', borderBottom: `1.5px solid ${LINE}`,
          }}>
            <span style={{ fontFamily: serif, fontSize: story ? 58 : 40, color: TEXT, width: story ? 190 : 130 }}>{WRAPPED_DOMAIN_LABEL[d]}</span>
            <span style={{ fontSize: story ? 46 : 32, fontWeight: 700, color: good ? glow : TEXT, width: story ? 300 : 170 }}>{WRAPPED_DOMAIN_TONE[x.tone]}</span>
            <span style={{ fontSize: story ? 34 : 24, color: MUTED }}>{`${x.month}월이 가장 좋아요`}</span>
          </div>
        );
      })}
    </div>
  );
}
