/**
 * "내 일주 카드" 그림판 — 수묵 그림 한 장이 카드 전체를 채우는 포스터 꼴.
 *
 * 바탕 그림은 일주마다 하나씩 미리 그려 둔 것(public/saju/art/{style}/{60갑자 번호}-{fmt}.jpg).
 * scripts/ilju-art/ 의 생성기가 오행 색과 일주 번호(씨앗)로 그린다 — 유료 생성 서비스 없음.
 *   ink   — 먹물: 오행 색 먹물이 도메인 워핑으로 번지고, 가장자리에 빛줄기 (홈 처분 비율 보드와 같은 결)
 *   hanji — 한지: 한지 결 위에 오행 색 해, 마른 붓 한 획
 * 글자는 여기서 얹는다: 별명(붓글씨), 한 줄, 아주 절제된 아랫줄. 표·칸 나열은 하지 않는다.
 */
import type { IljuCard } from '@/lib/saju/ilju';
import type { MeFmt } from './me-card';

export type ArtStyle = 'ink' | 'hanji';

const ELEM_WORD: Record<string, string> = { 목: '나무', 화: '불', 토: '흙', 금: '쇠', 수: '물' };
/** 먹물 카드 위 글자에 비치는 오행 빛 */
const GLOW: Record<string, string> = {
  목: '#8fe0a6', 화: '#ff9152', 토: '#f2c46b', 금: '#e6ecf5', 수: '#7fb0ff',
};
const HAN_NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
export function hanjaNumber(n: number): string {
  const t = Math.floor(n / 10), o = n % 10;
  return `${t === 0 ? '' : t === 1 ? '十' : `${HAN_NUM[t]}十`}${HAN_NUM[o]}`;
}

export interface ArtCardInput {
  c: IljuCard;
  style: ArtStyle;
  fmt: MeFmt;
  art: string | null; // 바탕 그림 data URI
  display: string;    // 붓글씨 (신라문화체)
  body: string;       // 본문 (Noto Sans KR)
  serif: string;      // 한자·작은 머리글 (Noto Serif KR)
}

/** 명조 글꼴을 잘라 받을 글자 */
export function artSerifText(c: IljuCard): string {
  return `${c.hanja}${c.pillar}六十甲子第${hanjaNumber(c.cycleNo)}日柱일주의기운찰떡궁합${ELEM_WORD[c.element]}No.0123456789 ·`;
}

/** 바탕 그림을 다시 그리면 올린다 (서버·CDN이 옛 그림을 쥐고 있지 않게) */
const ART_VERSION = '3';

export function artPath(style: ArtStyle, cycleNo: number, fmt: MeFmt): string {
  return `/saju/art/${style}/${cycleNo}-${fmt}.jpg?v=${ART_VERSION}`;
}

export function renderArtCard(p: ArtCardInput) {
  if (p.style === 'hanji') return p.fmt === 'story' ? hanjiStory(p) : hanjiOg(p);
  return p.fmt === 'story' ? inkStory(p) : inkOg(p);
}

function Bg({ art, w, h, fallback }: { art: string | null; w: number; h: number; fallback: string }) {
  return art
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={art} width={w} height={h} style={{ position: 'absolute', left: 0, top: 0, width: w, height: h }} />
    : <div style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, background: fallback }} />;
}

function nick(c: IljuCard, base: number) {
  return c.nickname.length > 4 ? Math.round(base * 0.78) : base;
}

// ───────────────────────── 먹물 ─────────────────────────

const INK_TEXT = '#f6efe2';
const INK_MUTED = 'rgba(246,239,226,0.62)';

function inkStory({ c, art, display, body, serif }: ArtCardInput) {
  const glow = GLOW[c.element];
  return (
    <div style={{ display: 'flex', position: 'relative', width: 1080, height: 1350, background: '#0a0807', fontFamily: body }}>
      <Bg art={art} w={1080} h={1350} fallback="#0a0807" />
      <div style={{ position: 'absolute', left: 84, top: 78, right: 84, display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontFamily: serif, color: INK_TEXT }}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <span style={{ fontSize: 40, letterSpacing: 14 }}>{c.hanja}</span>
          <div style={{ width: 64, height: 1.5, background: INK_MUTED, margin: '0 22px' }} />
          <span style={{ fontSize: 24, letterSpacing: 6, color: INK_MUTED }}>{`六十甲子 第${hanjaNumber(c.cycleNo)}`}</span>
        </div>
        <span style={{ fontSize: 24, letterSpacing: 2, color: INK_MUTED }}>{`No.${c.cycleNo}`}</span>
      </div>
      <div style={{ position: 'absolute', left: 84, right: 84, bottom: 84, display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontFamily: serif, fontSize: 30, letterSpacing: 10, color: glow }}>{`${c.pillar} 일주`}</span>
        <span style={{
          fontFamily: display, fontSize: nick(c, 210), lineHeight: 1.05, color: INK_TEXT, marginTop: 6, whiteSpace: 'nowrap',
          textShadow: `0 0 40px ${glow}55`,
        }}>{c.nickname}</span>
        <span style={{ fontSize: 46, lineHeight: 1.45, color: INK_TEXT, marginTop: 26, maxWidth: 900, wordBreak: 'keep-all' }}>{c.vibe}</span>
        <div style={{ height: 1.5, background: 'rgba(246,239,226,0.28)', marginTop: 56 }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 22, fontSize: 24, color: INK_MUTED }}>
          <span style={{ fontFamily: serif }}>{`${ELEM_WORD[c.element]}의 기운 · 찰떡 궁합 ${c.match}`}</span>
          <span>drinkplace.kr</span>
        </div>
      </div>
    </div>
  );
}

