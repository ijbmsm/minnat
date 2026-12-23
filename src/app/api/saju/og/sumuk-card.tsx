/**
 * 한지 디자인(2026-12-23) 공유 그림 — 일주 카드. 풀이 카드·PDF 도 여기 조각(한지 바탕·색·그림 주소)을 같이 쓴다.
 * 화면 쪽 값(components/saju-hanji.tsx)과 같은 색을 쓰되, satori 로 굽는 그림이라 따로 적는다
 * (satori 는 CSS 변수·clamp·겹침 섞기를 모른다).
 *
 * 그림은 public/saju/sumuk:
 *   paper.jpg        한지 결 (1120 정사각, 거울처럼 이어 붙여 이음매 없음)
 *   card/<오행>-<띠>.png  일간 오행 색으로 물들인 띠 동물 60장 (satori 가 webp 를 못 읽어 PNG 로 따로 둔다)
 *   logo-mark.svg    밝은 바탕용 로고
 */
import type { IljuCard } from '@/lib/saju/ilju';
import type { Branch, Element } from '@/lib/saju/constants';

export const SUMUK = {
  paper: '#F3EEE3', paperLight: '#FAF7F0',
  ink: '#1F1B17', ink2: '#4A433B', ink3: '#857B6D', ink4: '#B3A996',
  rule: '#CFC5AF', seal: '#B3261E', onSeal: '#FFF8EC',
} as const;

/** 오방색 — 종이 위 글자 */
export const SUMUK_EL: Record<Element, string> = { 목: '#2E6E5E', 화: '#B5372B', 토: '#B4822A', 금: '#7C7566', 수: '#27303D' };

const EL_FILE: Record<Element, string> = { 목: 'wood', 화: 'fire', 토: 'earth', 금: 'metal', 수: 'water' };
const ANIMAL_FILE: Record<Branch, string> = { 자: 'rat', 축: 'ox', 인: 'tiger', 묘: 'rabbit', 진: 'dragon', 사: 'snake', 오: 'horse', 미: 'sheep', 신: 'monkey', 유: 'rooster', 술: 'dog', 해: 'pig' };

/** 그림을 다시 만들면 올린다 */
const SUMUK_VERSION = '1';
export const sumukPaperPath = `/saju/sumuk/paper.jpg?v=${SUMUK_VERSION}`;
export const sumukLogoPath = `/saju/sumuk/logo-mark.svg?v=${SUMUK_VERSION}`;
export function sumukAnimalPath(c: Pick<IljuCard, 'element' | 'branch'>): string {
  return `/saju/sumuk/card/${EL_FILE[c.element]}-${ANIMAL_FILE[c.branch]}.png?v=${SUMUK_VERSION}`;
}

export const HANJA_NUMERAL = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五'];

/** 한지 바탕 — 1120 타일을 세로로 쌓는다. 그림을 못 받았으면 한지색 단색 */
export function Paper({ paper, w, h }: { paper: string | null; w: number; h: number }) {
  const TILE = 1120;
  const rows = Math.ceil(h / TILE), cols = Math.ceil(w / TILE);
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, display: 'flex', background: SUMUK.paper, overflow: 'hidden' }}>
      {paper && Array.from({ length: rows * cols }, (_, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={i} src={paper} width={TILE} height={TILE} style={{ position: 'absolute', left: (i % cols) * TILE, top: Math.floor(i / cols) * TILE, width: TILE, height: TILE }} />
      ))}
    </div>
  );
}

export interface SumukAssets { paper: string | null; animal: string | null; logo: string | null }

export type SumukFmt = 'og' | 'story' | 'tall';
export interface SumukCardInput {
  c: IljuCard;
  fmt: SumukFmt;
  assets: SumukAssets;
  body: string;   // Noto Sans KR
  serif: string;  // Noto Serif KR
}

/** 명조 글꼴을 잘라 받을 글자 */
export function sumukSerifText(c: IljuCard): string {
  return `${c.hanja}${c.pillar}${c.nickname}${c.vibe}日柱일주 ·`;
}
export function sumukBodyText(c: IljuCard): string {
  return `${c.keywords.join('')} /·`;
}

export function sumukSize(fmt: SumukFmt): { width: number; height: number } {
  if (fmt === 'tall') return { width: 1080, height: 1920 };
  if (fmt === 'story') return { width: 1080, height: 1350 };
  return { width: 1200, height: 630 };
}

