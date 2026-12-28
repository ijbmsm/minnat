/**
 * 띠별 2027 카드 (1080×1350) — 스레드 게시물에 붙는 그림 (2026-12-27 플랜 6).
 * 바탕은 Higgsfield 로 그린 수묵 그림(public/saju/sumuk/tti-2027/<띠>.jpg, 아래 3분의 1 을 비워 그렸다)이고,
 * 그 빈 자리에 "2027 ○띠" 와 잘 풀리는 달·조심할 달을 얹는다 ("맞는 달" 은 무엇과 맞는지 읽히지 않았다 — 2026-12-27 사용자). 일주 카드(sumuk-card)와 같은 글자·색을 쓴다.
 * 예전에는 그림만 올렸다 — 피드에서는 그림이 먼저 보이는데 무슨 글인지 그림만으로는 알 수 없었다.
 */
import { SUMUK } from './sumuk-card';

export interface TtiCardInput {
  /** "쥐띠" */
  name: string;
  year: number;
  /** "4월 · 8월 · 2028년 1월" — 없으면 줄을 뺀다 */
  good: string;
  rough: string;
  art: string | null;
  logo: string | null;
  body: string;
  serif: string;
  /** 이름에 쓰는 글꼴 — 사이트 머리글과 같은 붓글씨(신라문화체). 못 받았으면 명조 */
  display: string;
}

export const ttiArtPath = (slug: string, year: number) => `/saju/sumuk/tti-${year}/${slug}.jpg`;

/** 명조 글꼴을 잘라 받을 글자 */
export function ttiSerifText(p: Pick<TtiCardInput, 'name' | 'year'>): string {
  return `${p.name}${p.year} · 붉은 양의 해년월`;
}
export function ttiBodyText(p: Pick<TtiCardInput, 'good' | 'rough'>): string {
  return `잘 풀리는 달 조심할 달${p.good}${p.rough} ·0123456789년월`;
}

