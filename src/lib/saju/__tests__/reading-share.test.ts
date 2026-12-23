import { describe, it, expect } from 'vitest';
import { calcSajuServer } from '../server';
import { analyzeChart, daysFromJieOf } from '../chart';
import { publicChart } from '../public-chart';
import { calcSalyeong } from '../advanced';
import type { FourPillars } from '../engine';
import {
  estimateLines, paginate, pdfBlocks, readingCardText, readingFileName, sectionsVersion, PDF_PAGE,
} from '../reading-share';

const PARA = '너는 들어서는 순간 분위기가 환해지는 한낮의 태양 같은 사람이야. 하고 싶은 건 바로 움직여야 직성이 풀리잖아. 근데 그 열이 밖으로만 나가는 게 아니라 속에서도 계속 차올라.';
const BODY = `${PARA}\n\n${PARA}\n\n불을 식혀 줄 물 기운은 하나도 없어서 이렇게 봤어.\n\n이번 주에 찬물 한 잔 마시고 10분 뒤에 답해 봐.`;
const SECS = [
  { label: '총평', title: '한낮 태양 같은데 식힐 물이 없어', body: BODY },
  { label: '기질', title: '밝아 보이는데 속은 늘 조바심', body: BODY },
  { label: '오행', title: '땔감은 쌓였는데 불 끌 물이 없어', body: BODY },
  { label: '처방', title: '식히는 쪽을 채우고', body: `${PARA}\n\n${PARA}\n\n근거 문단.\n\n색: 검정 · 숫자: 1, 6 · 오늘 할 것: 걷기` },
];

/** 사령 계산 결과(오행 세력·신강약·격국·용신) — 경과일 숫자 자체는 빼고 비교 */
const advOf = (fp: FourPillars) => JSON.parse(JSON.stringify(analyzeChart(fp).advanced, (k, v) => (k === 'daysFromJie' ? undefined : v)));

describe('publicChart — 공개 원국에서 출생 날짜·시각 지우기', () => {
  const fp = calcSajuServer(1999, 4, 4, 5, 'male', 127, 0, 'midnight');
  const pub = publicChart(fp);

  it('출생 순간·양력 날짜·절입 시각이 원래 값과 다르다', () => {
    expect(pub.trace.birthUTC).not.toBe(fp.trace.birthUTC);
    expect(pub.trace.jieUTC).not.toBe(fp.trace.jieUTC);
    expect(pub.trace.effectiveSolarDate.month).toBe(0);
    expect(pub.trace.effectiveSolarDate.day).toBe(0);
    expect(JSON.stringify(pub)).not.toContain(fp.trace.birthUTC.slice(0, 10));
    expect(pub.daeun.every((d) => d.startMonths === 0)).toBe(true);
  });

  it('여덟 글자와 사령(당령신)·신강약·격국은 그대로', () => {
    expect([pub.year, pub.month, pub.day, pub.hour]).toEqual([fp.year, fp.month, fp.day, fp.hour]);
    expect(advOf(pub)).toEqual(advOf(fp));
  });

  it('사령이 바뀌는 경계 날짜들에서도 같은 당령신', () => {
    for (const [y, m, d] of [[1990, 1, 6], [1990, 1, 15], [2001, 7, 20], [2010, 10, 9], [1985, 12, 30]] as const) {
      const f = calcSajuServer(y, m, d, 12, 'female', 127, 0, 'midnight');
      const p = publicChart(f);
      expect(calcSalyeong(p.month.branch, daysFromJieOf(p)).stem).toBe(calcSalyeong(f.month.branch, daysFromJieOf(f)).stem);
      expect(advOf(p)).toEqual(advOf(f));
      expect(daysFromJieOf(p)).toBeGreaterThanOrEqual(daysFromJieOf(f));
    }
  });
});

describe('풀이 카드 글', () => {
  it('총평 제목이 맨 위, 나머지 섹션은 라벨·제목', () => {
    const t = readingCardText(SECS, 'tall');
    expect(t.headline).toBe('한낮 태양 같은데 식힐 물이 없어');
    expect(t.lead.length).toBeLessThanOrEqual(151);
    expect(t.more.map((m) => m.label)).toEqual(['기질', '오행', '처방']);
    expect(readingCardText(SECS, 'og').more).toEqual([]);
  });

  it('총평이 없으면 첫 섹션', () => {
    const t = readingCardText([{ label: '에너지', title: '든든한 하루', body: '좋아.' }], 'story');
    expect(t.headline).toBe('든든한 하루');
  });

  it('파일 이름', () => {
    expect(readingFileName('병술', 'full', 'pdf')).toBe('병술일주-종합사주.pdf');
    expect(readingFileName('갑자', 'career', 'png')).toBe('갑자일주-직업재물운.png');
  });

  it('글이 같으면 같은 표식, 바뀌면 다른 표식', () => {
    expect(sectionsVersion(SECS)).toBe(sectionsVersion([...SECS]));
    expect(sectionsVersion(SECS)).not.toBe(sectionsVersion(SECS.slice(1)));
  });
});

describe('PDF 쪽 나누기', () => {
  it('근거·해볼 것·처방까지 빠짐없이 싣는다', () => {
    const blocks = pdfBlocks(SECS);
    expect(blocks.filter((b) => b.kind === 'head')).toHaveLength(4);
    expect(blocks.some((b) => b.kind === 'para' && b.tone === 'action' && b.text.startsWith('해볼 것:'))).toBe(true);
    expect(blocks.some((b) => b.kind === 'para' && b.tone === 'remedy' && b.text.includes('검정'))).toBe(true);
  });

  it('나눠도 글자는 하나도 빠지지 않는다', () => {
    const many = Array.from({ length: 11 }, (_, i) => ({ ...SECS[i % SECS.length], label: `L${i}` }));
    const blocks = pdfBlocks(many);
    const pages = paginate(blocks);
    expect(pages.length).toBeGreaterThan(2);
    const flat = (bs: typeof blocks) => bs.map((b) => (b.kind === 'head' ? b.title : b.text)).join(' ').replace(/\s+/g, '');
    expect(flat(pages.flat())).toBe(flat(blocks));
  });

  it('"해볼 것" 한 줄이 다음 쪽 맨 위로 홀로 떨어지지 않는다', () => {
    // 문단 길이를 조금씩 바꿔 가며 쪽 경계가 여러 자리에 걸리게 한다
    for (let pad = 0; pad < 40; pad++) {
      const many = Array.from({ length: 11 }, (_, i) => ({
        ...SECS[i % SECS.length], label: `L${i}`,
        body: SECS[i % SECS.length].body.replace(/^/, '가나다라 마바사. '.repeat(pad % 9 + i % 3)),
      }));
      for (const page of paginate(pdfBlocks(many))) {
        const first = page[0];
        expect(first.kind === 'para' && (first.tone === 'action' || first.tone === 'remedy')).toBe(false);
      }
    }
  });

  it('제목이 쪽 맨 끝에 홀로 남지 않는다', () => {
    const many = Array.from({ length: 11 }, (_, i) => ({ ...SECS[i % SECS.length], label: `L${i}` }));
    for (const page of paginate(pdfBlocks(many))) expect(page[page.length - 1].kind).toBe('para');
  });

  it('줄 수 어림 — 한 줄 폭을 넘으면 줄이 는다', () => {
    const w = PDF_PAGE.width - PDF_PAGE.padX * 2;
    expect(estimateLines('짧은 글', 27, w)).toBe(1);
    expect(estimateLines(PARA, 27, w)).toBeGreaterThanOrEqual(2);
  });
});
