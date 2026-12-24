import { describe, expect, it } from 'vitest';
import { calcSajuServer } from '../server';
import { analyzeChart } from '../chart';
import { flowInputFromChart } from '../flow';
import { findJargon } from '../barnum';
import { factIndex, report2027Of, teaserOf } from '../report2027';
import { deferWithoutMonth, fallbackMonth, isCommand, lineProblem, reportQuality, reportUserMessage, validateReport } from '../report2027-prompt';
import { shareAtLeast, topPercentOf } from '../report2027-percentile';
import { SAMPLE_BIRTH, SAMPLE_TEXT } from '../report2027-sample';
import { reportDataFor } from '../report2027-server';
import { checkFeedback, payappState } from '../paywall/payapp';

const dataFor = (y: number, m: number, d: number, h: number | null, s: 'male' | 'female') => {
  const fp = calcSajuServer(y, m, d, h, s, 127, 0, 'midnight');
  return report2027Of(flowInputFromChart(analyzeChart(fp), s), { hourKnown: h !== null });
};
const sample = () => dataFor(SAMPLE_BIRTH.year, SAMPLE_BIRTH.month, SAMPLE_BIRTH.day, SAMPLE_BIRTH.hour, SAMPLE_BIRTH.sex);

describe('2027 새해 운세 계산', () => {
  it('같은 사주면 같은 결과 (버전 따라 결론이 뒤집히지 않게)', () => {
    expect(JSON.stringify(sample())).toBe(JSON.stringify(sample()));
  });

  it('근거 문장에 명리 용어가 새지 않는다 — 생일 120개', () => {
    let seed = 11;
    const r = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    for (let i = 0; i < 120; i++) {
      const d = dataFor(1960 + Math.floor(r() * 50), 1 + Math.floor(r() * 12), 1 + Math.floor(r() * 28), r() < 0.3 ? null : Math.floor(r() * 24), r() < 0.5 ? 'male' : 'female');
      for (const f of factIndex(d).values()) if (!f.id.startsWith('T.')) expect(findJargon(f.text), f.text).toEqual([]);
      expect(d.months).toHaveLength(12);
    }
  });

  it('맛보기에는 글이 없고 계산값만 있다', () => {
    const t = teaserOf(sample());
    expect(t.totals).toHaveLength(12);
    expect(t.lockedTitles.length).toBeGreaterThanOrEqual(4);
    expect(JSON.stringify(t)).not.toMatch(/해볼 것/);
  });

  it('맛보기는 분야별 좋은 달·바뀌는 달 숫자를 내보내지 않는다 (무료가 결론을 다 주지 않게)', () => {
    const d = sample();
    const t = teaserOf(d);
    for (const lt of t.lockedTitles) expect(lt.title, lt.title).not.toMatch(/\d+\s*월/);
    expect(t.taste.month).toBe([...d.months].sort((a, b) => b.scores.total - a.scores.total || a.month - b.month)[0].month);
    expect(t.taste.scores.money).toBe(d.months[t.taste.month - 1].scores.money);
  });

  it('상위 % 는 엔진 분포표에서 — 높을수록 작고, 가운데 아래면 숫자를 안 붙인다', () => {
    expect(shareAtLeast(59)).toBeGreaterThan(shareAtLeast(65));
    expect(topPercentOf(59)).toBe(32); // 2026-12-24 총운 식을 바꾸고 표를 다시 만들었다 (24 → 32)
    expect(topPercentOf(40)).toBeNull();
    expect(topPercentOf(99)).toBe(1);
  });
});

