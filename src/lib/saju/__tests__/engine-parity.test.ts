/**
 * 입구 일치 검사 — 같은 생일을 넣었을 때 입구마다 같은 사주가 나오는가 (2026-12-24).
 *
 * 사주를 계산하는 입구가 여럿이다 (종합·오늘·연애·직업 풀이, 궁합, 만세력, 2027 카드, 2027 새해 운세,
 * 단톡방 궁합, 세계 운세, 영어·일본어 화면). 엔진은 하나(engine.ts → chart.ts)지만, 입구마다 엔진에
 * 넘기는 값(분·경도·자시 규칙·태어난 시간)이 다르면 결과가 갈린다. 이 파일은
 *   1) 입구가 실제로 넘기는 인자를 그대로 재현하고 (화면 안에 묻힌 계산은 같은 lib 함수를 같은 인자로 부른다)
 *   2) 같아야 하는 것은 같다고 검사하고
 *   3) 지금 실제로 갈리는 생일은 "현재 동작"으로 고정한다 — 고치면 그 검사가 깨지므로 그때 기대값을 맞춘다.
 *
 * 입구가 넘기는 인자 (2026-12-24 코드 기준):
 *   reading   api/saju/reading/route.ts → calcSajuServer(y,m,d,h,sex,lon,min,rule). 화면 saju-page 도 같은 인자.
 *   compat    saju-compat-page calcLocal · saju-compat-invite-page toPerson · saju-page GunghapTab(상대)
 *             → 분 0, 경도 127.0, midnight 고정 (입력칸에 분이 없다)
 *   group     saju-group-page toPerson → 분 0, 경도 127.0, midnight, 성별 male 고정
 *   manse     saju-manse → 분 받음, 경도 127.0, midnight 고정. saju-world 의 직접 입력도 같다
 *   wrapped   saju-wrapped-page BirthForm → 시간 null 고정 (결과 화면의 "2027 카드" 버튼은 reading 과 같은 원국)
 *   report    saju-2027-report-page SI_OPTIONS → 시(時) 칸 한가운데 시각, 경도 127.0, midnight 고정
 *   intl      intl/birth.calcIntlSaju('seoul') → 경도 126.98
 *   restore   saju-page 저장분 다시 열기 · reading-public → 저장된 분·경도 + midnight 고정 (자시 규칙을 저장하지 않는다)
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, it, expect } from 'vitest';
import { buildSeolgiIndex, type SeolgiRow } from '../seolgi-loader';
import { computeFourPillars, fromKST, type DayBoundaryRule, type FourPillars } from '../engine';
import { calcSajuServer } from '../server';
import { analyzeChart, dayPillarOn, seyunPillar } from '../chart';
import { analyzeCompat } from '../compat';
import { flowInputFromChart, monthPicks, yearPillarOf, monthPillarOf, dayPillarOf, daysInMonth } from '../flow';
import { wrappedOf } from '../wrapped';
import { report2027Of } from '../report2027';
import { memberFacts } from '../group';
import { calcIntlSaju } from '../intl/birth';
import { lunarToSolar } from '../lunar';
import { BRANCH_DATA } from '../constants';

// ── 절기 인덱스 (golden.test.ts 와 같은 방식) ──
const INDEX = buildSeolgiIndex(JSON.parse(readFileSync(join(process.cwd(), 'public', 'seolgi.json'), 'utf-8')) as SeolgiRow[]);

type Sex = 'male' | 'female';
interface Birth { y: number; m: number; d: number; h: number | null; min: number; sex: Sex; lon?: number; rule?: DayBoundaryRule }

const calc = (y: number, m: number, d: number, h: number | null, min: number, sex: Sex, lon = 127.0, rule: DayBoundaryRule = 'midnight') =>
  computeFourPillars(INDEX, fromKST(y, m, d, h, min, lon, rule), sex);

/** saju-2027-report-page.tsx 의 SI_OPTIONS 를 그대로 옮긴 것 — 고른 칸의 한가운데 시각을 서버로 보낸다 */
const SI_OPTIONS: { v: [number, number]; from: number; to: number }[] = [
  { v: [0, 45], from: 0, to: 90 },
  ...Array.from({ length: 11 }, (_, i) => {
    const from = 91 + i * 120, mid = from + 59;
    return { v: [Math.floor(mid / 60), mid % 60] as [number, number], from, to: from + 119 };
  }),
  { v: [23, 45], from: 1411, to: 1439 },
];
const siOptionOf = (h: number, min: number) => (SI_OPTIONS.find(o => h * 60 + min >= o.from && h * 60 + min <= o.to) ?? SI_OPTIONS[0]).v;

