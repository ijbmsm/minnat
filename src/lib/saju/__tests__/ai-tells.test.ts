import { describe, it, expect } from 'vitest';
import { findAiTells, avoidWordsLine } from '../humanize/ai-tells';
import { SAMPLE_BIRTH as B, SAMPLE_TEXT } from '../report2027-sample';
import { reportDataFor } from '../report2027-server';
import { factIndex } from '../report2027';
import { validateReport, reportQuality, lineProblem, firstSentence, stripTermParens, REPORT_SYSTEM } from '../report2027-prompt';


describe('im-not-ai 검사 (공용 humanize-ko + 구조 규칙)', () => {
  it('공용 사전(humanize-ko)의 낱말을 잡는다', () => {
    expect(findAiTells('8월은 책임의 무게가 커지는 달이에요.').length).toBeGreaterThan(0);
    expect(findAiTells('8월은 맡는 일이 많아지는 달이에요.')).toEqual([]);
  });
  it('구조 규칙', () => {
    const ids = (s: string) => findAiTells(s).map(t => t.id);
    expect(ids('이 달은 AI에 의해 정해진 흐름이에요.')).toContain('A-9');
    expect(ids('운이 좋아지게 돼요.')).toContain('A-8');
    expect(ids('중요한 건 6월이에요.')).toContain('D-8');
    expect(ids('6월은 좋아요 — 돈도 들어와요.')).toContain('J-3');
    expect(ids('집에 있어서 편한 달이에요.')).not.toContain('A-3');
    expect(ids('6월에 몰아서 하는 게 좋아요.')).toEqual([]);
  });
  it('사주 기둥은 용어라 세지 않는다', () => {
    expect(findAiTells('네 기둥 중 시주는 말년이에요.').map(t => t.id)).not.toContain('X-14');
  });
  it('프롬프트에 확실히 어색한 낱말 목록이 들어간다', () => {
    expect(avoidWordsLine().length).toBeGreaterThan(100);
    expect(REPORT_SYSTEM).toContain('이런 낱말도 쓰지 않아요');
  });
});

describe('2027 풀이에 적용 (1.3.0)', () => {
  const data = reportDataFor({ ...B, dayBoundaryRule: 'midnight' });
  it('샘플 풀이에 AI 말투가 없다', () => {
    const { text, dropped } = validateReport(SAMPLE_TEXT, data);
    expect(dropped.filter(d => d.text)).toEqual([]);
    expect(reportQuality(text, dropped).aiTells).toBe(0);
  });
  it('근거 문장(facts)에도 확실히 어색한 말이 없다 — 모델이 따라 쓰기 때문', () => {
    const bad = [...factIndex(data).values()].filter(f => findAiTells(f.text).some(t => t.level === 'strong')).map(f => `${f.id} ${f.text}`);
    expect(bad).toEqual([]);
  });
  it('AI 말투 문장은 지운다', () => {
    const p = lineProblem({ t: '6월은 돈의 문을 여는 열쇠 같은 달이고, 중요한 건 발표예요.', b: ['M06.total.score'] }, data, []);
    expect(p).toMatch(/AI 말투/);
  });
});

