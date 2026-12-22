/**
 * PDF 쪽 그림 — 표지(먹물 그림 + 총평 제목) 한 장, 그 뒤로 한지 바탕 본문 쪽들 (2026-12-22).
 * 쪽마다 PNG 로 굽고 pdf-lib 이 A4 에 한 장씩 붙인다(route.ts). 글자 배치는 reading-share.ts 의 paginate 가 정한다.
 */
import type { IljuCard } from '@/lib/saju/ilju';
import { PDF_PAGE, type PdfBlock, type ReadingCardText } from '@/lib/saju/reading-share';
import { Words, headlineSize } from '../card/text-blocks';

const W = PDF_PAGE.width;
const H = PDF_PAGE.height;
const PAPER = '#f5f0e6';
const SUMI = '#1d1a16';
const SUMI_MUTED = 'rgba(29,26,22,0.62)';
const SUMI_WHY = 'rgba(29,26,22,0.72)';
const LINE = 'rgba(29,26,22,0.16)';
const BROWN = '#8a5a1f';
const GLOW: Record<string, string> = {
  목: '#8fe0a6', 화: '#ff9152', 토: '#f2c46b', 금: '#e6ecf5', 수: '#7fb0ff',
};

export interface CoverInput {
  c: IljuCard;
  typeLabel: string;
  text: ReadingCardText;
  dateLabel: string;
  /** 목차에 다 못 싣고 남은 섹션 수 */
  restCount: number;
  serif: string;
  body: string;
}

export function coverText(p: Pick<CoverInput, 'c' | 'typeLabel' | 'text' | 'dateLabel'>): { serif: string; body: string } {
  return {
    serif: `${p.c.hanja}${p.c.pillar}${p.c.nickname} 일주·${p.typeLabel}${p.text.headline}${p.text.more.map((m) => m.title).join('')}`,
    body: `${p.text.lead}${p.text.more.map((m) => m.label).join('')}${p.dateLabel} 풀이 · drinkplace.kr/saju 술자리 사주 목차 그 밖에 편 더0123456789`,
  };
}

/**
 * 표지의 글자 층 — 바탕은 투명이다. 먹물 그림(JPG)과 어둡게 누르는 층은 route.ts 가 PDF 에 직접 깐다
 * (그림을 PNG 안에 넣으면 표지 한 장이 1MB 를 넘었다).
 */
export function renderCover({ c, typeLabel, text, dateLabel, restCount, serif, body }: CoverInput) {
  const glow = GLOW[c.element] ?? '#d8b46a';
  const keep = { flexShrink: 0 } as const;
  return (
    <div style={{ display: 'flex', position: 'relative', width: W, height: H, color: '#f6efe2', fontFamily: body }}>
      <div style={{ position: 'absolute', left: 120, right: 120, top: 150, bottom: 140, display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontFamily: serif, fontSize: 32, letterSpacing: 6, color: glow, ...keep }}>{`${c.hanja} · ${c.pillar} 일주 · ${c.nickname}`}</span>
        <span style={{ fontFamily: serif, fontSize: 34, color: '#d8b46a', marginTop: 110, ...keep }}>{typeLabel}</span>
        <span style={{ fontFamily: serif, fontSize: headlineSize(text.headline.length, 96), lineHeight: 1.26, marginTop: 18, wordBreak: 'keep-all', textWrap: 'balance', ...keep }}>{text.headline}</span>
        {text.lead && (
          <Words text={text.lead} size={38} lineHeight={1.7} color="rgba(246,239,226,0.86)" style={{ marginTop: 44, ...keep }} />
        )}
        {text.more.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', marginTop: 72, ...keep }}>
            <span style={{ fontSize: 26, color: 'rgba(246,239,226,0.6)', marginBottom: 10 }}>목차</span>
            {text.more.map((m, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'baseline', padding: '14px 0', borderTop: '1.5px solid rgba(246,239,226,0.18)' }}>
                <span style={{ width: 70, fontSize: 26, color: 'rgba(246,239,226,0.5)' }}>{String(m.no).padStart(2, '0')}</span>
                <span style={{ width: 170, fontSize: 28, color: glow }}>{m.label}</span>
                <span style={{ fontFamily: serif, fontSize: 32, wordBreak: 'keep-all' }}>{m.title}</span>
              </div>
            ))}
            {restCount > 0 && (
              <span style={{ fontSize: 26, color: 'rgba(246,239,226,0.6)', paddingTop: 14, borderTop: '1.5px solid rgba(246,239,226,0.18)' }}>{`그 밖에 ${restCount}편 더`}</span>
            )}
          </div>
        )}
        <div style={{ display: 'flex', flexGrow: 1 }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 26, color: 'rgba(246,239,226,0.66)', ...keep }}>
          <span>{`${dateLabel} 풀이 · 술자리 사주`}</span>
          <span style={{ color: '#f6efe2' }}>drinkplace.kr/saju</span>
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
    serif: heads.map((h) => h.title).join(''),
    body: `${heads.map((h) => `${h.label}${String(h.no).padStart(2, '0')}`).join('')}${paras.map((x) => x.text).join('')}${p.header}drinkplace.kr/saju 0123456789/·`,
  };
}

export function renderBodyPage({ blocks, pageNo, pageCount, header, serif, body }: BodyPageInput) {
  const P = PDF_PAGE;
  return (
    <div style={{ display: 'flex', position: 'relative', width: W, height: H, background: PAPER, color: SUMI, fontFamily: body }}>
      <div style={{ position: 'absolute', left: P.padX, right: P.padX, top: 70, display: 'flex', justifyContent: 'space-between', fontSize: 22, color: SUMI_MUTED }}>
        <span>{header}</span>
        <span>{`${pageNo} / ${pageCount}`}</span>
      </div>
      <div style={{ position: 'absolute', left: P.padX, right: P.padX, top: P.top, display: 'flex', flexDirection: 'column' }}>
        {blocks.map((b, i) => b.kind === 'head' ? (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', marginTop: i === 0 ? 10 : P.headGap, marginBottom: 18 }}>
            <span style={{ fontSize: P.headLabel, color: BROWN, letterSpacing: 2 }}>{`${String(b.no).padStart(2, '0')} · ${b.label}`}</span>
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
      <div style={{ position: 'absolute', left: P.padX, right: P.padX, bottom: 80, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: `1.5px solid ${LINE}`, paddingTop: 22, fontSize: 22, color: SUMI_MUTED }}>
        <span>술자리 사주</span>
        <span>drinkplace.kr/saju</span>
      </div>
    </div>
  );
}