/** 입구마다 엔진에 넘기는 인자 그대로 */
const ENTRY = {
  reading: (b: Birth) => calcSajuServer(b.y, b.m, b.d, b.h, b.sex, b.lon ?? 127.0, b.min, b.rule ?? 'midnight'),
  readingClient: (b: Birth) => calc(b.y, b.m, b.d, b.h, b.min, b.sex, b.lon ?? 127.0, b.rule ?? 'midnight'),
  compat: (b: Birth) => calc(b.y, b.m, b.d, b.h, 0, b.sex, 127.0, 'midnight'),
  group: (b: Birth) => calc(b.y, b.m, b.d, b.h, 0, 'male', 127.0, 'midnight'),
  manse: (b: Birth) => calc(b.y, b.m, b.d, b.h, b.min, b.sex, 127.0, 'midnight'),
  wrapped: (b: Birth) => calc(b.y, b.m, b.d, null, 0, b.sex, 127.0, 'midnight'),
  report: (b: Birth) => {
    if (b.h === null) return calc(b.y, b.m, b.d, null, 0, b.sex, 127.0, 'midnight');
    const [hh, mm] = siOptionOf(b.h, b.min);
    return calc(b.y, b.m, b.d, hh, mm, b.sex, 127.0, 'midnight');
  },
  intl: (b: Birth) => calcIntlSaju(INDEX, { year: b.y, month: b.m, day: b.d, hour: b.h, minute: b.min, sex: b.sex, cityId: 'seoul' }),
  restore: (b: Birth) => calc(b.y, b.m, b.d, b.h, b.min, b.sex, b.lon ?? 127.0, 'midnight'),
} satisfies Record<string, (b: Birth) => FourPillars>;
type EntryName = keyof typeof ENTRY;

const gz = (p: { stem: string; branch: string } | null) => (p ? `${p.stem}${p.branch}` : '--');
/** "연 월 일 시" */
const four = (fp: FourPillars) => `${gz(fp.year)} ${gz(fp.month)} ${gz(fp.day)} ${gz(fp.hour)}`;
const three = (fp: FourPillars) => `${gz(fp.year)} ${gz(fp.month)} ${gz(fp.day)}`;
const tti = (fp: FourPillars) => BRANCH_DATA[fp.year.branch].animal;
const flowIn = (fp: FourPillars, sex: Sex) => flowInputFromChart(analyzeChart(fp), sex);

