/**
 * "내 풀이" 카드 — 풀이 한 편의 총평 제목·첫 문단·나머지 섹션 제목 (2026-12-22, 한지 디자인 2026-12-23).
 * 한지 바탕에 일간 오행 색 띠 동물, 오른쪽 위 로고. 일주 카드(og/sumuk-card.tsx)와 같은 바탕·색·그림을 쓴다.
 * 생년월일·이름은 들어가지 않는다. 주소 글자는 넣지 않는다(로고만).
 */
import type { IljuCard } from '@/lib/saju/ilju';
import type { ReadingCardFmt, ReadingCardText } from '@/lib/saju/reading-share';
import { Paper, SUMUK, SUMUK_EL, type SumukAssets } from '@/app/api/saju/og/sumuk-card';
import { Words, headlineSize } from './text-blocks';

export interface ReadingCardInput {
  c: IljuCard;
  typeLabel: string;
  text: ReadingCardText;
  fmt: ReadingCardFmt;
  assets: SumukAssets;
  serif: string;
  body: string;
}

/** 카드에 쓰이는 글자 — 글꼴을 이만큼만 잘라 받는다 */
export function readingCardSerifText(p: Pick<ReadingCardInput, 'c' | 'typeLabel' | 'text'>): string {
  return `${p.c.hanja}${p.c.pillar}${p.c.nickname} 일주·${p.typeLabel}${p.text.headline}${p.text.more.map((m) => m.title).join('')}0123456789`;
}
export function readingCardBodyText(p: Pick<ReadingCardInput, 'c' | 'text'>): string {
  return `${p.c.nickname}${p.text.lead}${p.text.more.map((m) => m.label).join('')} …·`;
}

/** satori 는 넘치면 자식을 줄여 겹치게 그린다 — 세로 줄의 자식은 줄지 않게 */
const NO_SHRINK = { flexShrink: 0 } as const;

export function renderReadingCard(p: ReadingCardInput) {
  return p.fmt === 'og' ? og(p) : tall(p);
}

function tall({ c, typeLabel, text, fmt, assets, serif, body }: ReadingCardInput) {
  const el = SUMUK_EL[c.element];
  const isTall = fmt === 'tall';
  const h = isTall ? 1920 : 1350;
  // 스토리 화면은 위(프로필)·아래(답장 칸)를 앱이 덮는다
  const top = isTall ? 250 : 76;
  const bottom = isTall ? 300 : 72;
  // 동물은 로고 아래 오른쪽 빈 자리에. 그 높이만큼 풀이 이름을 아래로 민다 (글 위로 올라오지 않게)
  const animal = isTall ? 420 : 400;
  const animalTop = top + 96;
  const headH = isTall ? 170 : 148;
  const headSize = headlineSize(text.headline.length, isTall ? 84 : 72);
  return (
    <div style={{ display: 'flex', position: 'relative', width: 1080, height: h, background: SUMUK.paper, fontFamily: body, color: SUMUK.ink }}>
      <Paper paper={assets.paper} w={1080} h={h} />
      <div style={{ position: 'absolute', left: 84, right: 84, top, bottom, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', ...NO_SHRINK }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontFamily: serif, fontSize: 30, color: el }}>{`${c.pillar} 일주 · ${c.nickname}`}</span>
            <span style={{ fontFamily: serif, fontSize: isTall ? 112 : 92, lineHeight: 1.1, marginTop: 2 }}>{c.hanja}</span>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {assets.logo && <img src={assets.logo} width={86} height={88} style={{ width: 86, height: 88 }} />}
        </div>
        <span style={{ fontFamily: serif, fontSize: 30, color: SUMUK.seal, marginTop: animalTop + animal - top - headH + 6, ...NO_SHRINK }}>{typeLabel}</span>
        <span style={{ fontFamily: serif, fontSize: headSize, lineHeight: 1.28, marginTop: 10, wordBreak: 'keep-all', ...NO_SHRINK }}>{text.headline}</span>
        {text.lead && (
          <Words text={text.lead} size={isTall ? 40 : 34} lineHeight={1.62} color={SUMUK.ink2} style={{ marginTop: isTall ? 34 : 22, ...NO_SHRINK }} />
        )}
        {text.more.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', marginTop: isTall ? 56 : 34, paddingTop: isTall ? 12 : 8, borderTop: `2px solid ${SUMUK.ink}`, ...NO_SHRINK }}>
            {text.more.map((m, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'baseline', padding: isTall ? '11px 0' : '9px 0' }}>
                <span style={{ width: 170, flexShrink: 0, fontSize: isTall ? 28 : 25, color: el }}>{m.label}</span>
                <span style={{ fontFamily: serif, fontSize: isTall ? 36 : 31, lineHeight: 1.35, wordBreak: 'keep-all' }}>{m.title}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {assets.animal && <img src={assets.animal} width={animal} height={animal} style={{ position: 'absolute', right: 70, top: animalTop, width: animal, height: animal }} />}
    </div>
  );
}

function og({ c, typeLabel, text, assets, serif, body }: ReadingCardInput) {
  const el = SUMUK_EL[c.element];
  const headSize = headlineSize(text.headline.length, 60);
  return (
    <div style={{ display: 'flex', position: 'relative', width: 1200, height: 630, background: SUMUK.paper, fontFamily: body, color: SUMUK.ink }}>
      <Paper paper={assets.paper} w={1200} h={630} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {assets.animal && <img src={assets.animal} width={470} height={470} style={{ position: 'absolute', left: 20, top: 80, width: 470, height: 470 }} />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {assets.logo && <img src={assets.logo} width={62} height={64} style={{ position: 'absolute', right: 60, top: 50, width: 62, height: 64 }} />}
      <div style={{ position: 'absolute', left: 500, right: 64, top: 60, bottom: 54, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <span style={{ fontFamily: serif, fontSize: 25, color: el, ...NO_SHRINK }}>{`${c.hanja} · ${c.pillar} 일주 · ${c.nickname}`}</span>
        <span style={{ fontFamily: serif, fontSize: 24, color: SUMUK.seal, marginTop: 22, ...NO_SHRINK }}>{typeLabel}</span>
        <span style={{ fontFamily: serif, fontSize: headSize, lineHeight: 1.25, marginTop: 6, wordBreak: 'keep-all', ...NO_SHRINK }}>{text.headline}</span>
        {text.lead && (
          <Words text={text.lead} size={27} lineHeight={1.55} color={SUMUK.ink2} style={{ marginTop: 16, ...NO_SHRINK }} />
        )}
      </div>
    </div>
  );
}
