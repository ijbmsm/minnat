/**
 * "너와 나" 미리보기 카드 (1200×630) — 카톡·링크로 받은 사람이 처음 보는 그림.
 *
 * 보낸 사람의 일주 동물과 이름만 싣고, 케미 % 는 가린다. 받은 사람이 눌러서 생일을 넣어야 보인다.
 * 생년월일은 받지 않는다. 문구는 이름 말고 전부 서버가 정한다.
 */
import type { IljuCard } from '@/lib/saju/ilju';

const BRIGHT: Record<string, string> = {
  목: '#6ee7a0', 화: '#ff8a7a', 토: '#ffd166', 금: '#ece7dd', 수: '#7cc0ff',
};
const DEEP: Record<string, string> = {
  목: '#123d2a', 화: '#4a1712', 토: '#47350c', 금: '#34312c', 수: '#0f2c4a',
};
const CREAM = '#fbf5e6';
const MUTED = '#a89c84';
const BG = '#120e0a';

export interface VsCardInput {
  c: IljuCard;
  /** 보낸 사람 이름 (정리된 것, 없으면 '') */
  name: string;
  animal: string | null;
  display: string;
  body: string;
}

/** 본문 글꼴 서브셋에 넣을 글자 */
export function vsCardText(c: IljuCard, name: string): string {
  return [name, c.pillar, c.hanja, c.nickname, '님이랑 너 나랑 케미 일주 · %? drinkplace.kr'].join('');
}

export function renderVsCard({ c, name, animal, display, body }: VsCardInput) {
  const col = BRIGHT[c.element];
  const who = name ? `${name}님이랑 너` : '나랑 너';
  return (
    <div style={{
      display: 'flex', width: '100%', height: '100%', alignItems: 'center',
      background: `radial-gradient(ellipse at 20% 50%, ${DEEP[c.element]} 0%, ${BG} 58%)`,
      fontFamily: body, color: CREAM, padding: '0 72px 0 64px',
    }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          width: 340, height: 340, borderRadius: 340,
          background: `radial-gradient(circle at 50% 40%, ${DEEP[c.element]} 0%, ${BG} 78%)`,
          border: `5px solid ${col}`,
        }}>
          {animal
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={animal} width={224} height={224} alt="" />
            : <span style={{ fontSize: 150, color: col }}>{c.branch}</span>}
        </div>
        <span style={{ fontFamily: display, fontSize: c.nickname.length > 4 ? 52 : 62, color: col, marginTop: 22, whiteSpace: 'nowrap' }}>{c.nickname}</span>
        <span style={{ fontSize: 26, color: MUTED, marginTop: 4 }}>{c.pillar} 일주</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, marginLeft: 64 }}>
        <span style={{ fontSize: name.length > 6 ? 46 : 54, fontWeight: 700, lineHeight: 1.2, whiteSpace: 'nowrap' }}>{who}</span>
        <div style={{ display: 'flex', alignItems: 'flex-end', marginTop: 26 }}>
          <span style={{ fontFamily: display, fontSize: 120, color: col, lineHeight: 1 }}>케미</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', marginTop: 26 }}>
          {[0, 1].map((i) => (
            <div key={i} style={{
              display: 'flex', width: 120, height: 150, marginRight: 14, borderRadius: 18,
              background: 'linear-gradient(135deg, #ffffff26 0%, #ffffff0d 55%, #ffffff1f 100%)',
              border: '2px solid #ffffff2e', alignItems: 'center', justifyContent: 'center',
            }}>
              <span style={{ fontSize: 80, fontWeight: 700, color: '#ffffff40' }}>?</span>
            </div>
          ))}
          <span style={{ fontSize: 120, fontWeight: 700, color: CREAM, lineHeight: 1, marginLeft: 6 }}>%</span>
        </div>
        <span style={{ fontSize: 24, color: '#6f6657', marginTop: 30 }}>drinkplace.kr</span>
      </div>
    </div>
  );
}