// ────────────────────────────────────────────────────────
describe('입구 일치 — 경계가 아닌 생일은 모든 입구가 같은 사주를 낸다', () => {
  const lunar = lunarToSolar(1990, 5, 5, false); // 음력 1990-05-05 → 양력 1990-05-28
  const CASES: { name: string; b: Birth; four: string; tti: string }[] = [
    { name: '2004-03-08 15:00 여', b: { y: 2004, m: 3, d: 8, h: 15, min: 0, sex: 'female' }, four: '갑신 정묘 병술 을미', tti: '원숭이' },
    { name: '음력 1990-05-05 07:20 남', b: { y: lunar.year, m: lunar.month, d: lunar.day, h: 7, min: 20, sex: 'male' }, four: '경오 신사 계사 을묘', tti: '말' },
  ];
  /** 태어난 시간을 받는 입구 (wrapped 는 시간을 안 받는다) */
  const WITH_HOUR: EntryName[] = ['reading', 'readingClient', 'compat', 'group', 'manse', 'report', 'intl', 'restore'];

  it('음력 입력은 lunarToSolar 로 양력으로 바꾼 뒤 같은 엔진에 들어간다', () => {
    expect(lunar).toMatchObject({ year: 1990, month: 5, day: 28 });
  });

  for (const c of CASES) {
    it(`${c.name} — 네 기둥·오행 개수·띠가 같다`, () => {
      const base = ENTRY.reading(c.b);
      expect(four(base)).toBe(c.four);
      expect(BRANCH_DATA[base.year.branch].animal).toBe(c.tti);
      const el = analyzeChart(base).elements;
      for (const name of WITH_HOUR) {
        const fp = ENTRY[name](c.b);
        expect(four(fp), name).toBe(c.four);
        expect(analyzeChart(fp).elements, name).toEqual(el);
        expect(tti(fp), name).toBe(c.tti);
      }
      // 2027 카드(생일 화면)는 시간을 안 받는다 — 연·월·일주와 띠는 같고 시주만 없다
      const w = ENTRY.wrapped(c.b);
      expect(three(w)).toBe(three(base));
      expect(w.hour).toBeNull();
    });
  }

  it('1995-07-17 시간 모름 여 — 모든 입구가 같은 세 기둥, 시주 없음, 같은 오행 개수', () => {
    const b: Birth = { y: 1995, m: 7, d: 17, h: null, min: 0, sex: 'female' };
    const base = ENTRY.reading(b);
    expect(four(base)).toBe('을해 계미 기유 --');
    for (const name of Object.keys(ENTRY) as EntryName[]) {
      const fp = ENTRY[name](b);
      expect(four(fp), name).toBe('을해 계미 기유 --');
      expect(analyzeChart(fp).elements, name).toEqual({ 목: 1, 화: 0, 토: 2, 금: 1, 수: 2 });
    }
  });

  it('서버(calcSajuServer)와 화면(fromKST + computeFourPillars)은 같은 인자에 같은 결과', () => {
    const births: Birth[] = [
      { y: 2004, m: 3, d: 8, h: 15, min: 0, sex: 'female' },
      { y: 1988, m: 2, d: 4, h: 23, min: 40, sex: 'male' },
      { y: 1992, m: 10, d: 10, h: 23, min: 40, sex: 'female', rule: 'zi_hour' },
      { y: 1992, m: 10, d: 10, h: 13, min: 25, sex: 'female', lon: 129.1 },
      { y: 1995, m: 7, d: 17, h: null, min: 0, sex: 'female' },
    ];
    for (const b of births) expect(ENTRY.readingClient(b)).toEqual(ENTRY.reading(b));
  });

  it('단톡방 궁합은 성별을 male 로 고정하지만 저장하는 값(일주·오행 비율·재성·비겁)은 성별과 무관하다', () => {
    const f = memberFacts(analyzeChart(calc(2004, 3, 8, 15, 0, 'female')));
    const m = memberFacts(analyzeChart(calc(2004, 3, 8, 15, 0, 'male')));
    expect(m).toEqual(f);
  });

  it('띠는 입춘 기준 — 2000-01-20 생은 용띠가 아니라 토끼띠 (모든 입구 같음)', () => {
    const b: Birth = { y: 2000, m: 1, d: 20, h: 10, min: 0, sex: 'female' };
    for (const name of Object.keys(ENTRY) as EntryName[]) expect(tti(ENTRY[name](b)), name).toBe('토끼');
  });
});

