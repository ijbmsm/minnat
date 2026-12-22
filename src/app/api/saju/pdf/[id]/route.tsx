/**
 * GET /api/saju/pdf/[id] — 풀이 한 편을 A4 PDF 로 (2026-12-22).
 *
 * 쪽마다 그림(PNG)으로 구워 pdf-lib 으로 묶는다. 한글 글꼴을 PDF 에 심지 않아도 되고,
 * 카드와 같은 글꼴·그림으로 보인다(글자 검색은 안 된다). 공개 로더로 읽어서 출생정보는 들어가지 않는다.
 * 표지는 먹물 그림(JPG)을 PDF 에 바로 깔고 그 위에 어둡게 누르는 층·글자 층(투명 PNG)을 얹는다 — 크기를 줄이려고.
 * ?dl=1 이면 내려받기(attachment), 아니면 브라우저에서 바로 연다(카톡 안 브라우저용).
 */
import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';
import { PDFDocument, rgb } from 'pdf-lib';
import type { ReactElement } from 'react';
import { loadPublicReading } from '@/lib/saju/reading-public';
import { iljuCard } from '@/lib/saju/ilju';
import { artPath } from '@/app/api/saju/og/art-card';
import {
  PDF_PAGE, READING_TYPE_LABEL, canonicalShareSearch, paginate, pdfBlocks, readingCardText, readingFileName, sectionsVersion,
} from '@/lib/saju/reading-share';
import { fontEntry, loadBytes, loadGoogleFont, type OgFont } from '@/lib/saju/og-assets';
import { bodyPageText, coverText, renderBodyPage, renderCover } from '../pdf-pages';

export const runtime = 'nodejs';
export const maxDuration = 30;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** 한 번에 잘라 받을 글자 수 상한 — 넘으면 쪽마다 따로 받는다 (주소 길이) */
const ONE_SHOT_CHARS = 1200;
/** 동시에 굽는 쪽 수 — 메모리·CPU 를 한꺼번에 쓰지 않게 */
const PARALLEL = 3;
/** A4 (pt) */
const A4 = { w: 595.28, h: 841.89 };

const uniq = (s: string) => Array.from(new Set(Array.from(s))).join('');

/** 사람이 읽는 날짜 — 풀이를 받은 날 (KST). 생일이 아니다 */
function kstDateLabel(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 9 * 3_600_000);
  return `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`;
}

async function fontsFor(serifText: string, bodyText: string): Promise<OgFont[]> {
  const [serif, sans, sansBold] = await Promise.all([
    loadGoogleFont('Noto Serif KR', serifText, 600),
    loadGoogleFont('Noto Sans KR', bodyText, 400),
    loadGoogleFont('Noto Sans KR', bodyText, 600),
  ]);
  return [...fontEntry('NotoSerifKR', serif, 600), ...fontEntry('NotoSansKR', sans, 400), ...fontEntry('NotoSansKR', sansBold, 600)];
}

const SERIF = 'NotoSerifKR, NotoSansKR, serif';
const SANS = 'NotoSansKR, NotoSerifKR, sans-serif';

async function png(node: ReactElement, fonts: OgFont[]): Promise<Uint8Array> {
  const res = new ImageResponse(node, { width: PDF_PAGE.width, height: PDF_PAGE.height, fonts });
  return new Uint8Array(await res.arrayBuffer());
}

