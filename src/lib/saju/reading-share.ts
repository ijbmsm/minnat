/**
 * 풀이 한 편을 남에게 보내는 꼴 — 카드 이미지와 PDF 가 같이 쓰는 순수 함수 (2026-12-22).
 *
 * 들어가는 것은 일주(나를 나타내는 두 글자)와 풀이 글뿐이다. 생년월일·시각·이름은 넣지 않는다.
 * 고민을 적고 받은 풀이는 첫 섹션이 고민에 답하며 시작한다 — 그래서 링크 미리보기(og)에는 풀이 카드를 쓰지 않고
 * (view 페이지 메타데이터), 공유 시트가 "고민에 대한 답이 들어 있다"고 알린다.
 * 그림은 /api/saju/card/[id], PDF 는 /api/saju/pdf/[id] 가 그린다.
 */
import { closingTodos, splitReadingBody } from '@/lib/saju/reading-body';

export interface ShareSection { label?: string; title: string; body: string; shape?: 'lmr' | 'todos' }

export const READING_TYPE_LABEL: Record<string, string> = {
  full: '종합 사주',
  love: '연애운',
  career: '직업·재물운',
  today: '오늘의 사주',
};

/** 카드 크기 — og 1200×630(카톡·링크 미리보기) · story 1080×1350(4:5 저장) · tall 1080×1920(9:16 스토리) */
export type ReadingCardFmt = 'og' | 'story' | 'tall';

export function readingCardSize(fmt: ReadingCardFmt): { width: number; height: number } {
  if (fmt === 'tall') return { width: 1080, height: 1920 };
  if (fmt === 'story') return { width: 1080, height: 1350 };
  return { width: 1200, height: 630 };
}