// ────────────────────────────────────────────────────────
describe('보조 간지 함수 — 화면·점수(flow.ts)와 엔진(chart.ts)이 같은 값', () => {
  it('세운: flow.yearPillarOf = chart.seyunPillar (1900~2100)', () => {
    for (let y = 1900; y <= 2100; y++) expect(gz(yearPillarOf(y)), String(y)).toBe(gz(seyunPillar(y)));
  });

  it('월운: flow.monthPillarOf = 그달 15일 정오의 엔진 월주 (1900~2100)', () => {
    for (let y = 1900; y <= 2100; y++) for (let m = 1; m <= 12; m++) {
      expect(gz(monthPillarOf(y, m)), `${y}-${m}`).toBe(gz(calc(y, m, 15, 12, 0, 'male').month));
    }
  });

  it('일진: flow.dayPillarOf(도감·달력) = chart.dayPillarOn(오늘의 사주 AI) — 2026~2028 모든 날', () => {
    for (let y = 2026; y <= 2028; y++) for (let m = 1; m <= 12; m++) for (let d = 1; d <= daysInMonth(y, m); d++) {
      expect(gz(dayPillarOf(y, m, d)), `${y}-${m}-${d}`).toBe(gz(dayPillarOn(INDEX, y, m, d)));
    }
  });
});

// ────────────────────────────────────────────────────────
describe('2027 카드 · 2027 새해 운세 · 종합 풀이 — 같은 원국이면 같은 점수', () => {
  it('같은 원국을 넣으면 카드와 새해 운세의 점수·분위기·좋은 달·조심할 달이 같다', () => {
    for (const [y, m, d, h, min, sex] of [[2004, 3, 8, 15, 0, 'female'], [1981, 9, 12, 10, 48, 'male'], [1995, 7, 17, null, 0, 'female']] as [number, number, number, number | null, number, Sex][]) {
      const fp = calc(y, m, d, h, min, sex);
      const w = wrappedOf(flowIn(fp, sex), fp.day.branch);
      const r = report2027Of(flowIn(fp, sex), { hourKnown: h !== null });
      expect({ score: w.score, tone: w.tone, best: w.best, worst: w.worst })
        .toEqual({ score: r.year1.score, tone: r.year1.tone, best: r.total.best, worst: r.total.worst });
    }
  });

  it('종합 풀이 프롬프트의 [정해진 달](flow.monthPicks)과 새해 운세의 좋은 달은 같다', () => {
    for (const [y, m, d, h, min, sex] of [[2004, 3, 8, 15, 0, 'female'], [1999, 12, 11, 11, 36, 'female'], [1981, 9, 12, 10, 48, 'male']] as [number, number, number, number, number, Sex][]) {
      const inp = flowIn(calc(y, m, d, h, min, sex), sex);
      expect(monthPicks(inp, 2027).total.best.map(p => p.month)).toEqual(report2027Of(inp, { hourKnown: true }).total.best);
    }
  });
});

// ────────────────────────────────────────────────────────
// 여기부터는 "지금 실제로 갈리는 생일". 기대값은 고친 뒤의 정답이 아니라 2026-12-24 의 동작이다.
// 입구를 고치면 이 검사가 깨진다 — 그때 주석의 "고친 뒤" 값으로 바꾼다.
/**
 * 2026-12-24 에 고친 것: ④ 조심할 달 규칙 통일, ⑦ 영어·일본어 화면의 서울 경도.
 * 입구 쪽에서 고친 것: ① 궁합·초대·단톡방은 이제 시진 표로 고르고 그 가운데 시각을 분까지 넘긴다,
 *   ③ 2027 카드도 태어난 시간을 받는다. 아래 ①②③ 은 "분·시간을 버리면 이렇게 갈린다"를 lib 수준에서 재현해 둔 것이다
 *   (입구가 다시 분을 버리게 되면 이 차이가 되살아난다).
 * 아직 남은 것: ② 시진 표는 두 시간 단위라 경계 몇 분과 서머타임 날은 정확한 시각을 넣어야 맞는다, ⑤ 자시 규칙·합화 옵션 저장, ⑥ 경도 고정.
 */
