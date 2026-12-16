/**
 * 단톡방 궁합 미리보기 (1200×630) — 단톡방에 링크를 던졌을 때 보이는 그림.
 *
 * 먹물 일주 카드와 같은 결: 방장의 먹물 그림을 옅게 깔고, 들어온 사람마다 자기 먹물 그림을 동그랗게 잘라 보여준다.
 * 누가 제일 잘 맞는지·술값은 가린다.
 */
import type { IljuCard } from '@/lib/saju/ilju';

/** art-card 와 같은 오행 빛 */
const GLOW: Record<string, string> = {
  목: '#8fe0a6', 화: '#ff9152', 토: '#f2c46b', 금: '#e6ecf5', 수: '#7fb0ff',
};
const TEXT = '#f6efe2';
const MUTED = 'rgba(246,239,226,0.62)';
const BG = '#0a0807';

export interface GroupCardInput {
  title: string;
  cards: IljuCard[];
  /** cycleNo → 먹물 그림 data URI */
  arts: Record<number, string | null>;
  display: string;
  body: string;
  serif: string;
}

export function groupCardText(title: string): string {
  return `${title} 명 들어왔어요 제일 잘 맞는 둘 오늘 술값 ? drinkplace.kr 0123456789`;
}
export function groupSerifText(title: string, cards: IljuCard[]): string {
  return [title, '케미', ...cards.map((c) => c.nickname)].join('');
}

function Hidden({ w }: { w: number }) {
  return (
    <div style={{
      display: 'flex', width: w, height: 58, borderRadius: 12, marginLeft: 14,
      background: 'linear-gradient(135deg, #ffffff2e 0%, #ffffff0f 55%, #ffffff24 100%)',
      border: '2px solid #ffffff38', alignItems: 'center', justifyContent: 'center',
    }}>
      <span style={{ fontSize: 34, fontWeight: 700, color: '#ffffff55' }}>?</span>
    </div>
  );
}

export function renderGroupCard({ title, cards, arts, display, body, serif }: GroupCardInput) {
  const n = cards.length;
  const size = n <= 4 ? 150 : n <= 6 ? 128 : 112;
  const lead = cards[0];
  const bg = lead ? arts[lead.cycleNo] : null;
  const glow = GLOW[lead?.element ?? '토'];
  return (
    <div style={{ display: 'flex', position: 'relative', width: 1200, height: 630, background: BG, fontFamily: body, color: TEXT }}>
      {bg
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={bg} width={1200} height={630} alt="" style={{ position: 'absolute', left: 0, top: 0, width: 1200, height: 630, opacity: 0.45 }} />
        : null}
      <div style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, display: 'flex', flexDirection: 'column', padding: '52px 64px 40px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-end' }}>
          <span style={{ fontFamily: display, fontSize: title.length > 7 ? 66 : 80, color: TEXT, lineHeight: 1, whiteSpace: 'nowrap', textShadow: `0 0 28px ${glow}66` }}>{`${title} 케미`}</span>
          <span style={{ fontSize: 30, color: MUTED, marginLeft: 22, marginBottom: 6 }}>{`${n}명 들어왔어요`}</span>
        </div>

        <div style={{ display: 'flex', marginTop: 40, alignItems: 'flex-start' }}>
          {cards.map((c, i) => {
            const art = arts[c.cycleNo];
            // 먹물 그림의 무늬는 왼쪽(대략 x 330, y 315)에 몰려 있어서 거기를 1.8배로 당겨 자른다
            const h = Math.round(size * 1.8);
            const w = Math.round((h * 1200) / 630);
            const left = -Math.round((330 * h) / 630 - size / 2);
            const top = -Math.round((315 * h) / 630 - size / 2);
            return (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: size + 18 }}>
                <div style={{
                  display: 'flex', position: 'relative', overflow: 'hidden',
                  width: size, height: size, borderRadius: size, background: BG,
                  border: `3px solid ${GLOW[c.element]}`, boxShadow: `0 0 22px ${GLOW[c.element]}44`,
                }}>
                  {art
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={art} width={w} height={h} alt="" style={{ position: 'absolute', top, left, width: w, height: h }} />
                    : <span style={{ fontFamily: serif, fontSize: Math.round(size * 0.4), color: GLOW[c.element], margin: 'auto' }}>{c.hanja}</span>}
                </div>
                <span style={{ fontFamily: serif, fontSize: size > 120 ? 24 : 20, color: GLOW[c.element], marginTop: 12, whiteSpace: 'nowrap' }}>{c.nickname}</span>
              </div>
            );
          })}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 'auto' }}>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <span style={{ fontSize: 34, fontWeight: 700, width: 290 }}>제일 잘 맞는 둘</span>
            <Hidden w={150} /><Hidden w={150} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', marginTop: 14 }}>
            <span style={{ fontSize: 34, fontWeight: 700, width: 290 }}>오늘 술값</span>
            <Hidden w={150} />
            <span style={{ fontSize: 22, color: MUTED, marginLeft: 'auto' }}>drinkplace.kr</span>
          </div>
        </div>
      </div>
    </div>
  );
}
