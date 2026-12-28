/**
 * GET /api/saju/og
 * 사주 공유 카드 이미지 생성 (1080×1080)
 *
 * Query params:
 *   stem, hanja, element, image, name, keywords (comma-sep), core
 *   variant=invite → 1200×630 가로 초대 카드 (hook, partner 파라미터). 생년월일은 절대 받지 않는다.
 *   variant=vs     → "OO님이랑 너, 케미 ██%" 미리보기 (vs-card.tsx). stem·branch·name 만 받는다.
 *   variant=group  → 단톡방 궁합 미리보기 (group-card.tsx). t=방 이름, p=일주 목록(쉼표). 결과는 가린다.
 *   variant=wrapped → 2027 카드 3장 (wrapped-card.tsx). w=계산 끝난 숫자 코드, n=1|2|3, fmt=og|story.
 *   variant=world  → "나라마다 다른 나" 세계 운세 카드 (world-card.tsx). w=계산 끝난 숫자 코드, fmt=og|tall.
 *   variant=me     → "나는 ○○ 일주" 카드. stem·branch 만 받고 문구는 서버가 만든다
 *                    (아무 글이나 이미지에 찍히지 않게). fmt=og 1200×630 · fmt=story 1080×1350 ·
 *                    fmt=tall 1080×1920 (인스타·카톡 스토리, 그림 카드만),
 *                    style=a|b|c 디자인 (me-card.tsx).
 */

import { ImageResponse } from '@vercel/og';
import { NextRequest } from 'next/server';
import { iljuCard, iljuCardFor, parseIlju, ME_DEFAULT_STYLE } from '@/lib/saju/ilju';
import { parseTraitGroup } from '@/lib/saju/chart-traits';
import { animalPath } from '@/lib/saju/animals';
import type { Branch } from '@/lib/saju/constants';
import { renderMeCard, meCardText, type MeFmt, type MeStyle } from './me-card';
import { renderArtCard, artSerifText, artPath, artSize, type ArtStyle, type ArtFmt } from './art-card';
import { renderSumukCard, sumukAnimalPath, sumukBodyText, sumukLogoPath, sumukPaperPath, sumukSerifText, sumukSize, type SumukFmt } from './sumuk-card';
import { renderVsCard, vsCardText, vsSerifText } from './vs-card';
import { nyAdText, renderNewYearAd, renderTtiAllCard, renderTtiCard, ttiAllText, ttiArtPath, ttiBodyText, ttiSerifText } from './tti-card';
import { TTI, ttiBySlug, ttiYear } from '@/lib/saju/zodiac-year';
import { ttiCardLines } from '@/lib/saju/threads-post';
import { renderGroupCard, groupCardText, groupSerifText } from './group-card';
import { renderWrappedCard, wrappedCardText, wrappedSerifText } from './wrapped-card';
import { parseWrappedCode } from '@/lib/saju/wrapped';
import { renderWorldCard, worldSerifText } from './world-card';
import { parseWorldCode, worldCardText } from '@/lib/saju/world-card';
import { cleanName } from '@/lib/saju/chemi';

// Edge runtime for @vercel/og
export const runtime = 'edge';

const ELEM_COLOR: Record<string, string> = {
  목: '#4ade80', 화: '#f87171', 토: '#fbbf24', 금: '#d1d5db', 수: '#60a5fa',
};


const ELEM_LABEL: Record<string, string> = {
  목: '木 · 나무', 화: '火 · 불', 토: '土 · 흙', 금: '金 · 쇠', 수: '水 · 물',
};

async function loadFont(req: NextRequest): Promise<ArrayBuffer | null> {
  try {
    const url = new URL('/fonts/ShillaCulture-Bold.otf', req.url);
    const r = await fetch(url);
    // 로그인 보호가 걸린 프리뷰 주소 등에서는 글꼴 대신 HTML 이 온다. 그걸 글꼴로 넘기면
    // 이미지 생성 전체가 "Unsupported OpenType signature <!DO" 로 죽으니, 기본 글꼴로 그린다.
    const type = r.headers.get('content-type') ?? '';
    if (!r.ok || type.includes('text/html')) return null;
    return await r.arrayBuffer();
  } catch {
    return null;
  }
}

