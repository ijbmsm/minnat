import { describe, it, expect } from 'vitest';
import LEXICON from '../humanize/lexicon.json';
import { findAiTells, avoidWordsLine } from '../humanize/ai-tells';
import { SAMPLE_BIRTH as B, SAMPLE_TEXT } from '../report2027-sample';
import { reportDataFor } from '../report2027-server';
import { factIndex } from '../report2027';
import { validateReport, reportQuality, lineProblem, REPORT_SYSTEM } from '../report2027-prompt';

type E = { id: string; pos: (string | null)[]; neg: string[] };
const entries = (LEXICON as { entries: E[] }).entries;

describe('im-not-ai 낱말 사전 (옮겨 온 197개)', () => {
  it('사전의 예문대로 걸리고 안 걸린다', () => {
    let miss = 0, wrong = 0;
    for (const e of entries) {
      if (e.id === 'X-14') continue;
      for (const p of e.pos.filter(Boolean) as string[]) if (!findAiTells(p).some(t => t.id === e.id)) miss++;
      for (const n of e.neg) if (findAiTells(n).some(t => t.id === e.id)) wrong++;
    }
    expect({ miss, wrong }).toEqual({ miss: 0, wrong: 0 });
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