function inkOg({ c, art, display, body, serif }: ArtCardInput) {
  const glow = GLOW[c.element];
  return (
    <div style={{ display: 'flex', position: 'relative', width: 1200, height: 630, background: '#0a0807', fontFamily: body }}>
      <Bg art={art} w={1200} h={630} fallback="#0a0807" />
      <div style={{ position: 'absolute', left: 640, right: 60, top: 0, bottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <span style={{ fontFamily: serif, fontSize: 26, letterSpacing: 10, color: glow }}>{`${c.hanja} · ${c.pillar} 일주`}</span>
        <span style={{ fontFamily: display, fontSize: nick(c, 150), lineHeight: 1.08, color: INK_TEXT, marginTop: 4, whiteSpace: 'nowrap', textShadow: `0 0 30px ${glow}55` }}>{c.nickname}</span>
        <span style={{ fontSize: 34, lineHeight: 1.45, color: INK_TEXT, marginTop: 18, wordBreak: 'keep-all' }}>{c.vibe}</span>
        <span style={{ fontSize: 20, color: INK_MUTED, marginTop: 30 }}>drinkplace.kr</span>
      </div>
    </div>
  );
}

// ───────────────────────── 한지 ─────────────────────────

const SUMI = '#191412';
const SUMI_MUTED = 'rgba(25,20,18,0.55)';
const SEAL = '#b3261e';

function Seal({ c, size, serif }: { c: IljuCard; size: number; serif: string }) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      width: size, height: size * 1.32, background: SEAL, borderRadius: size * 0.08,
      fontFamily: serif, color: '#f7eadb', fontSize: size * 0.46, lineHeight: 1.05,
    }}>
      <span>{c.hanja[0]}</span>
      <span>{c.hanja[1]}</span>
    </div>
  );
}

function hanjiStory({ c, art, display, body, serif }: ArtCardInput) {
  return (
    <div style={{ display: 'flex', position: 'relative', width: 1080, height: 1350, background: '#efe7d5', fontFamily: body }}>
      <Bg art={art} w={1080} h={1350} fallback="#efe7d5" />
      <div style={{ position: 'absolute', left: 84, top: 84, display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontFamily: serif, fontSize: 28, letterSpacing: 12, color: SUMI_MUTED }}>{`${c.hanja} 日柱`}</span>
        <div style={{ display: 'flex', alignItems: 'flex-end', marginTop: 10 }}>
          <span style={{ fontFamily: display, fontSize: nick(c, 200), lineHeight: 1.02, color: SUMI, whiteSpace: 'nowrap' }}>{c.nickname}</span>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 84, right: 84, bottom: 84, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 44, lineHeight: 1.5, color: SUMI, maxWidth: 700, wordBreak: 'keep-all' }}>{c.vibe}</span>
          <Seal c={c} size={92} serif={serif} />
        </div>
        <div style={{ height: 1.5, background: 'rgba(25,20,18,0.25)', marginTop: 48 }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 22, fontSize: 24, color: SUMI_MUTED }}>
          <span style={{ fontFamily: serif }}>{`六十甲子 第${hanjaNumber(c.cycleNo)} · ${ELEM_WORD[c.element]}의 기운 · 찰떡 궁합 ${c.match}`}</span>
          <span>drinkplace.kr</span>
        </div>
      </div>
    </div>
  );
}

function hanjiOg({ c, art, display, body, serif }: ArtCardInput) {
  return (
    <div style={{ display: 'flex', position: 'relative', width: 1200, height: 630, background: '#efe7d5', fontFamily: body }}>
      <Bg art={art} w={1200} h={630} fallback="#efe7d5" />
      <div style={{ position: 'absolute', left: 620, right: 70, top: 0, bottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <span style={{ fontFamily: serif, fontSize: 24, letterSpacing: 10, color: SUMI_MUTED }}>{`${c.hanja} 日柱 · ${c.pillar} 일주`}</span>
        <div style={{ display: 'flex', alignItems: 'center', marginTop: 6 }}>
          <span style={{ fontFamily: display, fontSize: nick(c, 150), lineHeight: 1.08, color: SUMI, whiteSpace: 'nowrap' }}>{c.nickname}</span>
          <div style={{ display: 'flex', marginLeft: 24 }}><Seal c={c} size={56} serif={serif} /></div>
        </div>
        <span style={{ fontSize: 32, lineHeight: 1.5, color: SUMI, marginTop: 16, wordBreak: 'keep-all' }}>{c.vibe}</span>
        <span style={{ fontSize: 20, color: SUMI_MUTED, marginTop: 28 }}>drinkplace.kr</span>
      </div>
    </div>
  );
}
