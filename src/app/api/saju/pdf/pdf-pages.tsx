/**
 * PDF 쪽 그림 — 표지 한 장, 그 뒤로 본문 쪽들 (2026-12-22, 한지 디자인 2026-12-23).
 * 쪽마다 PNG 로 굽고 pdf-lib 이 A4 에 한 장씩 붙인다(route.ts). 글자 배치는 reading-share.ts 의 paginate 가 정한다.
 * 모든 쪽의 바탕은 투명이다 — 한지 결(JPG)은 route.ts 가 PDF 에 한 번만 넣고 쪽마다 깐다
 * (결을 PNG 안에 넣으면 쪽 하나가 1MB 를 넘는다).
 */
import type { IljuCard } from '@/lib/saju/ilju';
import { PDF_PAGE, type PdfBlock, type ReadingCardText } from '@/lib/saju/reading-share';
import { HANJA_NUMERAL, SUMUK, SUMUK_EL } from '@/app/api/saju/og/sumuk-card';
import { Words, headlineSize } from '../card/text-blocks';

const W = PDF_PAGE.width;
const H = PDF_PAGE.height;
const SUMI = SUMUK.ink;
const SUMI_MUTED = SUMUK.ink3;
const SUMI_WHY = SUMUK.ink2;

export interface CoverInput {
  c: IljuCard;
  typeLabel: string;
  text: ReadingCardText;
  dateLabel: string;
  /** 일간 오행 색 띠 동물 · 로고 (data URI). 없으면 글자만 */
  animal: string | null;
  logo: string | null;
  serif: string;
  body: string;
}

export function coverText(p: Pick<CoverInput, 'c' | 'typeLabel' | 'text' | 'dateLabel'>): { serif: string; body: string } {
  return {
    serif: `${p.c.hanja}${p.c.pillar}${p.c.nickname} 일주·${p.typeLabel}${p.text.headline}`,
    body: `${p.dateLabel} 풀이 · drinkplace.kr/saju 술자리 사주0123456789`,
  };
}

/**
 * 표지 — 소장용 책 표지처럼: 풀이 이름, 색 동물, 큰 한자, 일주 이름, 총평 제목 한 줄, 아래에 날짜와 로고.
 * 목차와 첫 문단은 넣지 않는다 (잘린 제목이 "…" 로 보이던 것).
 */
export function renderCover({ c, typeLabel, text, dateLabel, animal, logo, serif, body }: CoverInput) {
  const el = SUMUK_EL[c.element];
  const keep = { flexShrink: 0 } as const;
  return (
    <div style={{ display: 'flex', position: 'relative', width: W, height: H, color: SUMI, fontFamily: body }}>
      <div style={{ position: 'absolute', left: 120, right: 120, top: 150, bottom: 130, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <span style={{ fontFamily: serif, fontSize: 36, letterSpacing: 14, color: SUMUK.seal, ...keep }}>{typeLabel}</span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {animal ? <img src={animal} width={840} height={840} style={{ width: 840, height: 840, marginTop: 30, ...keep }} /> : <div style={{ display: 'flex', height: 300, ...keep }} />}
        <span style={{ fontFamily: serif, fontSize: 200, lineHeight: 1.05, marginTop: -10, ...keep }}>{c.hanja}</span>
        <span style={{ fontFamily: serif, fontSize: 40, letterSpacing: 8, color: el, marginTop: 14, ...keep }}>{`${c.pillar} 일주 · ${c.nickname}`}</span>
        <div style={{ display: 'flex', width: 110, height: 3, background: SUMI, opacity: 0.5, marginTop: 44, ...keep }} />
        <span style={{ fontFamily: serif, fontSize: headlineSize(text.headline.length, 54), lineHeight: 1.4, marginTop: 40, maxWidth: 860, textAlign: 'center', wordBreak: 'keep-all', ...keep }}>{text.headline}</span>
        <div style={{ display: 'flex', flexGrow: 1 }} />
        <div style={{ display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'flex-end', fontSize: 26, color: SUMI_MUTED, ...keep }}>
          <span>{`${dateLabel} 풀이`}</span>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {logo && <img src={logo} width={52} height={54} style={{ width: 52, height: 54, marginRight: 16 }} />}
            <span>drinkplace.kr/saju</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export interface BodyPageInput {
  blocks: PdfBlock[];
  pageNo: number;
  pageCount: number;
  header: string;
  serif: string;
  body: string;
}

export function bodyPageText(p: Pick<BodyPageInput, 'blocks' | 'header'>): { serif: string; body: string } {
  const heads = p.blocks.filter((b): b is Extract<PdfBlock, { kind: 'head' }> => b.kind === 'head');
  const paras = p.blocks.filter((b): b is Extract<PdfBlock, { kind: 'para' }> => b.kind === 'para');
  return {
    serif: `${heads.map((h) => h.title).join('')}${HANJA_NUMERAL.join('')}`,
    body: `${heads.map((h) => `${h.label}${String(h.no).padStart(2, '0')}`).join('')}${paras.map((x) => x.text).join('')}${p.header}drinkplace.kr/saju 0123456789/·`,
  };
}

export function renderBodyPage({ blocks, pageNo, pageCount, header, serif, body }: BodyPageInput) {
  const P = PDF_PAGE;
  return (
    <div style={{ display: 'flex', position: 'relative', width: W, height: H, color: SUMI, fontFamily: body }}>
      <div style={{ position: 'absolute', left: P.padX, right: P.padX, top: 70, display: 'flex', justifyContent: 'space-between', fontSize: 22, color: SUMI_MUTED }}>
        <span>{header}</span>
        <span>{`${pageNo} / ${pageCount}`}</span>
      </div>
      <div style={{ position: 'absolute', left: P.padX, right: P.padX, top: P.top, display: 'flex', flexDirection: 'column' }}>
        {blocks.map((b, i) => b.kind === 'head' ? (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', marginTop: i === 0 ? 10 : P.headGap, marginBottom: 18 }}>
            {/* 편 번호는 붉은 도장 네모, 옆에 편 이름 (화면과 같은 꼴). 높이는 예전 한 줄과 거의 같게 — 쪽 나누기 어림이 그대로 맞는다 */}
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minWidth: 36, height: 36, padding: '0 6px', background: SUMUK.seal, color: SUMUK.onSeal, fontFamily: serif, fontSize: 21, borderRadius: 3 }}>{HANJA_NUMERAL[b.no - 1] ?? String(b.no)}</div>
              <span style={{ fontSize: P.headLabel + 2, color: SUMI, marginLeft: 12, fontWeight: 600 }}>{b.label}</span>
            </div>
            <span style={{ fontFamily: serif, fontSize: P.headTitle, lineHeight: 1.4, marginTop: 10, wordBreak: 'keep-all' }}>{b.title}</span>
          </div>
        ) : (
          <Words key={i} text={b.text}
            size={b.tone === 'why' ? P.body - 2 : P.body}
            lineHeight={P.lineHeight}
            color={b.tone === 'why' ? SUMI_WHY : SUMI}
            weight={b.tone === 'action' || b.tone === 'remedy' ? 600 : 400}
            style={{ marginBottom: P.paraGap }} />
        ))}
      </div>
      <div style={{ position: 'absolute', left: P.padX, right: P.padX, bottom: 80, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 22, color: SUMI_MUTED }}>
        <span>술자리 사주</span>
        <span>drinkplace.kr/saju</span>
      </div>
    </div>
  );
}