describe('근거 검사기', () => {
  const d = sample();

  it('할 것은 권하는 말이어야 한다', () => {
    expect(isCommand('6월에 몰아 잡아.')).toBe(true);
    expect(isCommand('손대지 마.')).toBe(true);
    expect(isCommand('6월에 몰아 잡는 게 좋아.')).toBe(false);
    expect(isCommand('먼저 손 들어 봐.')).toBe(false);
    expect(isCommand('6월에 몰아 잡는 게 좋아요.')).toBe(false);
    expect(isCommand('5월 첫 주에 시작해 보세요.')).toBe(false);
    expect(isCommand('6월에 몰아 잡으세요.')).toBe(true);
  });

  it('고른 상황은 프롬프트에 들어가고, 안 고르면 빠진다', () => {
    expect(reportUserMessage(d, 'student')).toMatch(/<reader>.*학생/);
    expect(reportUserMessage(d, null)).not.toMatch(/<reader>/);
  });

  it('샘플 풀이는 한 문장도 지워지지 않는다', () => {
    const { dropped, text } = validateReport(SAMPLE_TEXT, d);
    expect(dropped).toEqual([]);
    const q = reportQuality(text, dropped);
    expect(q.jargon).toBeLessThanOrEqual(7); // 1.2.0: 풀어 쓴 용어만, 몇 군데
    expect(q.commandTodos).toBe(0);
    expect(q.universalAvg).toBeLessThanOrEqual(0.5);
  });

  it('근거에 없는 달을 말하면 지운다', () => {
    expect(lineProblem({ t: '3월에 큰돈이 들어와.', b: ['M06.money.1'] }, d, [])).toMatch(/3월/);
  });
  it('없는 근거 id 는 지운다', () => {
    expect(lineProblem({ t: '좋은 해야.', b: ['M13.money.0'] }, d, [])).toMatch(/없는 근거/);
  });
  it('근거 없는 문장은 지운다', () => {
    expect(lineProblem({ t: '좋은 해야.', b: [] }, d, [])).toBe('근거 없음');
  });
  it('명리 용어를 쓰면 지운다', () => {
    expect(lineProblem({ t: '정재가 들어와서 돈이 붙어.', b: ['Y.money.0'] }, d, [])).toMatch(/용어/);
  });
  it('2027 밖 연도는 10년 흐름 근거가 있을 때만', () => {
    expect(lineProblem({ t: '2029년에 크게 좋아져.', b: ['Y.score'] }, d, [])).toMatch(/2029/);
  });
  it('번역투는 지운다', () => {
    expect(lineProblem({ t: '6월에 태어났다고 치고 보면 좋아.', b: ['M06.total.score'] }, d, [])).toBe('번역투');
  });
  it('빠진 달은 계산값 문장으로 채우고, 그 문장도 검사를 통과한다', () => {
    const { text, dropped } = validateReport({ ...SAMPLE_TEXT, months: SAMPLE_TEXT.months.slice(0, 5) }, d);
    expect(text.months).toHaveLength(12);
    expect(dropped.filter(x => x.why === '달 빠짐')).toHaveLength(7);
    for (let m = 1; m <= 12; m++) {
      const fb = fallbackMonth(d, m);
      expect(lineProblem(fb.line, d, [m])).toBeNull();
      expect(lineProblem(fb.todo, d, [m])).toBeNull();
    }
  });
  it('미루라는 문장은 다른 달 숫자만 떼고 살린다 (2026-12-24 — 통째로 지워져 판박이 문장이 들어갔다)', () => {
    expect(deferWithoutMonth('이직 제안이 와도 5월에는 답을 미루고 6월 이후에 정하는 게 좋아요.')).toBe('이직 제안이 와도 5월에는 답을 미루고 그 뒤에 정하는 게 좋아요.');
    expect(deferWithoutMonth('연봉이나 부서 이동 같은 큰 얘기는 6월을 피해 7월 이후로 미루는 게 좋아요.')).toBe('연봉이나 부서 이동 같은 큰 얘기는 6월을 피해 그 뒤로 미루는 게 좋아요.');
    expect(deferWithoutMonth('부서 이동 얘기가 나오면 9월에는 조건만 적어 두고 결정은 10월로 미루는 게 좋아요.')).toBe('부서 이동 얘기가 나오면 9월에는 조건만 적어 두고 결정은 그 뒤로 미루는 게 좋아요.');
    // 미루는 말이 없는 문장은 손대지 않는다 — 근거 없는 달 얘기는 검사가 지운다
    expect(deferWithoutMonth('6월 이후에 큰돈이 들어와요.')).toBe('6월 이후에 큰돈이 들어와요.');
  });
  it('기본 할 것은 그달 점수에 맞춘다 — 셋 다 낮은 달에 일을 잡으라고 하지 않는다', () => {
    const texts = new Set<string>();
    for (let m = 1; m <= 12; m++) {
      const fb = fallbackMonth(d, m);
      const sc = d.months.find(x => x.month === m)!.scores;
      const top = Math.max(sc.career, sc.money, sc.love);
      if (top < 50) { expect(fb.todo.t).toContain('보통 아래'); expect(fb.todo.t).not.toContain('먼저 잡아'); }
      if (top >= 55) expect(fb.todo.t).toContain('이달 안에');
      expect(fb.todo.t).not.toContain('그쪽 일을 먼저 잡아 보세요');
      texts.add(fb.todo.t.replace(/\d+월/, ''));
    }
    expect(texts.size).toBeGreaterThan(1);
  });
  it('엉뚱한 응답이 와도 빈칸 없이 그린다', () => {
    const { text } = validateReport('nope', d);
    expect(text.months).toHaveLength(12);
    expect(Object.keys(text.domains)).toEqual(['career', 'money', 'love']);
  });
});