describe('점수·같은 말·기운 제목 (1.4.0, 12-23 실제 생성에서 나온 문제)', () => {
  const data = reportDataFor({ ...B, dayBoundaryRule: 'midnight' });
  it('같은 근거 글이 분야 칸마다 겹쳐 들어가지 않는다', () => {
    const idx = factIndex(data);
    for (const mo of data.months) {
      const total = new Set(mo.facts.total.map(f => f.text));
      const dup = [...idx.values()].filter(f => f.id.startsWith(`M${String(mo.month).padStart(2, '0')}.`) && !f.id.includes('.total.') && !f.id.endsWith('.score') && total.has(f.text));
      expect(dup).toEqual([]);
    }
  });
  it('달 칸의 점수 숫자, 같은 말 되풀이, 기운 이름만 있는 제목은 지운다', () => {
    const t = structuredClone(SAMPLE_TEXT);
    t.headline = { t: '불이 들어와 가벼워지는 해', b: ['Y.total.0'] };
    t.months[0].line = { t: '1월은 말끝이 날카로워지기 쉬운 때라 48점으로 조용히 시작해요.', b: ['M01.total.0', 'M01.total.score'] };
    const same = '말끝이 날카로워지기 쉬워서 말은 한 번 더 골라 보세요.';
    t.months[7].more = { t: `8월은 ${same}`, b: ['M08.total.0'] };
    t.months[8].more = { t: `9월은 ${same}`, b: ['M09.total.0'] };
    t.months[9].more = { t: `10월은 ${same}`, b: ['M10.total.0'] };
    const { text, dropped } = validateReport(t, data);
    const why = dropped.map(d => d.why);
    expect(why).toContain('기운 이름만 있는 제목');
    expect(why).toContain('점수 숫자');
    expect(why).toContain('같은 말 되풀이');
    expect(text.headline.t).not.toMatch(/불이 들어와/);
    expect(text.months[0].line.t).not.toMatch(/\d+점/);
  });
});

describe('1.5.0 공통 기준 (docs/saju-style.md)', () => {
  it('용어는 쉬운 뜻 먼저, 이름은 괄호로 — 옛 형식 "정재(뜻)" 은 지운다', async () => {
    const { validateReport } = await import('../report2027-prompt');
    const { reportDataFor } = await import('../report2027-server');
    const { SAMPLE_TEXT, SAMPLE_BIRTH } = await import('../report2027-sample');
    const d = reportDataFor({ ...SAMPLE_BIRTH, dayBoundaryRule: 'midnight' });
    const t = JSON.parse(JSON.stringify(SAMPLE_TEXT));
    t.domains.money.lines[1].t = '6월은 식신(재주·꾸준한 표현)이 들어오는 달이라 재주가 돈으로 이어지기 쉬워요.';
    const { dropped } = validateReport(t, d);
    expect(dropped.some(x => x.where === 'money.1')).toBe(true);
  });
  it('제목·분야 첫 문장·달 line 에는 용어를 넣지 않는다', async () => {
    const { validateReport } = await import('../report2027-prompt');
    const { reportDataFor } = await import('../report2027-server');
    const { SAMPLE_TEXT, SAMPLE_BIRTH } = await import('../report2027-sample');
    const d = reportDataFor({ ...SAMPLE_BIRTH, dayBoundaryRule: 'midnight' });
    const t = JSON.parse(JSON.stringify(SAMPLE_TEXT));
    t.domains.career.lines[0] = { t: '원래 내 힘이 센 편(신강)이라 올해 한 만큼 돌려받기 쉬워요.', b: ['T.body', 'Y.career.0'] };
    const { dropped } = validateReport(t, d);
    expect(dropped.find(x => x.where === 'career.0')?.why).toBe('용어 자리');
    expect(validateReport(SAMPLE_TEXT, d).dropped).toEqual([]);
  });
  it('상관·정인도 이름 꼴로 쓰면 용어로 센다 (요약엔 못 씀)', async () => {
    const { validateReport, termsIn } = await import('../report2027-prompt');
    const { reportDataFor } = await import('../report2027-server');
    const { SAMPLE_TEXT, SAMPLE_BIRTH } = await import('../report2027-sample');
    expect(termsIn('상관없어요')).toEqual([]);
    const d = reportDataFor({ ...SAMPLE_BIRTH, dayBoundaryRule: 'midnight' });
    const t = JSON.parse(JSON.stringify(SAMPLE_TEXT));
    t.summary[0] = { t: '2027 정미년은 나에게 말솜씨·새로운 시도(상관)가 들어오는 해예요.', b: ['T.year', 'Y.total.0'] };
    expect(validateReport(t, d).dropped.find(x => x.where === 'summary.0')?.why).toBe('용어 자리');
  });
  it('채움 문장은 명사 끝을 해요체 문장으로 바꾼다', async () => {
    const { factSentence } = await import('../report2027-prompt');
    expect(factSentence('큰 책임·도전 기회')).toBe('큰 책임·도전 기회가 생기기 쉬워요');
    expect(factSentence('재주가 돈으로 이어지는 흐름')).toBe('재주가 돈으로 이어지기 쉬워요');
    expect(factSentence('성과가 보상으로 이어져요')).toBe('성과가 보상으로 이어져요');
  });
});

