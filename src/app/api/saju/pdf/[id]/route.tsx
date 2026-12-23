/**
 * GET /api/saju/pdf/[id] — 풀이 한 편을 A4 PDF 로 (2026-12-22).
 *
 * 쪽마다 그림(PNG)으로 구워 pdf-lib 으로 묶는다. 한글 글꼴을 PDF 에 심지 않아도 되고,
 * 카드와 같은 글꼴·그림으로 보인다(글자 검색은 안 된다). 공개 로더로 읽어서 출생정보는 들어가지 않는다.
 * 쪽마다 한지 결(JPG, PDF 에 한 번만 넣는다)을 깔고 그 위에 글자·그림 층(투명 PNG)을 얹는다 — 크기를 줄이려고.
 * ?dl=1 이면 내려받기(attachment), 아니면 브라우저에서 바로 연다(카톡 안 브라우저용).
 */
import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';
import { PDFDocument, rgb } from 'pdf-lib';
import type { ReactElement } from 'react';
import { loadPublicReading } from '@/lib/saju/reading-public';
import { iljuCard } from '@/lib/saju/ilju';
import { sumukAnimalPath, sumukLogoPath, sumukPaperPath } from '@/app/api/saju/og/sumuk-card';
import {
  PDF_PAGE, READING_TYPE_LABEL, canonicalShareSearch, paginate, pdfBlocks, readingCardText, readingFileName, sectionsVersion,
} from '@/lib/saju/reading-share';
import { fontEntry, loadBytes, loadGoogleFont, loadImage, type OgFont } from '@/lib/saju/og-assets';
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
  const cover = { c, typeLabel, text: coverCard, dateLabel: kstDateLabel(reading.created_at) };
  const pages = paginate(pdfBlocks(reading.ai_sections));

  const coverT = coverText(cover);
  const pageT = pages.map((blocks) => bodyPageText({ blocks, header }));
  const allSerif = uniq(coverT.serif + pageT.map((t) => t.serif).join(''));
  const allBody = uniq(coverT.body + pageT.map((t) => t.body).join(''));

  const [paper, animal, logo, shared] = await Promise.all([
    loadBytes(req.url, sumukPaperPath),
    loadImage(req.url, sumukAnimalPath(c)),
    loadImage(req.url, sumukLogoPath),
    Math.max(allSerif.length, allBody.length) <= ONE_SHOT_CHARS ? fontsFor(allSerif, allBody) : Promise.resolve(null),
  ]);

  const images = await inBatches([
    async () => png(renderCover({ ...cover, animal, logo, serif: SERIF, body: SANS }), shared ?? await fontsFor(coverT.serif, coverT.body)),
    ...pages.map((blocks, i) => async () => png(
      renderBodyPage({ blocks, pageNo: i + 1, pageCount: pages.length, header, serif: SERIF, body: SANS }),
      shared ?? await fontsFor(pageT[i].serif, pageT[i].body),
    )),
  ], PARALLEL);

  const doc = await PDFDocument.create();
  doc.setTitle(`${header} — 술자리 사주`);
  doc.setCreator('drinkplace.kr');
  doc.setProducer('drinkplace.kr');

  // 모든 쪽: 한지색 → 한지 결(JPG 한 번만 넣고 쪽마다 타일로 깐다) → 글자·그림 층(투명 PNG)
  let paperImg: Awaited<ReturnType<typeof doc.embedJpg>> | null = null;
  if (paper) {
    try { paperImg = await doc.embedJpg(paper); } catch { /* 결이 깨졌으면 단색 한지 */ }
  }
  // 한지 결 한 장(1120px)이 쪽 그림 1240px 폭에서 차지하는 크기 (pt)
  const tile = (1120 / PDF_PAGE.width) * A4.w;
  for (const bytes of images) {
    const page = doc.addPage([A4.w, A4.h]);
    page.drawRectangle({ x: 0, y: 0, width: A4.w, height: A4.h, color: rgb(0.953, 0.933, 0.89) });
    if (paperImg) {
      for (let y = A4.h; y > 0; y -= tile) for (let x = 0; x < A4.w; x += tile) page.drawImage(paperImg, { x, y: y - tile, width: tile, height: tile });
    }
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
