/**
 * GET /api/saju/card/[id]?fmt=og|story|tall — 풀이 한 편의 공유 카드 (2026-12-22).
 *   og    1200×630  카톡·링크 미리보기 (/saju/view/[id] 의 og:image)
 *   story 1080×1350 저장·피드
 *   tall  1080×1920 인스타·카톡 스토리
 * 공개 로더(reading-public.ts)로 읽어서 출생정보는 애초에 손에 없다. 그림에는 일주와 풀이 글만 들어간다.
 */
import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';
import { loadPublicReading } from '@/lib/saju/reading-public';
import { iljuCard } from '@/lib/saju/ilju';
import { sumukAnimalPath, sumukLogoPath, sumukPaperPath } from '@/app/api/saju/og/sumuk-card';
import {
  READING_TYPE_LABEL, canonicalShareSearch, readingCardSize, readingCardText, sectionsVersion, type ReadingCardFmt,
} from '@/lib/saju/reading-share';
import { fontEntry, loadGoogleFont, loadImage } from '@/lib/saju/og-assets';
import { renderReadingCard, readingCardBodyText, readingCardSerifText } from '../reading-card';

export const runtime = 'nodejs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return new Response('not found', { status: 404 });
  const url = new URL(req.url);
  const raw = url.searchParams.get('fmt');
  const fmt: ReadingCardFmt = raw === 'story' || raw === 'tall' ? raw : 'og';

  const reading = await loadPublicReading(id);
  if (!reading?.ai_sections?.length) return new Response('not found', { status: 404 });
  // 주소는 fmt 와 풀이 글 표식(v)만 — 다르면 정해진 주소로 보낸다 (캐시를 비켜 가며 새로 굽지 못하게)
  const search = canonicalShareSearch(url.searchParams, { fmt, v: sectionsVersion(reading.ai_sections) });
  if (search !== null) return Response.redirect(`${url.origin}${url.pathname}?${search}`, 308);

  const c = iljuCard(reading.chart.day.stem, reading.chart.day.branch);
  const typeLabel = READING_TYPE_LABEL[reading.type] ?? '사주 풀이';
  const text = readingCardText(reading.ai_sections, fmt);
  const base = req.url;
  const [serif, body, paper, animal, logo] = await Promise.all([
    loadGoogleFont('Noto Serif KR', readingCardSerifText({ c, typeLabel, text }), 600),
    loadGoogleFont('Noto Sans KR', readingCardBodyText({ c, text }), 500),
    loadImage(base, sumukPaperPath),
    loadImage(base, sumukAnimalPath(c)),
    loadImage(base, sumukLogoPath),
  ]);
  const fonts = [...fontEntry('NotoSerifKR', serif, 600), ...fontEntry('NotoSansKR', body, 500)];

  return new ImageResponse(
    renderReadingCard({
      c, typeLabel, text, fmt, assets: { paper, animal, logo },
      serif: serif ? 'NotoSerifKR, NotoSansKR, serif' : 'NotoSansKR, serif',
      body: body ? 'NotoSansKR, NotoSerifKR, sans-serif' : 'NotoSerifKR, sans-serif',
    }),
    {
      ...readingCardSize(fmt),
      fonts,
      // "다시 풀이받기"로 글이 바뀔 수 있어 길게 쥐지 않는다
      headers: { 'Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400', 'X-Robots-Tag': 'noindex' },
    },
  );
}
