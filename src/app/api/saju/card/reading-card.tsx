/**
 * "내 풀이" 카드 — 풀이 한 편의 총평 제목·첫 문단·나머지 섹션 제목을 먹물 그림 위에 얹는다 (2026-12-22).
 * 일주 카드(og/art-card.tsx)와 같은 바탕 그림·글꼴을 쓴다. 생년월일·이름은 들어가지 않는다.
 */
import type { IljuCard } from '@/lib/saju/ilju';
import type { ReadingCardFmt, ReadingCardText } from '@/lib/saju/reading-share';
import { Words, headlineSize } from './text-blocks';

const TEXT = '#f6efe2';
const MUTED = 'rgba(246,239,226,0.66)';
const HAIR = 'rgba(246,239,226,0.22)';
const GOLD = '#d8b46a';
const GLOW: Record<string, string> = {
  목: '#8fe0a6', 화: '#ff9152', 토: '#f2c46b', 금: '#e6ecf5', 수: '#7fb0ff',
};

export interface ReadingCardInput {
  c: IljuCard;
  typeLabel: string;
  text: ReadingCardText;
  fmt: ReadingCardFmt;
  art: string | null;
  serif: string;
  body: string;
}

/** 카드에 쓰이는 글자 — 글꼴을 이만큼만 잘라 받는다 */
export function readingCardSerifText(p: Pick<ReadingCardInput, 'c' | 'typeLabel' | 'text'>): string {
  return `${p.c.hanja}${p.c.pillar}${p.c.nickname} 일주·${p.typeLabel}${p.text.headline}${p.text.more.map((m) => m.title).join('')}0123456789`;
}
export function readingCardBodyText(p: Pick<ReadingCardInput, 'c' | 'text'>): string {
  return `${p.c.nickname}${p.text.lead}${p.text.more.map((m) => m.label).join('')}drinkplace.kr/saju 내 사주도 무료로 보기 …·`;
}

/** satori 는 넘치면 자식을 줄여 겹치게 그린다 — 세로 줄의 자식은 줄지 않게 */
const NO_SHRINK = { flexShrink: 0 } as const;

function Bg({ art, w, h }: { art: string | null; w: number; h: number }) {
  const tall = h > 1350 && w === 1080;
  const iw = tall ? Math.round((1080 * h) / 1350) : w;
  return (
    <>
      {art
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={art} width={iw} height={h} style={{ position: 'absolute', left: Math.round((w - iw) / 2), top: 0, width: iw, height: h }} />
        : <div style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, background: '#0a0807' }} />}
      {/* 글이 많은 카드라 그림을 한 겹 눌러 글자를 읽히게 한다 */}
      <div style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, background: 'linear-gradient(180deg, rgba(10,8,7,0.62) 0%, rgba(10,8,7,0.78) 45%, rgba(10,8,7,0.9) 100%)' }} />
    </>
  );
}

export function renderReadingCard(p: ReadingCardInput) {
  return p.fmt === 'og' ? og(p) : tall(p);
}

function tall({ c, typeLabel, text, fmt, art, serif, body }: ReadingCardInput) {
  const glow = GLOW[c.element] ?? GOLD;
  const isTall = fmt === 'tall';
  const h = isTall ? 1920 : 1350;
  // 스토리 화면은 위(프로필)·아래(답장 칸)를 앱이 덮는다
  const top = isTall ? 250 : 84;
  const bottom = isTall ? 300 : 80;
  const headSize = headlineSize(text.headline.length, isTall ? 88 : 78);
  return (
    <div style={{ display: 'flex', position: 'relative', width: 1080, height: h, background: '#0a0807', fontFamily: body, color: TEXT }}>
      <Bg art={art} w={1080} h={h} />
      <div style={{ position: 'absolute', left: 84, right: 84, top, bottom, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontFamily: serif, ...NO_SHRINK }}>
          <span style={{ fontSize: 30, letterSpacing: 6, color: glow }}>{`${c.hanja} · ${c.pillar} 일주 · ${c.nickname}`}</span>
        </div>
        <span style={{ fontFamily: serif, fontSize: 30, color: GOLD, marginTop: isTall ? 54 : 40, ...NO_SHRINK }}>{typeLabel}</span>
        <span style={{ fontFamily: serif, fontSize: headSize, lineHeight: 1.28, marginTop: 14, wordBreak: 'keep-all', textWrap: 'balance', ...NO_SHRINK }}>{text.headline}</span>
        {text.lead && (
          <Words text={text.lead} size={isTall ? 40 : 35} lineHeight={1.62} color="rgba(246,239,226,0.86)" style={{ marginTop: isTall ? 38 : 28, ...NO_SHRINK }} />
        )}
        {text.more.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', marginTop: isTall ? 64 : 42, borderTop: `1.5px solid ${HAIR}`, ...NO_SHRINK }}>
            {text.more.map((m, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'baseline', padding: isTall ? '22px 0' : '17px 0', borderBottom: `1.5px solid ${HAIR}` }}>
                <span style={{ width: 170, flexShrink: 0, fontSize: isTall ? 28 : 25, color: glow }}>{m.label}</span>
                <span style={{ fontFamily: serif, fontSize: isTall ? 36 : 32, lineHeight: 1.35, wordBreak: 'keep-all' }}>{m.title}</span>
              </div>
            ))}
          </div>
        )}
        <div style={{ display: 'flex', flexGrow: 1 }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: isTall ? 32 : 26, color: MUTED, ...NO_SHRINK }}>
          <span>내 사주도 무료로 보기</span>
          <span style={{ color: TEXT }}>drinkplace.kr/saju</span>
        </div>
      </div>
    </div>
  );
}

function og({ c, typeLabel, text, art, serif, body }: ReadingCardInput) {
  const glow = GLOW[c.element] ?? GOLD;
  const headSize = headlineSize(text.headline.length, 64);
  return (
    <div style={{ display: 'flex', position: 'relative', width: 1200, height: 630, background: '#0a0807', fontFamily: body, color: TEXT }}>
      <Bg art={art} w={1200} h={630} />
      <div style={{ position: 'absolute', left: 72, right: 72, top: 60, bottom: 54, display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontFamily: serif, fontSize: 26, letterSpacing: 5, color: glow, ...NO_SHRINK }}>{`${c.hanja} · ${c.pillar} 일주 · ${typeLabel}`}</span>
        <span style={{ fontFamily: serif, fontSize: headSize, lineHeight: 1.25, marginTop: 22, wordBreak: 'keep-all', textWrap: 'balance', ...NO_SHRINK }}>{text.headline}</span>
        {text.lead && (
          <Words text={text.lead} size={30} lineHeight={1.55} color="rgba(246,239,226,0.86)" style={{ marginTop: 20, ...NO_SHRINK }} />
        )}
        <div style={{ display: 'flex', flexGrow: 1 }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 22, color: MUTED }}>
          <span>{`${c.nickname} · 내 사주도 무료로 보기`}</span>
          <span style={{ color: TEXT }}>drinkplace.kr/saju</span>
        </div>
      </div>
    </div>
  );
}