export function renderSumukCard(p: SumukCardInput) {
  return p.fmt === 'og' ? og(p) : story(p);
}

/** 세로 카드 — 위: 日柱 · 로고 / 가운데: 색 동물 / 아래: 이름 · 큰 한자 · 한 줄 · 키워드 */
function story({ c, fmt, assets, body, serif }: SumukCardInput) {
  const tall = fmt === 'tall';
  const h = tall ? 1920 : 1350;
  // 스토리 화면은 위(프로필)·아래(답장 칸)를 앱이 덮는다
  const top = tall ? 260 : 80;
  const bottom = tall ? 330 : 84;
  const animal = tall ? 840 : 760;
  const el = SUMUK_EL[c.element];
  return (
    <div style={{ display: 'flex', position: 'relative', width: 1080, height: h, background: SUMUK.paper, fontFamily: body, color: SUMUK.ink }}>
      <Paper paper={assets.paper} w={1080} h={h} />
      <div style={{ position: 'absolute', left: 84, right: 84, top, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <span style={{ fontFamily: serif, fontSize: 34, letterSpacing: 12, color: SUMUK.seal }}>日柱</span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {assets.logo && <img src={assets.logo} width={98} height={100} style={{ width: 98, height: 100 }} />}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {assets.animal && <img src={assets.animal} width={animal} height={animal} style={{ position: 'absolute', left: (1080 - animal) / 2, top: top + (tall ? 110 : 60), width: animal, height: animal }} />}
      <div style={{ position: 'absolute', left: 84, right: 84, bottom, display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontFamily: serif, fontSize: 44, color: el }}>{c.nickname}</span>
        <div style={{ display: 'flex', alignItems: 'baseline', marginTop: 2 }}>
          <span style={{ fontFamily: serif, fontSize: 148, lineHeight: 1.08 }}>{c.hanja}</span>
          <span style={{ fontFamily: serif, fontSize: 56, color: SUMUK.ink3, marginLeft: 28 }}>{c.pillar}</span>
        </div>
        <span style={{ fontFamily: serif, fontSize: 50, lineHeight: 1.45, marginTop: 20, maxWidth: 900, wordBreak: 'keep-all' }}>{c.vibe}</span>
        <span style={{ fontSize: 32, color: SUMUK.ink3, marginTop: 26 }}>{c.keywords.slice(0, 3).join(' / ')}</span>
      </div>
    </div>
  );
}

/** 가로 미리보기(카톡·링크) — 왼쪽 동물, 오른쪽 글 */
function og({ c, assets, body, serif }: SumukCardInput) {
  const el = SUMUK_EL[c.element];
  return (
    <div style={{ display: 'flex', position: 'relative', width: 1200, height: 630, background: SUMUK.paper, fontFamily: body, color: SUMUK.ink }}>
      <Paper paper={assets.paper} w={1200} h={630} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {assets.animal && <img src={assets.animal} width={560} height={560} style={{ position: 'absolute', left: 36, top: 36, width: 560, height: 560 }} />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {assets.logo && <img src={assets.logo} width={66} height={68} style={{ position: 'absolute', right: 60, top: 54, width: 66, height: 68 }} />}
      <div style={{ position: 'absolute', left: 620, right: 60, top: 0, bottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <span style={{ fontFamily: serif, fontSize: 24, letterSpacing: 10, color: SUMUK.seal }}>日柱</span>
        <span style={{ fontFamily: serif, fontSize: 34, color: el, marginTop: 18 }}>{c.nickname}</span>
        <div style={{ display: 'flex', alignItems: 'baseline' }}>
          <span style={{ fontFamily: serif, fontSize: 112, lineHeight: 1.1 }}>{c.hanja}</span>
          <span style={{ fontFamily: serif, fontSize: 42, color: SUMUK.ink3, marginLeft: 20 }}>{c.pillar}</span>
        </div>
        <span style={{ fontFamily: serif, fontSize: 34, lineHeight: 1.45, marginTop: 14, wordBreak: 'keep-all' }}>{c.vibe}</span>
        <span style={{ fontSize: 23, color: SUMUK.ink3, marginTop: 20 }}>{c.keywords.slice(0, 3).join(' / ')}</span>
      </div>
    </div>
  );
}