/** 처방 한 줄(색: … · 오늘 할 것: …)을 본문에서 뗀다 */
function stripRemedy(body: string): { text: string; remedy: string | null } {
  const lines = body.split('\n');
  const idx = lines.findIndex((l) => /^\s*["']?색\s*:/.test(l));
  if (idx < 0) return { text: body, remedy: null };
  return {
    text: lines.slice(0, idx).join('\n').trimEnd(),
    remedy: lines[idx].replace(/^\s*["']|["']\s*$/g, '').trim(),
  };
}

/** 마크다운 기호와 겹친 공백을 걷는다 */
export function plain(s: string): string {
  return s.replace(/[*_`#>]+/g, '').replace(/[ \t]+/g, ' ').trim();
}

/** 글자 수로 자르되 문장 중간이면 말줄임 */
export function clip(s: string, max: number): string {
  const t = plain(s).replace(/\s+/g, ' ');
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('요. '), cut.lastIndexOf('다. '));
  return end > max * 0.55 ? cut.slice(0, end + 1) : `${cut.trimEnd()}…`;
}

export interface ReadingCardText {
  /** 맨 위 큰 제목 — 총평 제목, 없으면 첫 섹션 제목 */
  headline: string;
  /** 제목 아래 두세 줄 */
  lead: string;
  /** 아래에 줄 세울 나머지 섹션 (번호 · 라벨 · 제목). 번호는 pdfBlocks 의 번호와 같다 */
  more: { no: number; label: string; title: string }[];
}

export function readingCardText(sections: ShareSection[], fmt: ReadingCardFmt): ReadingCardText {
  // pdfBlocks 와 같은 거름 — 본문이 있는 섹션만, 번호도 같은 순서로
  const secs = sections.filter((s) => s.body?.trim()).map((s, i) => ({ ...s, no: i + 1 }));
  const top = secs.find((s) => s.label === '총평') ?? secs[0];
  if (!top) return { headline: '', lead: '', more: [] };
  const { text } = stripRemedy(top.body ?? '');
  const leadParas = splitReadingBody(text, { shape: top.shape }).lead;
  const leadMax = fmt === 'og' ? 100 : fmt === 'story' ? 110 : 130;
  const moreMax = fmt === 'og' ? 0 : fmt === 'story' ? 3 : 4;
  return {
    headline: clip(top.title ?? '', 30),
    lead: clip(leadParas[0] ?? text, leadMax),
    more: secs
      .filter((s) => s !== top && s.title?.trim())
      .slice(0, moreMax)
      .map((s) => ({ no: s.no, label: plain(s.label ?? ''), title: clip(s.title, 20) })),
  };
}

// ───────────────────────── PDF 쪽 나누기 ─────────────────────────

export type PdfBlock =
  | { kind: 'head'; no: number; label: string; title: string }
  | { kind: 'para'; text: string; tone?: 'action' | 'why' | 'remedy' };

/** 섹션 → PDF 글 덩어리. 근거 문단도 넣는다 (PDF 는 간직용이라 접지 않는다) */
export function pdfBlocks(sections: ShareSection[]): PdfBlock[] {
  const out: PdfBlock[] = [];
  sections.filter((s) => s.body?.trim()).forEach((s, i) => {
    out.push({ kind: 'head', no: i + 1, label: plain(s.label ?? ''), title: plain(s.title ?? '') });
    const { text, remedy } = stripRemedy(s.body);
    // 풀이 끝의 해볼 것 편 — 줄마다 한 가지
    if (s.shape === 'todos') { for (const t of closingTodos(s.body)) out.push({ kind: 'para', text: plain(t), tone: 'action' }); return; }
    const parts = splitReadingBody(text, { hasRemedy: !!remedy, shape: s.shape });
    for (const p of parts.lead) out.push({ kind: 'para', text: plain(p) });
    for (const p of parts.why) out.push({ kind: 'para', text: plain(p), tone: 'why' });
    if (parts.action) out.push({ kind: 'para', text: `해볼 것: ${plain(parts.action)}`, tone: 'action' });
    if (remedy) out.push({ kind: 'para', text: `처방: ${plain(remedy)}`, tone: 'remedy' });
  });
  return out.filter((b) => b.kind === 'head' || b.text);
}

/** 쪽 배치에 쓰는 치수 (px, 1240×1754 = A4 150dpi) */
export const PDF_PAGE = {
  width: 1240,
  height: 1754,
  padX: 120,
  top: 150,
  bottom: 160,
  body: 27,
  lineHeight: 1.8,
  paraGap: 22,
  headLabel: 22,
  headTitle: 38,
  headGap: 64,
} as const;

/** 한글·한자 한 글자 폭 (em). Noto Sans·Serif KR 은 0.92 안팎 — 조금 넉넉하게 */
const HANGUL_EM = 0.95;

/** 한 줄 폭에 대한 글자 폭 추정 (em). 한글·한자 HANGUL_EM, 공백 0.28, 그 밖 0.58 */
function emWidth(text: string): number {
  let w = 0;
  for (const ch of text) {
    if (/[\u3131-\uD7A3\u4E00-\u9FFF]/.test(ch)) w += HANGUL_EM;
    else if (ch === ' ') w += 0.28;
    else w += 0.58;
  }
  return w;
}

/** 문단이 몇 줄이 되는지 넉넉하게 — 낱말 단위로 줄을 넘기니 끝에 남는 칸을 더해 본다 */
export function estimateLines(text: string, fontPx: number, widthPx: number): number {
  const perLine = widthPx / fontPx;
  let lines = 1;
  let cur = 0;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const w = emWidth(word);
    const add = cur === 0 ? w : w + 0.28;
    if (cur + add > perLine) {
      if (w > perLine) {
        // 한 낱말이 한 줄보다 길면 글자 단위로 넘친다
        lines += Math.floor((cur + add) / perLine);
        cur = (cur + add) % perLine;
      } else {
        lines += 1;
        cur = w;
      }
    } else {
      cur += add;
    }
  }
  return lines;
}

function blockHeight(b: PdfBlock): number {
  const P = PDF_PAGE;
  const width = P.width - P.padX * 2;
  if (b.kind === 'head') {
    const titleLines = estimateLines(b.title, P.headTitle, width);
    return P.headGap + P.headLabel * 1.6 + 10 + titleLines * P.headTitle * 1.4 + 18;
  }
  const size = b.tone === 'why' ? P.body - 2 : P.body;
  return estimateLines(b.text, size, width) * size * P.lineHeight + P.paraGap;
}

/** 문장 경계로 둘로 나눈다 — 앞쪽이 maxLines 안에 들어가게 */
function splitPara(text: string, size: number, width: number, maxLines: number): [string, string] | null {
  const sentences = text.split(/(?<=[.!?。])\s+/);
  if (sentences.length < 2) return null;
  let k = 0;
  for (let i = 0; i < sentences.length - 1; i++) {
    if (estimateLines(sentences.slice(0, i + 1).join(' '), size, width) > maxLines) break;
    k = i + 1;
  }
  if (!k) return null;
  return [sentences.slice(0, k).join(' '), sentences.slice(k).join(' ')];
}

/**
 * 덩어리를 쪽에 나눠 담는다. 어림값이 실제보다 크게 나오게 잡아서(여유 1%, 낱말 상자로 그려 어림과 실제가 거의 같다) 글이 쪽 밖으로 잘리지 않는다.
 * 제목은 홀로 쪽 끝에 남지 않게 다음 문단과 같이 넘긴다. "해볼 것" 한 줄도 홀로 다음 쪽에 떨어지지 않게 앞 문단과 같이 넘긴다.
 * 첫 쪽(표지 다음)부터 본문이다.
 */
export function paginate(blocks: PdfBlock[]): PdfBlock[][] {
  const P = PDF_PAGE;
  const capacity = (P.height - P.top - P.bottom) * 0.99;
  const pages: PdfBlock[][] = [];
  let page: PdfBlock[] = [];
  let used = 0;
  const queue = [...blocks];
  while (queue.length) {
    const b = queue.shift()!;
    let h = blockHeight(b);
    // 쪽 맨 위의 제목은 위 여백을 덜 쓴다
    if (b.kind === 'head' && page.length === 0) h -= P.headGap - 10;
    // "해볼 것" 한 줄만 다음 쪽 맨 위로 떨어지지 않게 — 이 문단은 들어가는데 바로 뒤 해볼 것이 안 들어가면
    // 이 문단부터 다음 쪽으로 넘긴다 (2026-12-23, 자동으로 만든 PDF 티가 나던 곳)
    const after = queue[0];
    if (b.kind === 'para' && b.tone !== 'action' && b.tone !== 'remedy' && page.length > 0
      && after?.kind === 'para' && (after.tone === 'action' || after.tone === 'remedy')) {
      const both = h + blockHeight(after) - P.paraGap;
      if (used + both > capacity && used + h - P.paraGap <= capacity && both <= capacity * 0.6) {
        const carry: PdfBlock[] = [b];
        // 제목만 쪽 끝에 남지 않게 같이 넘긴다
        if (page[page.length - 1].kind === 'head') carry.unshift(page.pop()!);
        queue.unshift(...carry);
        if (page.length) pages.push(page);
        page = [];
        used = 0;
        continue;
      }
    }
    const nextH = b.kind === 'head' && queue[0] ? Math.min(blockHeight(queue[0]), P.body * P.lineHeight * 3) : 0;
    // 문단 아래 간격은 쪽 끝에서는 보이지 않으니 들어가는지 볼 때 뺀다
    const tail = b.kind === 'para' && !nextH ? P.paraGap : 0;
    if (used + h + nextH - tail <= capacity) {
      page.push(b);
      used += h;
      continue;
    }
    if (b.kind === 'para' && page.length > 0) {
      const size = b.tone === 'why' ? P.body - 2 : P.body;
      const width = P.width - P.padX * 2;
      const left = Math.floor((capacity - used - P.paraGap) / (size * P.lineHeight));
      const split = left >= 2 ? splitPara(b.text, size, width, left) : null;
      if (split) {
        page.push({ ...b, text: split[0] });
        queue.unshift({ ...b, text: split[1] });
      } else {
        queue.unshift(b);
      }
    } else if (page.length === 0) {
      // 빈 쪽에도 안 들어가는 덩어리 — 그대로 싣는다 (문단 하나가 한 쪽을 넘는 일은 없다)
      page.push(b);
      used += h;
      continue;
    } else {
      queue.unshift(b);
    }
    pages.push(page);
    page = [];
    used = 0;
  }
  if (page.length) pages.push(page);
  return pages;
}

/** 쪽에 쓰인 글자 모음 — 글꼴을 이 글자만 잘라 받는다 */
export function pageText(page: PdfBlock[]): string {
  return page.map((b) => (b.kind === 'head' ? `${b.no}${b.label}${b.title}` : b.text)).join('');
}

/** 내려받는 파일 이름 — "병술일주-종합사주.pdf" */
export function readingFileName(pillar: string, type: string, ext: 'pdf' | 'png'): string {
  const label = (READING_TYPE_LABEL[type] ?? '사주풀이').replace(/[·\s]/g, '');
  return `${pillar}일주-${label}.${ext}`;
}

// ───────────────────────── 주소 ─────────────────────────

export function readingViewPath(id: string): string {
  return `/saju/view/${id}`;
}

/** 카드 주소 — v 는 풀이 글이 바뀌면(다시 풀이받기) 달라져서 옛 그림을 쥐고 있지 않게 한다 */
export function readingCardPath(id: string, fmt: 'og' | 'story' | 'tall', v?: string): string {
  return `/api/saju/card/${id}?fmt=${fmt}${v ? `&v=${v}` : ''}`;
}

/** dl=1 이면 내려받기(attachment), 없으면 브라우저에서 연다 */
export function readingPdfPath(id: string, v?: string, dl = false): string {
  const q = new URLSearchParams();
  if (dl) q.set('dl', '1');
  if (v) q.set('v', v);
  const s = q.toString();
  return `/api/saju/pdf/${id}${s ? `?${s}` : ''}`;
}

/** 풀이 글로 짧은 표식 — 같은 글이면 같은 값 */
export function sectionsVersion(sections: { title: string; body: string }[] | null | undefined): string {
  const s = (sections ?? []).map((x) => `${x.title}|${x.body?.length ?? 0}`).join('#');
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/**
 * 카드·PDF 주소가 정해진 꼴인지 — 아니면 정해진 주소(검색어 순서·v 값까지)를 돌려준다.
 * 아무 v 나 붙여 CDN 캐시를 비켜 가며 그림을 계속 새로 굽게 하는 일을 막는다.
 */
export function canonicalShareSearch(params: URLSearchParams, want: Record<string, string | null>): string | null {
  const q = new URLSearchParams();
  for (const [k, val] of Object.entries(want)) if (val !== null) q.set(k, val);
  return params.toString() === q.toString() ? null : q.toString();
}