/** 한꺼번에 n 개씩만 돌린다 */
async function inBatches<T>(jobs: (() => Promise<T>)[], n: number): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < jobs.length; i += n) out.push(...await Promise.all(jobs.slice(i, i + n).map((j) => j())));
  return out;
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return new Response('not found', { status: 404 });
  const reading = await loadPublicReading(id);
  if (!reading?.ai_sections?.length) return new Response('not found', { status: 404 });

  // 주소는 dl 과 풀이 글 표식(v)만 — 다르면 정해진 주소로 (캐시를 비켜 가며 새로 굽지 못하게)
  const url = new URL(req.url);
  const dl = url.searchParams.get('dl') === '1';
  const search = canonicalShareSearch(url.searchParams, { dl: dl ? '1' : null, v: sectionsVersion(reading.ai_sections) });
  if (search !== null) return Response.redirect(`${url.origin}${url.pathname}?${search}`, 308);

  const c = iljuCard(reading.chart.day.stem, reading.chart.day.branch);
  const typeLabel = READING_TYPE_LABEL[reading.type] ?? '사주 풀이';
  const header = `${c.pillar} 일주 · ${typeLabel}`;
  const coverCard = readingCardText(reading.ai_sections, 'tall');
  const written = reading.ai_sections.filter((s) => s.body?.trim()).length;
  const cover = {
    c, typeLabel, text: coverCard, dateLabel: kstDateLabel(reading.created_at),
    restCount: Math.max(0, written - 1 - coverCard.more.length),
  };
  const pages = paginate(pdfBlocks(reading.ai_sections));

  const coverT = coverText(cover);
  const pageT = pages.map((blocks) => bodyPageText({ blocks, header }));
  const allSerif = uniq(coverT.serif + pageT.map((t) => t.serif).join(''));
  const allBody = uniq(coverT.body + pageT.map((t) => t.body).join(''));

  const [art, shared] = await Promise.all([
    loadBytes(req.url, artPath('ink', c.cycleNo, 'story')),
    Math.max(allSerif.length, allBody.length) <= ONE_SHOT_CHARS ? fontsFor(allSerif, allBody) : Promise.resolve(null),
  ]);

  const images = await inBatches([
    async () => png(renderCover({ ...cover, serif: SERIF, body: SANS }), shared ?? await fontsFor(coverT.serif, coverT.body)),
    ...pages.map((blocks, i) => async () => png(
      renderBodyPage({ blocks, pageNo: i + 1, pageCount: pages.length, header, serif: SERIF, body: SANS }),
      shared ?? await fontsFor(pageT[i].serif, pageT[i].body),
    )),
  ], PARALLEL);

  const doc = await PDFDocument.create();
  doc.setTitle(`${header} — 술자리 사주`);
  doc.setCreator('drinkplace.kr');
  doc.setProducer('drinkplace.kr');

  // 표지: 먹물 그림(4:5)을 쪽 높이에 맞춰 가운데에 → 어둡게 → 글자 층
  const coverPage = doc.addPage([A4.w, A4.h]);
  coverPage.drawRectangle({ x: 0, y: 0, width: A4.w, height: A4.h, color: rgb(0.04, 0.03, 0.027) });
  if (art) {
    try {
      const jpg = await doc.embedJpg(art);
      const w = (A4.h * jpg.width) / jpg.height;
      coverPage.drawImage(jpg, { x: (A4.w - w) / 2, y: 0, width: w, height: A4.h });
      coverPage.drawRectangle({ x: 0, y: 0, width: A4.w, height: A4.h, color: rgb(0.04, 0.03, 0.027), opacity: 0.74 });
    } catch { /* 그림이 깨졌으면 단색 표지 */ }
  }
  coverPage.drawImage(await doc.embedPng(images[0]), { x: 0, y: 0, width: A4.w, height: A4.h });

  for (const bytes of images.slice(1)) {
    const page = doc.addPage([A4.w, A4.h]);
    page.drawImage(await doc.embedPng(bytes), { x: 0, y: 0, width: A4.w, height: A4.h });
  }
  const out = await doc.save();

  const name = readingFileName(c.pillar, reading.type, 'pdf');
  return new Response(Buffer.from(out), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${dl ? 'attachment' : 'inline'}; filename="reading.pdf"; filename*=UTF-8''${encodeURIComponent(name)}`,
      'Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
      'X-Robots-Tag': 'noindex',
    },
  });
}