describe('페이앱 통보 검증', () => {
  const cfg = { userid: 'u', linkkey: 'k', linkval: 'v' };
  const id = 'sj_report2027_mabc12_0123456789ab';
  const form = { userid: 'u', linkkey: 'k', linkval: 'v', var1: id, price: '3900', pay_state: '4', mul_no: '99' };
  it('맞으면 결제완료', () => {
    expect(checkFeedback(form, cfg, { amount: 3900 })).toEqual({ ok: true, orderId: id, state: 'paid', mulNo: '99' });
  });
  it('금액·키가 다르면 거절', () => {
    expect(checkFeedback({ ...form, price: '100' }, cfg, { amount: 3900 }).reason).toBe('price');
    expect(checkFeedback({ ...form, linkval: 'x' }, cfg, { amount: 3900 }).reason).toBe('link');
    expect(checkFeedback(form, cfg, null).reason).toBe('no_order');
  });
  it('상태 코드', () => {
    expect(payappState(4)).toBe('paid');
    expect(payappState('9')).toBe('refunded');
    expect(payappState(16)).toBe('cancelled');
    expect(payappState(10)).toBe('waiting');
  });
});

describe('페이앱 결제창이 막히지 않게', () => {
  it('CSP script-src 에 lite.payapp.kr 이 있다', async () => {
    const fs = await import('node:fs');
    const src = fs.readFileSync('next.config.ts', 'utf8');
    const line = src.split('\n').find(l => l.includes('"script-src'));
    expect(line).toContain('https://lite.payapp.kr');
  });
});

describe("payapp order params (2026-12-23 첫 시험)", () => {
  it("sends the payment SMS and brings this tab back after it", async () => {
    const fs = await import("node:fs");
    const src = fs.readFileSync("src/app/api/pay/payapp/order/route.ts", "utf8");
    expect(src).not.toMatch(/smsuse:\s*'n'/);
    expect(src).toMatch(/redirect:\s*'self'/);
    expect(src).toMatch(/redirecturl:/);
    const page = fs.readFileSync("src/components/saju-2027-report-page.tsx", "utf8");
    expect(page).toContain('"redirect", "redirecturl"');
  });
});

describe('말투 (1.2.0 해요체)', () => {
  const d = reportDataFor({ ...SAMPLE_BIRTH, dayBoundaryRule: 'midnight' });
  it('반말이나 "~로 봐요" 로 끝나면 지운다', () => {
    expect(lineProblem({ t: '6월은 돈이 제일 좋아.', b: ['M06.money.score'] }, d, [6])).toBe('말투');
    expect(lineProblem({ t: '6월은 좋은 달로 봐요.', b: ['M06.money.score'] }, d, [6])).toBe('말투');
    expect(lineProblem({ t: '6월은 돈이 가장 좋아요.', b: ['M06.money.score'] }, d, [6])).toBeNull();
  });
  it('제목 한 줄은 명사로 끝나도 된다', () => {
    const { text } = validateReport({ ...SAMPLE_TEXT, headline: { t: '상반기에 힘을 몰아 쓰는 해', b: ['Y.turn.up'] } }, d);
    expect(text.headline.t).toBe('상반기에 힘을 몰아 쓰는 해');
  });
  it('샘플은 달마다 문장 셋(line·more·todo)이 다 남는다', () => {
    const { text } = validateReport(SAMPLE_TEXT, d);
    expect(text.months.every(m => m.more)).toBe(true);
    expect(text.summary.length).toBeGreaterThanOrEqual(3);
  });
});


describe('용어는 풀어서만 (1.5.0 쉬운 뜻(이름))', () => {
  const d = reportDataFor({ ...SAMPLE_BIRTH, dayBoundaryRule: 'midnight' });
  it('T 근거를 달고 괄호로 풀면 통과, 아니면 지운다', () => {
    expect(lineProblem({ t: '2월은 독특한 생각·직감(편인)이 들어오는 달이에요.', b: ['T.M02'] }, d, [2])).toBeNull();
    expect(lineProblem({ t: '2월은 편인(독특한 생각·직감)이 들어오는 달이에요.', b: ['T.M02'] }, d, [2])).toMatch(/용어/);
    expect(lineProblem({ t: '2월은 편인이 들어오는 달이에요.', b: ['T.M02'] }, d, [2])).toMatch(/용어/);
    expect(lineProblem({ t: '2월은 독특한 생각·직감(편인)이 들어오는 달이에요.', b: ['M02.total.score'] }, d, [2])).toMatch(/용어/);
    expect(lineProblem({ t: '2월은 꾸준한 수입(정재)이 들어오는 달이에요.', b: ['T.M02'] }, d, [2])).toMatch(/용어/);
    expect(lineProblem({ t: '정미년은 좋은 해예요.', b: ['T.year'] }, d, [])).toBeNull();
  });
  it('샘플의 용어는 다섯 번 안팎', () => {
    const { text } = validateReport(SAMPLE_TEXT, d);
    const all = [text.headline, ...text.summary, ...Object.values(text.domains).flatMap(x => [...x.lines, x.todo]), ...text.months.flatMap(m => [m.line, ...(m.more ? [m.more] : []), m.todo]), ...(text.decade ? [text.decade] : [])].map(l => l.t).join(' ');
    const n = findJargon(all).length;
    expect(n).toBeGreaterThanOrEqual(3);
    expect(n).toBeLessThanOrEqual(7);
  });
});
