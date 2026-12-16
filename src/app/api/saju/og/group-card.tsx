/**
 * 단톡방 궁합 미리보기 (1200×630) — 단톡방에 링크를 던졌을 때 보이는 그림.
 * 들어온 사람의 일주 동물만 보이고, 누가 제일 잘 맞는지·술값은 가린다.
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

export interface GroupCardInput {
  title: string;
  cards: IljuCard[];
  /** branch → data URI */
  animals: Record<string, string | null>;
  display: string;
  body: string;
}

export function groupCardText(title: string, cards: IljuCard[]): string {
  return [title, ...cards.map((c) => c.nickname), '케미 명 들어왔어요 제일 잘 맞는 둘 오늘 술값 ? drinkplace.kr 0123456789'].join('');
}

function Hidden({ w }: { w: number }) {
  return (
    <div style={{
      display: 'flex', width: w, height: 58, borderRadius: 12, marginLeft: 14,
      background: 'linear-gradient(135deg, #ffffff26 0%, #ffffff0d 55%, #ffffff1f 100%)',
      border: '2px solid #ffffff2e', alignItems: 'center', justifyContent: 'center',
    }}>
      <span style={{ fontSize: 34, fontWeight: 700, color: '#ffffff40' }}>?</span>
    </div>
  );
}

export function renderGroupCard({ title, cards, animals, display, body }: GroupCardInput) {
  const n = cards.length;
  const size = n <= 4 ? 150 : n <= 6 ? 128 : 112;
  const lead = cards[0]?.element ?? '토';
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', width: '100%', height: '100%',
      background: `radial-gradient(ellipse at 50% 0%, ${DEEP[lead]} 0%, ${BG} 62%)`,
      fontFamily: body, color: CREAM, padding: '52px 64px 40px',
    }}>
      <div style={{ display: 'flex', alignItems: 'flex-end' }}>
        <span style={{ fontFamily: display, fontSize: title.length > 7 ? 64 : 78, color: BRIGHT[lead], lineHeight: 1, whiteSpace: 'nowrap' }}>{title} 케미</span>
        <span style={{ fontSize: 30, color: MUTED, marginLeft: 22, marginBottom: 6 }}>{n}명 들어왔어요</span>
      </div>

      <div style={{ display: 'flex', marginTop: 40, alignItems: 'flex-start' }}>
        {cards.map((c, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: size + 18 }}>
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            width: size, height: size, borderRadius: size,
            background: `radial-gradient(circle at 50% 40%, ${DEEP[c.element]} 0%, ${BG} 80%)`,
            border: `4px solid ${BRIGHT[c.element]}`,
          }}>
            {animals[c.branch]
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={animals[c.branch]!} width={Math.round(size * 0.66)} height={Math.round(size * 0.66)} alt="" />
              : <span style={{ fontSize: Math.round(size * 0.45), color: BRIGHT[c.element] }}>{c.branch}</span>}
          </div>
          <span style={{ fontSize: size > 120 ? 24 : 20, color: MUTED, marginTop: 12, whiteSpace: 'nowrap' }}>{c.nickname}</span>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', marginTop: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <span style={{ fontSize: 34, fontWeight: 700, width: 290 }}>제일 잘 맞는 둘</span>
          <Hidden w={150} /><Hidden w={150} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', marginTop: 14 }}>
          <span style={{ fontSize: 34, fontWeight: 700, width: 290 }}>오늘 술값</span>
          <Hidden w={150} />
          <span style={{ fontSize: 24, color: '#6f6657', marginLeft: 'auto' }}>drinkplace.kr</span>
        </div>
      </div>
    </div>
  );
}