/** 본문 글꼴 — 카드에 쓰는 글자만 잘라 받는다 (Google Fonts text= 서브셋, 수십 KB). 실패하면 null */
async function loadGoogleFont(family: string, text: string, weight = 700): Promise<ArrayBuffer | null> {
  try {
    const css = await fetch(
      `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@${weight}&text=${encodeURIComponent(text)}`,
    ).then((r) => (r.ok ? r.text() : ''));
    const src = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    if (!src) return null;
    const r = await fetch(src);
    return r.ok ? await r.arrayBuffer() : null;
  } catch {
    return null;
  }
}

/** 일주 바탕 그림(jpg)을 data URI 로 — 없으면 null (단색 바탕으로 그린다) */
async function loadArt(req: NextRequest, path: string): Promise<string | null> {
  try {
    const r = await fetch(new URL(path, req.url));
    const type = r.headers.get('content-type') ?? '';
    if (!r.ok || !type.startsWith('image/')) return null;
    const buf = new Uint8Array(await r.arrayBuffer());
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return `data:${type};base64,${btoa(bin)}`;
  } catch {
    return null;
  }
}

/** 일지 동물 그림을 data URI 로 (이미지 안에 그대로 넣는다) */
async function loadAnimal(req: NextRequest, branch: Branch): Promise<string | null> {
  try {
    const r = await fetch(new URL(animalPath(branch), req.url));
    const type = r.headers.get('content-type') ?? '';
    if (!r.ok || type.includes('text/html')) return null;
    const svg = await r.text();
    return `data:image/svg+xml;base64,${btoa(svg)}`;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const s = new URL(req.url).searchParams;
  const stem     = s.get('stem')     ?? '갑';
  const branch   = s.get('branch')   ?? '';
  const hanja    = s.get('hanja')    ?? '甲';
  const element  = s.get('element')  ?? '목';
  const image    = s.get('image')    ?? '';
  const name     = s.get('name')     ?? '';
  const keywords = (s.get('keywords') ?? '').split(',').filter(Boolean).slice(0, 3);
  const core     = s.get('core')     ?? '';
  const variant  = s.get('variant')  ?? 'card';
  const hook     = s.get('hook')     ?? '';
  const partner  = s.get('partner')  ?? '';

  const color  = ELEM_COLOR[element]  ?? '#ffffff';
  const elLabel = ELEM_LABEL[element] ?? element;

  const fontData = await loadFont(req);

  const fontConfig = fontData
    ? [{ name: 'ShillaKR', data: fontData, weight: 700 as const, style: 'normal' as const }]
    : [];

  // 띠별 2027 카드 — 스레드 게시물용. 띠 이름(영문)만 받고 글자는 전부 서버가 계산한다
  if (variant === 'tti') {
    const tti = ttiBySlug(s.get('animal') ?? '');
    if (!tti) return new Response('bad animal', { status: 400 });
    const lines = ttiCardLines(tti);
    const [body, serif, art, logo] = await Promise.all([
      loadGoogleFont('Noto Sans KR', ttiBodyText(lines), 500),
      loadGoogleFont('Noto Serif KR', ttiSerifText({ name: tti.name, year: lines.year }) + lines.good + lines.rough, 700),
      loadArt(req, ttiArtPath(tti.slug, lines.year)),
      loadArt(req, sumukLogoPath),
    ]);
    const fonts = [
      ...(body ? [{ name: 'NotoSansKR', data: body, weight: 500 as const, style: 'normal' as const }] : []),
      ...(serif ? [{ name: 'NotoSerifKR', data: serif, weight: 700 as const, style: 'normal' as const }] : []),
      ...fontConfig,
    ];
    return new ImageResponse(
      renderTtiCard({
        name: tti.name, year: lines.year, good: lines.good, rough: lines.rough, art, logo,
        body: body ? 'NotoSansKR, NotoSerifKR, sans-serif' : 'NotoSerifKR, ShillaKR, sans-serif',
        serif: serif ? 'NotoSerifKR, NotoSansKR, serif' : 'NotoSansKR, ShillaKR, serif',
        display: fontData ? 'ShillaKR, NotoSerifKR, serif' : 'NotoSerifKR, NotoSansKR, serif',
      }),
      { width: 1080, height: 1350, fonts, headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=31536000, immutable' } },
    );
  }

  // 열두 띠 한 장 — 광고·게시물용 (2026-12-28)
  if (variant === 'tti-all') {
    const year = 2027;
    // 띠와 달의 짝(육합·삼합)은 해마다 같다 — 연도 없이 달 숫자만, 1월부터 차례로 적는다
    const rows0 = TTI.map(t => ({ name: t.name, slug: t.slug, good: ttiYear(t, year).goodMonths.map(m => m.month).sort((x, y) => x - y).map(m => `${m}월`).join(' · ') }));
    const text = ttiAllText({ year, rows: rows0.map(r => ({ ...r, art: null })) });
    const [body, serif, paper, logo, ...arts] = await Promise.all([
      loadGoogleFont('Noto Sans KR', text, 500),
      loadGoogleFont('Noto Serif KR', text, 700),
      loadArt(req, sumukPaperPath),
      loadArt(req, sumukLogoPath),
      ...rows0.map(r => loadArt(req, `/saju/sumuk/card/water-${r.slug}.png`)),
    ]);
    const fonts = [
      ...(body ? [{ name: 'NotoSansKR', data: body, weight: 500 as const, style: 'normal' as const }] : []),
      ...(serif ? [{ name: 'NotoSerifKR', data: serif, weight: 700 as const, style: 'normal' as const }] : []),
      ...fontConfig,
    ];
    return new ImageResponse(
      renderTtiAllCard({
        year, rows: rows0.map((r, i) => ({ name: r.name, good: r.good, art: arts[i] })), paper, logo,
        body: body ? 'NotoSansKR, NotoSerifKR, sans-serif' : 'NotoSerifKR, ShillaKR, sans-serif',
        serif: serif ? 'NotoSerifKR, NotoSansKR, serif' : 'NotoSansKR, ShillaKR, serif',
        display: fontData ? 'ShillaKR, NotoSerifKR, serif' : 'NotoSerifKR, NotoSansKR, serif',
      }),
      { width: 1080, height: 1350, fonts, headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=31536000, immutable' } },
    );
  }

  // 2027 새해 운세 광고 그림 (2026-12-28)
  if (variant === 'ny-ad') {
    const text = nyAdText();
    const [body, serif, art, logo] = await Promise.all([
      loadGoogleFont('Noto Sans KR', text, 500),
      loadGoogleFont('Noto Serif KR', text, 700),
      loadArt(req, ttiArtPath('sheep', 2027)),
      loadArt(req, sumukLogoPath),
    ]);
    const fonts = [
      ...(body ? [{ name: 'NotoSansKR', data: body, weight: 500 as const, style: 'normal' as const }] : []),
      ...(serif ? [{ name: 'NotoSerifKR', data: serif, weight: 700 as const, style: 'normal' as const }] : []),
      ...fontConfig,
    ];
    return new ImageResponse(
      renderNewYearAd({
        art, logo,
        body: body ? 'NotoSansKR, NotoSerifKR, sans-serif' : 'NotoSerifKR, ShillaKR, sans-serif',
        serif: serif ? 'NotoSerifKR, NotoSansKR, serif' : 'NotoSansKR, ShillaKR, serif',
        display: fontData ? 'ShillaKR, NotoSerifKR, serif' : 'NotoSerifKR, NotoSansKR, serif',
      }),
      { width: 1080, height: 1350, fonts, headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=31536000, immutable' } },
    );
  }

  if (variant === 'me') {
    const ilju = parseIlju(`${stem}${branch}`);
    if (!ilju) return new Response('bad pillar', { status: 400 });
    // g= 가 있으면 그 사람 여덟 글자 전체의 가장 센 묶음으로 한 줄·키워드를 바꾼다 (chart-traits). 출생정보는 받지 않는다.
    const c = iljuCardFor(ilju.stem, ilju.branch, parseTraitGroup(s.get('g')));
    const style = (['a', 'b', 'c', 'ink', 'hanji', 'sumuk'].includes(s.get('style') ?? '') ? s.get('style') : ME_DEFAULT_STYLE) as MeStyle | ArtStyle | 'sumuk';
    const rawFmt = s.get('fmt');
    // tall(9:16 스토리)은 그림 카드(ink·hanji)만 그린다. 옛 a·b·c 디자인은 세로 4:5 로 돌려준다.
    const fmt: MeFmt = rawFmt === 'story' || rawFmt === 'tall' ? 'story' : 'og';
    // 한지 디자인(2026-12-23) — 한지 바탕에 일간 오행 색 띠 동물. 지금 기본
    if (style === 'sumuk') {
      const sFmt: SumukFmt = rawFmt === 'tall' ? 'tall' : fmt;
      const [body, serif, paper, animal, logo] = await Promise.all([
        loadGoogleFont('Noto Sans KR', sumukBodyText(c), 500),
        loadGoogleFont('Noto Serif KR', sumukSerifText(c), 700),
        loadArt(req, sumukPaperPath),
        loadArt(req, sumukAnimalPath(c)),
        loadArt(req, sumukLogoPath),
      ]);
      const fonts = [
        ...(body ? [{ name: 'NotoSansKR', data: body, weight: 500 as const, style: 'normal' as const }] : []),
        ...(serif ? [{ name: 'NotoSerifKR', data: serif, weight: 700 as const, style: 'normal' as const }] : []),
        ...fontConfig,
      ];
      return new ImageResponse(
        renderSumukCard({
          c, fmt: sFmt, assets: { paper, animal, logo },
          body: body ? 'NotoSansKR, NotoSerifKR, sans-serif' : 'NotoSerifKR, ShillaKR, sans-serif',
          serif: serif ? 'NotoSerifKR, NotoSansKR, serif' : 'NotoSansKR, ShillaKR, serif',
        }),
        { ...sumukSize(sFmt), fonts, headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=31536000, immutable' } },
      );
    }
    if (style === 'ink' || style === 'hanji') {
      const artFmt: ArtFmt = rawFmt === 'tall' ? 'tall' : fmt;
      const [body, serif, art] = await Promise.all([
        loadGoogleFont('Noto Sans KR', meCardText(c), 500),
        loadGoogleFont('Noto Serif KR', artSerifText(c), 600),
        loadArt(req, artPath(style, c.cycleNo, artFmt)),
      ]);
      const fonts = [
        ...fontConfig,
        ...(body ? [{ name: 'NotoSansKR', data: body, weight: 500 as const, style: 'normal' as const }] : []),
        ...(serif ? [{ name: 'NotoSerifKR', data: serif, weight: 600 as const, style: 'normal' as const }] : []),
      ];
      const size = artSize(artFmt);
      return new ImageResponse(
        renderArtCard({
          c, style, fmt: artFmt, art,
          display: fontData ? 'ShillaKR, NotoSerifKR, serif' : 'NotoSerifKR, serif',
          body: body ? 'NotoSansKR, ShillaKR, sans-serif' : 'ShillaKR, sans-serif',
          serif: serif ? 'NotoSerifKR, NotoSansKR, serif' : 'NotoSansKR, sans-serif',
        }),
        { ...size, fonts, headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=31536000, immutable' } },
      );
    }
    const [body, animal] = await Promise.all([
      loadGoogleFont('Noto Sans KR', meCardText(c)),
      loadAnimal(req, ilju.branch),
    ]);
    const fonts = [
      ...fontConfig,
      ...(body ? [{ name: 'NotoSansKR', data: body, weight: 700 as const, style: 'normal' as const }] : []),
    ];
    const size = fmt === 'story' ? { width: 1080, height: 1350 } : { width: 1200, height: 630 };
    return new ImageResponse(
      renderMeCard({
        c, style: style as MeStyle, fmt, animal,
        display: fontData ? 'ShillaKR, NotoSansKR, sans-serif' : 'NotoSansKR, sans-serif',
        body: body ? 'NotoSansKR, ShillaKR, sans-serif' : 'ShillaKR, sans-serif',
      }),
      { ...size, fonts, headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=31536000, immutable' } },
    );
  }

  if (variant === 'vs') {
    const ilju = parseIlju(`${stem}${branch}`);
    if (!ilju) return new Response('bad pillar', { status: 400 });
    const c = iljuCard(ilju.stem, ilju.branch);
    const who = cleanName(name);
    const [body, serif, art] = await Promise.all([
      loadGoogleFont('Noto Sans KR', vsCardText(who)),
      loadGoogleFont('Noto Serif KR', vsSerifText(c), 600),
      loadArt(req, artPath('ink', c.cycleNo, 'og')),
    ]);
    const fonts = [
      ...fontConfig,
      ...(body ? [{ name: 'NotoSansKR', data: body, weight: 700 as const, style: 'normal' as const }] : []),
      ...(serif ? [{ name: 'NotoSerifKR', data: serif, weight: 600 as const, style: 'normal' as const }] : []),
    ];
    return new ImageResponse(
      renderVsCard({
        c, name: who, art,
        display: fontData ? 'ShillaKR, NotoSerifKR, serif' : 'NotoSerifKR, serif',
        body: body ? 'NotoSansKR, ShillaKR, sans-serif' : 'ShillaKR, sans-serif',
        serif: serif ? 'NotoSerifKR, NotoSansKR, serif' : 'NotoSansKR, sans-serif',
      }),
      { width: 1200, height: 630, fonts, headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=31536000, immutable' } },
    );
  }

  if (variant === 'world') {
    const d = parseWorldCode(s.get('w'));
    if (!d) return new Response('bad code', { status: 400 });
    const c = iljuCard(d.stem, d.branch);
    const fmt = s.get('fmt') === 'tall' ? 'tall' : 'og';
    const [body, serif, art] = await Promise.all([
      loadGoogleFont('Noto Sans KR', worldCardText(d)),
      loadGoogleFont('Noto Serif KR', worldSerifText(c), 600),
      loadArt(req, artPath('ink', c.cycleNo, fmt === 'tall' ? 'tall' : 'og')),
    ]);
    const fonts = [
      ...fontConfig,
      ...(body ? [{ name: 'NotoSansKR', data: body, weight: 700 as const, style: 'normal' as const }] : []),
      ...(serif ? [{ name: 'NotoSerifKR', data: serif, weight: 600 as const, style: 'normal' as const }] : []),
    ];
    const size = fmt === 'tall' ? { width: 1080, height: 1920 } : { width: 1200, height: 630 };
    return new ImageResponse(
      renderWorldCard({
        d, c, fmt, art,
        display: fontData ? 'ShillaKR, NotoSerifKR, serif' : 'NotoSerifKR, serif',
        body: body ? 'NotoSansKR, ShillaKR, sans-serif' : 'ShillaKR, sans-serif',
        serif: serif ? 'NotoSerifKR, NotoSansKR, serif' : 'NotoSansKR, sans-serif',
      }),
      { ...size, fonts, headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=31536000, immutable' } },
    );
  }

  if (variant === 'wrapped') {
    const w = parseWrappedCode(s.get('w'));
    if (!w) return new Response('bad code', { status: 400 });
    const c = iljuCard(w.stem, w.branch);
    const n = (['1', '2', '3'].includes(s.get('n') ?? '') ? Number(s.get('n')) : 1) as 1 | 2 | 3;
    const fmt = s.get('fmt') === 'story' ? 'story' : 'og';
    const [body, serif, art] = await Promise.all([
      loadGoogleFont('Noto Sans KR', wrappedCardText(w)),
      loadGoogleFont('Noto Serif KR', wrappedSerifText(w, c), 600),
      loadArt(req, artPath('ink', c.cycleNo, fmt)),
    ]);
    const fonts = [
      ...fontConfig,
      ...(body ? [{ name: 'NotoSansKR', data: body, weight: 700 as const, style: 'normal' as const }] : []),
      ...(serif ? [{ name: 'NotoSerifKR', data: serif, weight: 600 as const, style: 'normal' as const }] : []),
    ];
    const size = fmt === 'story' ? { width: 1080, height: 1350 } : { width: 1200, height: 630 };
    return new ImageResponse(
      renderWrappedCard({
        w, c, n, fmt, art,
        display: fontData ? 'ShillaKR, NotoSerifKR, serif' : 'NotoSerifKR, serif',
        body: body ? 'NotoSansKR, ShillaKR, sans-serif' : 'ShillaKR, sans-serif',
        serif: serif ? 'NotoSerifKR, NotoSansKR, serif' : 'NotoSansKR, sans-serif',
      }),
      { ...size, fonts, headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=31536000, immutable' } },
    );
  }

  if (variant === 'group') {
    const title = cleanName(s.get('t')) || '우리 단톡방';
    const cards = (s.get('p') ?? '').split(',').slice(0, 8)
      .map((x) => parseIlju(x)).filter((x): x is NonNullable<typeof x> => !!x)
      .map((x) => iljuCard(x.stem, x.branch));
    const cycles = [...new Set(cards.map((c) => c.cycleNo))];
    const [body, serif, ...imgs] = await Promise.all([
      loadGoogleFont('Noto Sans KR', groupCardText(title)),
      loadGoogleFont('Noto Serif KR', groupSerifText(title, cards), 600),
      ...cycles.map((n) => loadArt(req, artPath('ink', n, 'og'))),
    ]);
    const arts = Object.fromEntries(cycles.map((n, i) => [n, imgs[i] as string | null]));
    const fonts = [
      ...fontConfig,
      ...(body ? [{ name: 'NotoSansKR', data: body as ArrayBuffer, weight: 700 as const, style: 'normal' as const }] : []),
      ...(serif ? [{ name: 'NotoSerifKR', data: serif as ArrayBuffer, weight: 600 as const, style: 'normal' as const }] : []),
    ];
    return new ImageResponse(
      renderGroupCard({
        title, cards, arts,
        display: fontData ? 'ShillaKR, NotoSerifKR, serif' : 'NotoSerifKR, serif',
        body: body ? 'NotoSansKR, ShillaKR, sans-serif' : 'ShillaKR, sans-serif',
        serif: serif ? 'NotoSerifKR, NotoSansKR, serif' : 'NotoSansKR, sans-serif',
      }),
      { width: 1200, height: 630, fonts, headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=31536000, immutable' } },
    );
  }

  if (variant === 'invite') {
    return new ImageResponse(
      (
        <div style={{
          display: 'flex', width: '100%', height: '100%',
          background: 'linear-gradient(135deg, #0c0907 0%, #14100c 60%, #0c0907 100%)',
          fontFamily: fontData ? 'ShillaKR, sans-serif' : 'sans-serif',
          padding: '56px 64px', position: 'relative',
        }}>
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
              <span style={{ color: 'rgba(232,223,200,0.4)', fontSize: '24px', letterSpacing: '0.15em' }}>술자리 · 궁합 초대</span>
              <span style={{ color, fontSize: '22px', border: `1px solid ${color}55`, borderRadius: '100px', padding: '6px 16px' }}>{elLabel}</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', maxWidth: '760px' }}>
              <span style={{ fontSize: '30px', color: 'rgba(232,223,200,0.55)' }}>
                {name ? `${name}이(가) 너와의 궁합이 궁금하대` : '누군가 너와의 궁합이 궁금하대'}
              </span>
              <span style={{ fontSize: '40px', color: 'rgba(232,223,200,0.94)', lineHeight: 1.45 }}>
                {hook.length > 70 ? hook.slice(0, 70) + '…' : hook}
              </span>
              {partner && (
                <span style={{ fontSize: '24px', color: 'rgba(232,223,200,0.45)' }}>끌리는 기운 · {partner}</span>
              )}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '28px', borderTop: '1px solid rgba(232,223,200,0.1)' }}>
              <span style={{ fontSize: '26px', color: '#c2a35b' }}>생년월일만 넣으면 둘의 궁합이 열려</span>
              <span style={{ fontSize: '22px', color: 'rgba(232,223,200,0.25)' }}>drinkplace.kr</span>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '10px', marginLeft: '40px' }}>
            <span style={{ fontSize: '200px', fontWeight: 700, color, lineHeight: 1 }}>{stem}</span>
            <span style={{ fontSize: '130px', fontWeight: 300, color: 'rgba(232,223,200,0.45)', lineHeight: 1, marginBottom: '8px' }}>{branch}</span>
          </div>
        </div>
      ),
      { width: 1200, height: 630, fonts: fontConfig },
    );
  }

  return new ImageResponse(
    (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: '100%',
          height: '100%',
          background: 'linear-gradient(160deg, #0c0c0f 0%, #111114 60%, #0a0a0d 100%)',
          fontFamily: fontData ? 'ShillaKR, sans-serif' : 'sans-serif',
          padding: '72px',
          position: 'relative',
        }}
      >
        {/* 상단 브랜딩 */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '56px' }}>
          <span style={{ color: 'rgba(255,255,255,0.35)', fontSize: '26px', letterSpacing: '0.15em' }}>
            술자리 · 사주
          </span>
          <span style={{
            color: color,
            fontSize: '24px',
            letterSpacing: '0.1em',
            background: 'rgba(255,255,255,0.06)',
            border: `1px solid ${color}40`,
            borderRadius: '100px',
            padding: '8px 20px',
          }}>
            {elLabel}
          </span>
        </div>

        {/* 중앙: 일주 대문자 */}
        <div style={{ display: 'flex', flex: 1, alignItems: 'center', gap: '48px' }}>
          {/* 일주 (일간 + 일지) */}
          <div style={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: '16px',
            position: 'relative',
          }}>
            {/* glow */}
            <div style={{
              position: 'absolute',
              width: '340px',
              height: '340px',
              borderRadius: '50%',
              background: `radial-gradient(ellipse at center, ${color}16 0%, transparent 70%)`,
              top: '-50px',
              left: '-30px',
            }} />
            <span style={{ fontSize: '280px', fontWeight: 700, color, lineHeight: 1, letterSpacing: '-0.02em' }}>
              {stem}
            </span>
            {branch && (
              <span style={{ fontSize: '180px', fontWeight: 300, color: 'rgba(255,255,255,0.45)', lineHeight: 1, letterSpacing: '-0.02em', marginBottom: '8px' }}>
                {branch}
              </span>
            )}
          </div>

          {/* 우측 정보 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', flex: 1 }}>
            {/* 한자 + 이미지 */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <span style={{ fontSize: '64px', color: 'rgba(255,255,255,0.75)', fontWeight: 700 }}>
                {hanja}
              </span>
              {image && (
                <span style={{ fontSize: '28px', color: 'rgba(255,255,255,0.35)', letterSpacing: '0.05em' }}>
                  {image}
                </span>
              )}
            </div>

            {/* 키워드 배지 */}
            {keywords.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                {keywords.map((k, i) => (
                  <span key={i} style={{
                    background: 'rgba(255,255,255,0.07)',
                    border: '1px solid rgba(255,255,255,0.14)',
                    borderRadius: '100px',
                    padding: '10px 22px',
                    fontSize: '26px',
                    color: 'rgba(255,255,255,0.7)',
                  }}>
                    {k}
                  </span>
                ))}
              </div>
            )}

            {/* 핵심 한 줄 — 개인화 (일주+신강약+격국 종합) */}
            {core && (
              <span style={{
                fontSize: '26px',
                color: 'rgba(255,255,255,0.45)',
                lineHeight: 1.7,
                maxWidth: '460px',
              }}>
                {core.length > 60 ? core.slice(0, 60) + '...' : core}
              </span>
            )}
          </div>
        </div>

        {/* 하단 */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingTop: '40px',
          borderTop: '1px solid rgba(255,255,255,0.07)',
        }}>
          {name ? (
            <span style={{ fontSize: '32px', color: 'rgba(255,255,255,0.5)' }}>
              {name}님의 사주
            </span>
          ) : (
            <span style={{ fontSize: '28px', color: 'rgba(255,255,255,0.25)' }}>
              사주팔자
            </span>
          )}
          <span style={{ fontSize: '24px', color: 'rgba(255,255,255,0.2)', letterSpacing: '0.05em' }}>
            drinkplace.kr
          </span>
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1080,
      fonts: fontConfig,
    },
  );
}
