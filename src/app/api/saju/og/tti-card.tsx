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
