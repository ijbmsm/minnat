/**
 * "너와 나" 미리보기 카드 (1200×630) — 카톡·링크로 받은 사람이 처음 보는 그림.
 *
 * 보낸 사람의 먹물 일주 카드(art-card 의 ink 바탕)를 그대로 깔고, 오른쪽에 "OO님이랑 너 / 케미 ??%".
 * 케미 % 는 가린다. 받은 사람이 눌러서 생일을 넣어야 보인다. 문구는 이름 말고 전부 서버가 정한다.
 */
import type { IljuCard } from '@/lib/saju/ilju';

/** art-card 와 같은 오행 빛 (먹물 카드 위 글자) */
const GLOW: Record<string, string> = {
  목: '#8fe0a6', 화: '#ff9152', 토: '#f2c46b', 금: '#e6ecf5', 수: '#7fb0ff',
};
const TEXT = '#f6efe2';
const MUTED = 'rgba(246,239,226,0.62)';

export interface VsCardInput {
  c: IljuCard;
  /** 보낸 사람 이름 (정리된 것, 없으면 '') */
  name: string;
  /** 먹물 바탕 그림 data URI (없으면 단색) */
  art: string | null;
  display: string;
  body: string;
  serif: string;
}

/** 본문 글꼴 서브셋에 넣을 글자 */
export function vsCardText(name: string): string {
  return `${name}님이랑 너 나랑 ?% drinkplace.kr`;
}
/** 명조 서브셋 */
export function vsSerifText(c: IljuCard): string {
  return `${c.hanja}${c.pillar}${c.nickname} 일주·`;
}

export function renderVsCard({ c, name, art, display, body, serif }: VsCardInput) {
  const glow = GLOW[c.element];
  const who = name ? `${name}님이랑 너` : '나랑 너';
  return (
    <div style={{ display: 'flex', position: 'relative', width: 1200, height: 630, background: '#0a0807', fontFamily: body }}>
      {art
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={art} width={1200} height={630} alt="" style={{ position: 'absolute', left: 0, top: 0, width: 1200, height: 630 }} />
        : <div style={{ position: 'absolute', left: 0, top: 0, width: 1200, height: 630, background: '#0a0807' }} />}
      <div style={{ position: 'absolute', left: 640, right: 56, top: 0, bottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <span style={{ fontFamily: serif, fontSize: 26, letterSpacing: 6, color: glow, whiteSpace: 'nowrap' }}>{`${c.hanja} · ${c.nickname}`}</span>
        <span style={{ fontSize: who.length > 8 ? 52 : 62, fontWeight: 700, lineHeight: 1.2, color: TEXT, marginTop: 14, whiteSpace: 'nowrap' }}>{who}</span>
        <div style={{ display: 'flex', alignItems: 'center', marginTop: 18 }}>
          <span style={{ fontFamily: display, fontSize: 112, lineHeight: 1, color: TEXT, marginRight: 22, textShadow: `0 0 30px ${glow}55` }}>케미</span>
          {[0, 1].map((i) => (
            <div key={i} style={{
              display: 'flex', width: 82, height: 108, marginRight: 10, borderRadius: 14,
              background: 'linear-gradient(135deg, #ffffff2e 0%, #ffffff0f 55%, #ffffff24 100%)',
              border: '2px solid #ffffff38', alignItems: 'center', justifyContent: 'center',
            }}>
              <span style={{ fontSize: 58, fontWeight: 700, color: '#ffffff55' }}>?</span>
            </div>
          ))}
          <span style={{ fontSize: 78, fontWeight: 700, color: TEXT, lineHeight: 1, marginLeft: 4 }}>%</span>
        </div>
        <span style={{ fontSize: 20, color: MUTED, marginTop: 34 }}>drinkplace.kr</span>
      </div>
    </div>
  );
}