export function renderTtiCard(p: TtiCardInput) {
  // 글자는 맨 아래 한 덩어리(이름 한 줄 + 달 한 줄)로 낮게 둔다 — 그림의 동물이 화면의 72% 까지 내려오는 장(용의 꼬리·닭의 발)이 있어,
  // 처음에 세 줄로 쌓았을 때는 소·용·말·닭의 발이 글자에 겹쳤다 (2026-12-27 채점 2회차 탈락)
  const row = { display: 'flex', alignItems: 'baseline' } as const;
  const label = { fontSize: 30, color: SUMUK.ink3, marginRight: 14 } as const;
  const value = { fontFamily: p.serif, fontSize: 40 } as const;
  return (
    <div style={{ display: 'flex', position: 'relative', width: 1080, height: 1350, background: SUMUK.paper, fontFamily: p.body, color: SUMUK.ink }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {p.art && <img src={p.art} width={1080} height={1350} style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1350 }} />}
      <div style={{ position: 'absolute', left: 84, right: 84, top: 80, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <span style={{ fontFamily: p.serif, fontSize: 34, color: SUMUK.seal }}>{p.year} · 붉은 양의 해</span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {p.logo && <img src={p.logo} width={98} height={100} style={{ width: 98, height: 100 }} />}
      </div>
      <div style={{ position: 'absolute', left: 84, right: 84, bottom: 80, display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontFamily: p.display, fontSize: 120, lineHeight: 1.1 }}>{p.name}</span>
        <div style={{ display: 'flex', alignItems: 'baseline', marginTop: 14 }}>
          {p.good && <div style={row}><span style={label}>잘 풀리는 달</span><span style={value}>{p.good}</span></div>}
          {p.rough && <div style={{ ...row, marginLeft: p.good ? 44 : 0 }}><span style={label}>조심할 달</span><span style={value}>{p.rough}</span></div>}
        </div>
      </div>
    </div>
  );
}

/** 열두 띠 한 장 (1080×1350) — 광고·게시물용. 누구나 자기 띠를 찾아보게 한 장에 모은다 (2026-12-28) */
export interface TtiAllInput {
  year: number;
  rows: Array<{ name: string; good: string; art: string | null }>;
  paper: string | null;
  logo: string | null;
  body: string; serif: string; display: string;
}

export const TTI_ALL_HEAD = '띠로 보는 열두 달';
export const TTI_ALL_TITLE = ['열두 띠', '잘 풀리는 달'];
// 띠와 달의 짝은 해마다 같다 — 그 사실을 그대로 말하고, 그해의 달은 생일로 본다는 데서 누를 이유를 만든다
export const TTI_ALL_FOOT = ['띠로 보면 해마다 같은 달이에요', '2027년 내 좋은 달은 생일을 넣어야 나와요'];

export function ttiAllText(p: Pick<TtiAllInput, 'year' | 'rows'>): string {
  return `${p.year}년월${TTI_ALL_HEAD}${TTI_ALL_TITLE.join('')}${TTI_ALL_FOOT.join('')}${p.rows.map(r => r.name + r.good).join('')} ·0123456789`;
}

export function renderTtiAllCard(p: TtiAllInput) {
  const W = 1080, PAD = 72, COLS = 3;
  const cellW = (W - PAD * 2) / COLS;
  return (
    <div style={{ display: 'flex', position: 'relative', width: W, height: 1350, background: SUMUK.paper, fontFamily: p.body, color: SUMUK.ink }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {p.paper && <img src={p.paper} width={W} height={1350} style={{ position: 'absolute', left: 0, top: 0, width: W, height: 1350, opacity: 0.6 }} />}
      <div style={{ position: 'absolute', left: PAD, right: PAD, top: 64, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontFamily: p.serif, fontSize: 32, color: SUMUK.seal }}>{TTI_ALL_HEAD}</span>
          <span style={{ fontFamily: p.display, fontSize: 92, lineHeight: 1.12, marginTop: 14 }}>{TTI_ALL_TITLE[0]}</span>
          <span style={{ fontFamily: p.display, fontSize: 92, lineHeight: 1.12 }}>{TTI_ALL_TITLE[1]}</span>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {p.logo && <img src={p.logo} width={88} height={90} style={{ width: 88, height: 90 }} />}
      </div>
      <div style={{ position: 'absolute', left: PAD, top: 348, width: W - PAD * 2, display: 'flex', flexWrap: 'wrap', borderTop: `2px solid ${SUMUK.ink}` }}>
        {p.rows.map((r, i) => (
          <div key={r.name} style={{ width: cellW, height: 196, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', borderBottom: i >= p.rows.length - COLS ? `2px solid ${SUMUK.ink}` : `1px solid ${SUMUK.rule}`, borderRight: i % COLS < COLS - 1 ? `1px solid ${SUMUK.rule}` : 'none' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {r.art && <img src={r.art} width={98} height={98} style={{ width: 98, height: 98 }} />}
            <span style={{ fontFamily: p.serif, fontSize: 30, fontWeight: 700, marginTop: 2 }}>{r.name}</span>
            <span style={{ fontFamily: p.serif, fontSize: 29, color: SUMUK.ink, marginTop: 0 }}>{r.good}</span>
          </div>
        ))}
      </div>
      <div style={{ position: 'absolute', left: PAD, right: PAD, bottom: 52, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <span style={{ fontFamily: p.serif, fontSize: 32, color: SUMUK.ink2 }}>{TTI_ALL_FOOT[0]}</span>
        <span style={{ fontFamily: p.serif, fontSize: 44, fontWeight: 700, marginTop: 8 }}>{TTI_ALL_FOOT[1]}</span>
      </div>
    </div>
  );
}

/** 2027 새해 운세 광고 그림 (1080×1350) — 붉은 양의 해 그림 위에 상품 이름과 무엇이 나오는지를 얹는다 (2026-12-28) */
export interface NewYearAdInput { art: string | null; logo: string | null; body: string; serif: string; display: string }
export const NY_AD = {
  kicker: '丁未年 · 붉은 양의 해',
  title: '2027 새해 운세',
  lead: '생일을 넣으면 카드 석 장이 나와요',
  items: [['첫째 장', '키워드 · 총운'], ['둘째 장', '좋은 달 · 조심할 달'], ['셋째 장', '일 · 돈 · 연애']] as const,
};
export function nyAdText(): string {
  return `${NY_AD.kicker}${NY_AD.title}${NY_AD.lead}${NY_AD.items.flat().join('')} ·0123456789`;
}
export function renderNewYearAd(p: NewYearAdInput) {
  const W = 1080, PAD = 76;
  return (
    <div style={{ display: 'flex', position: 'relative', width: W, height: 1350, background: SUMUK.paper, fontFamily: p.body, color: SUMUK.ink }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {p.art && <img src={p.art} width={W} height={1350} style={{ position: 'absolute', left: 0, top: 0, width: W, height: 1350 }} />}
      <div style={{ position: 'absolute', left: PAD, right: PAD, top: 66, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontFamily: p.serif, fontSize: 34, color: SUMUK.seal, letterSpacing: 2 }}>{NY_AD.kicker}</span>
          <span style={{ fontFamily: p.display, fontSize: 124, lineHeight: 1.05, marginTop: 14 }}>{NY_AD.title}</span>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {p.logo && <img src={p.logo} width={88} height={90} style={{ width: 88, height: 90 }} />}
      </div>
      <div style={{ position: 'absolute', left: PAD, right: PAD, bottom: 70, display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontFamily: p.serif, fontSize: 42, fontWeight: 700, color: SUMUK.ink }}>{NY_AD.lead}</span>
        <div style={{ display: 'flex', marginTop: 18, borderTop: `2px solid ${SUMUK.ink}`, borderBottom: `2px solid ${SUMUK.ink}` }}>
          {NY_AD.items.map(([a, b], i) => (
            <div key={a} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '22px 0 24px', borderRight: i < 2 ? `1px solid ${SUMUK.rule}` : 'none' }}>
              <span style={{ fontFamily: p.serif, fontSize: 26, color: SUMUK.seal }}>{a}</span>
              <span style={{ fontFamily: p.serif, fontSize: 32, fontWeight: 700, marginTop: 8 }}>{b}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