describe('1.5.1 빈칸 채우기 (계산값 문장)', () => {
  it('흐름이 바뀌는 때가 비면 오르는 달·내려가는 달 두 문장을 채운다', async () => {
    const { validateReport } = await import('../report2027-prompt');
    const { reportDataFor } = await import('../report2027-server');
    const { SAMPLE_TEXT, SAMPLE_BIRTH } = await import('../report2027-sample');
    const { factIndex } = await import('../report2027');
    const d = reportDataFor({ ...SAMPLE_BIRTH, dayBoundaryRule: 'midnight' });
    const t = JSON.parse(JSON.stringify(SAMPLE_TEXT));
    t.turns = [];
    const { text } = validateReport(t, d);
    expect(text.turns.length).toBe(2);
    expect(text.turns[0].t).toContain(`${d.turns.up}월에 전달보다 가장 크게 올라요`);
    expect(text.turns[1].t).toContain(`${d.turns.down}월에는`);
    const ids = new Set(factIndex(d).keys());
    for (const l of text.turns) for (const id of l.b) expect(ids.has(id)).toBe(true);
  });
  it('달 more 가 빠지면 line 에 안 쓴 근거로 채운다', async () => {
    const { validateReport } = await import('../report2027-prompt');
    const { reportDataFor } = await import('../report2027-server');
    const { SAMPLE_TEXT, SAMPLE_BIRTH } = await import('../report2027-sample');
    const { factIndex } = await import('../report2027');
    const d = reportDataFor({ ...SAMPLE_BIRTH, dayBoundaryRule: 'midnight' });
    const t = JSON.parse(JSON.stringify(SAMPLE_TEXT));
    for (const m of t.months) delete m.more;
    const { text } = validateReport(t, d);
    const ids = new Set(factIndex(d).keys());
    for (const m of text.months) {
      expect(m.more, `${m.month}월`).toBeTruthy();
      expect(m.more!.t).toMatch(/요\.$/);
      for (const id of m.more!.b) expect(ids.has(id)).toBe(true);
      expect(m.line.b).not.toContain(m.more!.b[0]);
    }
  });
});

describe('할 것 뒤에 까닭 문장이 붙어 오면 첫 문장만 살린다 (2026-12-28 실결제 풀이: 할 것 15개 중 13개가 기본 문장)', () => {
  it('첫 문장만 뽑는다. 한 문장이면 그대로', () => {
    expect(firstSentence('돈 부탁을 받으면 한 번 미뤄 두는 게 좋아요. 마음이 앞서는 달이라 후회하기 쉬워서예요.')).toBe('돈 부탁을 받으면 한 번 미뤄 두는 게 좋아요.');
    expect(firstSentence('미뤄 둔 연락 하나를 먼저 해 보세요.')).toBe('미뤄 둔 연락 하나를 먼저 해 보세요.');
    expect(firstSentence('  한 장으로 정리해 두는 게 좋아요  ')).toBe('한 장으로 정리해 두는 게 좋아요');
  });
});

describe('용어 상한을 넘으면 문장을 버리지 않고 괄호 속 용어만 뗀다 (2026-12-28)', () => {
  it('괄호에 용어만 있으면 뗀다', () => {
    expect(stripTermParens('꾸준한 수입·살림을 챙기는 힘(정재)이 들어와서 좋아요.')).toBe('꾸준한 수입·살림을 챙기는 힘이 들어와서 좋아요.');
    expect(stripTermParens('독특한 생각·직감(편인)이 앞서요.')).toBe('독특한 생각·직감이 앞서요.');
  });
  it('용어가 아닌 괄호는 그대로 둔다', () => {
    expect(stripTermParens('큰 달(4월, 7월)이에요')).toBe('큰 달(4월, 7월)이에요');
    expect(stripTermParens('괄호가 없는 문장이에요.')).toBe('괄호가 없는 문장이에요.');
  });
});