describe('현재 동작 고정 — 입구마다 결과가 갈리는 생일', () => {
  /**
   * ① 궁합·초대·단톡방은 분(分)을 안 받는다 (시만 받고 분 0 으로 계산).
   * 경도 보정이 −32분이라 시진 경계는 시계로 홀수 시 32분이다. 홀수 시 32~59분에 태어난 사람은
   * 종합 풀이에서는 다음 시진, 궁합에서는 앞 시진이 된다. 무작위 4,000명 중 988명(24.7%)의 시주가 갈렸고,
   * 그중 800명은 궁합 점수도 달랐다 (최대 19점).
   * 고친 뒤: 궁합 입력에 분을 받으면 두 값이 같아진다.
   */
  it('① 1992-10-10 13:40 — 종합 풀이는 미시(신미), 궁합·단톡방은 오시(경오)', () => {
    const b: Birth = { y: 1992, m: 10, d: 10, h: 13, min: 40, sex: 'female' };
    expect(four(ENTRY.reading(b))).toBe('임신 경술 기미 신미');
    expect(four(ENTRY.manse(b))).toBe('임신 경술 기미 신미');
    expect(four(ENTRY.compat(b))).toBe('임신 경술 기미 경오');
    expect(four(ENTRY.group(b))).toBe('임신 경술 기미 경오');
    // 오행 개수도 달라진다
    expect(analyzeChart(ENTRY.reading(b)).elements).toEqual({ 목: 0, 화: 0, 토: 4, 금: 3, 수: 1 });
    expect(analyzeChart(ENTRY.compat(b)).elements).toEqual({ 목: 0, 화: 1, 토: 3, 금: 3, 수: 1 });
  });

  it('① 1992-10-10 00:40 — 종합 풀이 일주는 기미, 궁합·단톡방 일주는 무오 (분을 버려 전날로 넘어간다)', () => {
    const b: Birth = { y: 1992, m: 10, d: 10, h: 0, min: 40, sex: 'female' };
    expect(gz(ENTRY.reading(b).day)).toBe('기미');
    expect(gz(ENTRY.compat(b).day)).toBe('무오');
    expect(gz(ENTRY.group(b).day)).toBe('무오');
  });

  it('① 같은 두 사람의 궁합 점수가 달라진다 — 1992-10-10 19:55 여 × 1991-06-21 09:00 남 (연인)', () => {
    const partner = calc(1991, 6, 21, 9, 0, 'male');
    const opts = { relation: 'lover', sexA: 'female', sexB: 'male' } as const;
    const b: Birth = { y: 1992, m: 10, d: 10, h: 19, min: 55, sex: 'female' };
    // 종합 풀이의 궁합 탭: 나는 결과 화면 원국(분 포함)
    expect(analyzeCompat(ENTRY.reading(b), partner, opts).analysis.score).toBe(52);
    // 궁합 화면: 나도 시만 넣는다
    expect(analyzeCompat(ENTRY.compat(b), partner, opts).analysis.score).toBe(59);
  });

  /**
   * ② 2027 새해 운세는 시(時) 칸을 고르고, 화면이 그 칸 "한가운데" 시각을 보낸다 (조자시 00:45, 축시 02:30 …).
   * 칸 경계가 시계 1시 31분인데 엔진 경계는 1시 32분이고, 00:00~00:31 은 엔진에서는 전날(야자시)이다.
   * 하루 1,440분 가운데 44분(3%)이 종합 풀이와 갈리고, 그중 32분은 일주가 다르다.
   * 고친 뒤: 기억해 둔 생일이 있으면 그 시·분·경도·자시 규칙을 그대로 보내면 같아진다.
   */
  it('② 1992-10-10 00:10 — 종합 풀이 일주는 무오, 새해 운세 일주는 기미', () => {
    const b: Birth = { y: 1992, m: 10, d: 10, h: 0, min: 10, sex: 'female' };
    expect(four(ENTRY.reading(b))).toBe('임신 경술 무오 갑자');
    expect(four(ENTRY.report(b))).toBe('임신 경술 기미 갑자');
  });

  it('② 1992-10-10 01:31 — 종합 풀이는 자시(갑자), 새해 운세는 축시(을축)', () => {
    const b: Birth = { y: 1992, m: 10, d: 10, h: 1, min: 31, sex: 'female' };
    expect(gz(ENTRY.reading(b).hour)).toBe('갑자');
    expect(gz(ENTRY.report(b).hour)).toBe('을축');
  });

  it('② 1988-02-04 23:40 남 (입춘 3분 전) — 새해 운세는 칸 가운데 23:45 로 계산해 연주·월주가 넘어간다', () => {
    const b: Birth = { y: 1988, m: 2, d: 4, h: 23, min: 40, sex: 'male' };
    expect(four(ENTRY.reading(b))).toBe('정묘 계축 기축 병자');
    expect(four(ENTRY.manse(b))).toBe('정묘 계축 기축 병자');
    expect(four(ENTRY.report(b))).toBe('무진 갑인 기축 병자');
    expect(tti(ENTRY.reading(b))).toBe('토끼');
    expect(tti(ENTRY.report(b))).toBe('용');
    // 같은 생일을 궁합에 넣으면(분 버림) 해시가 된다
    expect(four(ENTRY.compat(b))).toBe('정묘 계축 기축 을해');
  });

  it('② 1988-07-10 03:00 남 (서머타임) — 종합 풀이는 축시(기축), 새해 운세는 자시(무자)', () => {
    // 서머타임 기간에는 시계가 한 시간 앞서 있어 칸 가운데 시각이 앞 시진으로 떨어진다. 이 날은 1,440분 중 682분이 갈린다.
    const b: Birth = { y: 1988, m: 7, d: 10, h: 3, min: 0, sex: 'male' };
    expect(gz(ENTRY.reading(b).hour)).toBe('기축');
    expect(gz(ENTRY.report(b).hour)).toBe('무자');
  });

  /**
   * ③ 2027 카드를 /saju/2027 에서 생일만 넣어 만들면 태어난 시간 없이 계산한다. 같은 사람이
   * 결과 화면의 "2027 카드" 버튼이나 2027 새해 운세(시간 입력)로 가면 시주가 들어가 점수가 달라진다.
   * 무작위 3,000명 중 1,158명(39%)의 점수가 달랐고 (최대 41점), 566명은 분위기(길·평·주의)까지 달랐다.
   * 고친 뒤: 카드 화면이 시간을 받거나, 시간 없이 만든 카드라는 말을 붙인다 (값은 그대로 갈린다).
   */
  it('③ 1981-09-12 10:48 남 — 생일만 넣은 카드와 새해 운세가 다른 결론을 낸다', () => {
    const b: Birth = { y: 1981, m: 9, d: 12, h: 10, min: 48, sex: 'male' };
    const fw = ENTRY.wrapped(b), fr = ENTRY.report(b);
    const card = wrappedOf(flowIn(fw, b.sex), fw.day.branch);
    const report = report2027Of(flowIn(fr, b.sex), { hourKnown: true });
    expect(three(fw)).toBe(three(fr)); // 연·월·일주는 같다 — 시주가 있고 없고의 차이
    expect(card.tone).not.toBe(report.year1.tone);
    expect(card.best).not.toEqual(report.total.best);
    expect(Math.abs(card.score - report.year1.score)).toBeGreaterThanOrEqual(10);
    // 결과 화면의 "2027 카드" 버튼은 시주가 든 원국으로 만든다 → 새해 운세와 같다
    const fromResult = wrappedOf(flowIn(fr, b.sex), fr.day.branch);
    expect(fromResult.score).toBe(report.year1.score);
    expect(fromResult.tone).toBe(report.year1.tone);
  });

  /**
   * ④ "조심할 달" 을 고르는 규칙이 두 벌이다. 가장 낮은 점수가 두 달 이상일 때
   *   flow.monthPicks (종합 풀이 프롬프트의 [정해진 달]) — 이른 달
   *   wrapped.ts · report2027.ts (2027 카드·새해 운세)   — 늦은 달
   * 입력이 완전히 같아도 무작위 3,000명 중 412명(13.7%)의 조심할 달이 달랐다.
   * 고친 뒤: wrapped.ts·report2027.ts 가 monthPicks 를 쓰면 두 값이 같아진다.
   */
  // 2026-12-24: 총운 식이 바뀌어(세 분야 평균) 예전 본보기(1999-12-11)는 더는 동점이 아니다 — 1월과 10월이 동점인 생일로 바꿨다
  it('④ 1997-09-05 07:38 여 — 종합 풀이·새해 운세·카드가 같은 달(10월)을 조심할 달로 고른다 (1월과 동점이면 늦은 달)', () => {
    const fp = calc(1997, 9, 5, 7, 38, 'female');
    const inp = flowIn(fp, 'female');
    expect(monthPicks(inp, 2027).total.worst.month).toBe(10);
    expect(report2027Of(inp, { hourKnown: true }).total.worst).toBe(10);
    expect(wrappedOf(inp, fp.day.branch).worst).toBe(10);
  });

  /**
   * ⑤ 자시 규칙(zi_hour)과 합화 옵션은 DB(saju_readings)에 저장하지 않는다. 저장분을 다시 열거나
   * 프로필 생일로 오늘의 사주를 바로 계산할 때, 공개 공유의 옛 저장분은 midnight 로 다시 계산한다.
   * 고친 뒤: 규칙을 저장하고 그대로 읽으면 같아진다.
   */
  it('⑤ 1992-10-10 23:40 여, 자시 규칙 zi_hour — 처음 계산은 경신일, 다시 열면 기미일', () => {
    const b: Birth = { y: 1992, m: 10, d: 10, h: 23, min: 40, sex: 'female', rule: 'zi_hour' };
    expect(four(ENTRY.reading(b))).toBe('임신 경술 경신 병자');
    expect(four(ENTRY.restore(b))).toBe('임신 경술 기미 병자');
  });

  /**
   * ⑥ 만세력·2027 새해 운세·궁합·단톡방은 경도를 127.0 으로 고정한다. 종합 풀이에서 다른 도시를 고른 사람은
   * 그 화면들에서 시주가 달라질 수 있다 (부산 129.1 은 서울보다 8분 빠르다).
   */
  it('⑥ 1992-10-10 13:25 여, 부산(129.1) — 종합 풀이는 미시(신미), 경도를 127.0 으로 고정한 입구는 오시(경오)', () => {
    const b: Birth = { y: 1992, m: 10, d: 10, h: 13, min: 25, sex: 'female', lon: 129.1 };
    expect(gz(ENTRY.reading(b).hour)).toBe('신미');
    expect(gz(ENTRY.manse(b).hour)).toBe('경오');
    expect(gz(ENTRY.report(b).hour)).toBe('경오');
  });

  /**
   * ⑦ 영어·일본어 화면의 서울은 경도 126.98, 한국어 화면은 127.0. 0.02도 = 4.8초라
   * 시계로 홀수 시 정확히 32분(과 00:32)에 태어난 사람만 갈린다 (하루 13분).
   * 고친 뒤: intl/birth.ts 의 서울을 127.0 으로 맞추면 같아진다.
   */
  it('⑦ 1992-10-10 13:32 여 — 한국어 화면과 영어·일본어 화면의 서울이 같은 시주(신미)를 낸다', () => {
    const b: Birth = { y: 1992, m: 10, d: 10, h: 13, min: 32, sex: 'female' };
    expect(gz(ENTRY.reading(b).hour)).toBe('신미');
    expect(gz(ENTRY.intl(b).hour)).toBe('신미');
  });
});
