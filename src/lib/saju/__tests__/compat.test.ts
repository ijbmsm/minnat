/**
 * 궁합 점수 — 관계 유형·성별 반영, 캐시 키(연도 없음)·예전 키 찾기 패턴.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, it, expect } from 'vitest';
import { buildSeolgiIndex, type SeolgiRow } from '../seolgi-loader';
import { computeFourPillars, fromKST, type FourPillars } from '../engine';
import { analyzeCompat, compareCharts } from '../compat';
import { analyzeChart } from '../chart';
import { compatCacheKey, compatSeenPattern, computeCompat, COMPAT_PROMPT_VERSION, type CompatPerson } from '../compat-server';
import { getSipshin } from '../sipshin';
import { COMPAT_RELATIONS } from '../features';

const INDEX = buildSeolgiIndex(JSON.parse(readFileSync(join(process.cwd(), 'public', 'seolgi.json'), 'utf8')) as SeolgiRow[]);
const fp = (y: number, m: number, d: number, h: number | null, sex: 'male' | 'female' = 'male'): FourPillars =>
  computeFourPillars(INDEX, fromKST(y, m, d, h), sex);

/** 결정적 의사난수 — 테스트가 매번 같은 사람들을 만든다 */
function rng(seed: number) { let s = seed; return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; }
function randomPeople(n: number) {
  const r = rng(7);
  return Array.from({ length: n }, () => ({
    y: 1950 + Math.floor(r() * 60), m: 1 + Math.floor(r() * 12), d: 1 + Math.floor(r() * 28),
    h: r() < 0.2 ? null : Math.floor(r() * 24), sex: (r() < 0.5 ? 'male' : 'female') as 'male' | 'female',
  }));
}

describe('궁합 점수 — 관계 미지정은 예전 점수식 그대로', () => {
  it('relation 없이 부르면 relation·spouseStar 필드가 없다', () => {
    const { analysis } = analyzeCompat(fp(1990, 5, 3, 10), fp(1992, 8, 21, 14));
    expect(analysis.relation).toBeUndefined();
    expect(analysis.spouseStar).toBeUndefined();
  });
});

describe('궁합 점수 — 관계 유형별', () => {
  const people = randomPeople(60);
  it('모든 관계에서 점수는 0~100, 등급은 점수 구간과 맞다', () => {
    for (let i = 0; i + 1 < people.length; i += 2) {
      const a = people[i], b = people[i + 1];
      for (const relation of COMPAT_RELATIONS) {
        const { analysis } = analyzeCompat(fp(a.y, a.m, a.d, a.h, a.sex), fp(b.y, b.m, b.d, b.h, b.sex), { relation, sexA: a.sex, sexB: b.sex });
        expect(analysis.score).toBeGreaterThanOrEqual(0);
        expect(analysis.score).toBeLessThanOrEqual(100);
        expect(analysis.relation).toBe(relation);
        const expected = analysis.score >= 80 ? '천생연분' : analysis.score >= 65 ? '좋음' : analysis.score >= 45 ? '보통' : analysis.score >= 30 ? '노력 필요' : '주의';
        expect(analysis.level).toBe(expected);
      }
    }
  });

  it('같은 두 사람이라도 관계에 따라 점수가 달라질 수 있다', () => {
    let differs = 0;
    for (let i = 0; i + 1 < people.length; i += 2) {
      const a = people[i], b = people[i + 1];
      const scores = new Set(COMPAT_RELATIONS.map(relation =>
        analyzeCompat(fp(a.y, a.m, a.d, a.h, a.sex), fp(b.y, b.m, b.d, b.h, b.sex), { relation, sexA: a.sex, sexB: b.sex }).analysis.score));
      if (scores.size > 1) differs++;
    }
    expect(differs).toBeGreaterThan(20);
  });

  it('연인이 아니면 배우자성을 보지 않고 배우자궁 문구도 쓰지 않는다', () => {
    const A = fp(1990, 5, 3, 10), B = fp(1990, 11, 3, 10); // 일지충이 나올 때까지 찾지 않고, 문구만 검사
    for (const relation of ['friend', 'coworker', 'family'] as const) {
      const { analysis } = analyzeCompat(A, B, { relation, sexA: 'female', sexB: 'male' });
      expect(analysis.spouseStar).toBeUndefined();
      expect(analysis.summary.join('\n')).not.toContain('배우자');
    }
  });
});

describe('궁합 점수 — 연인 배우자성 (성별)', () => {
  // 상대 일간이 내 관성이면 여자에게, 재성이면 남자에게 배우자성
  const people = randomPeople(200).map(p => fp(p.y, p.m, p.d, p.h, p.sex));

  it('여자는 관성, 남자는 재성을 배우자성으로 본다', () => {
    let checked = 0;
    for (let i = 0; i + 1 < people.length; i += 2) {
      const A = people[i], B = people[i + 1];
      const s = getSipshin(A.day.stem, B.day.stem);
      const asFemale = analyzeCompat(A, B, { relation: 'lover', sexA: 'female', sexB: 'male' }).analysis.spouseStar!;
      const asMale   = analyzeCompat(A, B, { relation: 'lover', sexA: 'male',   sexB: 'male' }).analysis.spouseStar!;
      expect(asFemale.aSeesSpouse).toBe(s === '정관' || s === '편관');
      expect(asMale.aSeesSpouse).toBe(s === '정재' || s === '편재');
      checked++;
    }
    expect(checked).toBe(100);
  });

  it('배우자성이 있으면 같은 두 사람의 연인 점수가 내려가지 않는다', () => {
    for (let i = 0; i + 1 < people.length; i += 2) {
      const A = people[i], B = people[i + 1];
      const ra = analyzeChart(A).advanced.strengths.ratios, rb = analyzeChart(B).advanced.strengths.ratios;
      const withSex = compareCharts(A, B, ra, rb, { relation: 'lover', sexA: 'female', sexB: 'male' });
      const noSex   = compareCharts(A, B, ra, rb, { relation: 'lover' });
      expect(noSex.spouseStar!.bonus).toBe(0);
      expect(withSex.score).toBeGreaterThanOrEqual(noSex.score);
      if (withSex.spouseStar!.bonus > 0) expect(withSex.summary.some(l => l.startsWith('배우자성:'))).toBe(true);
    }
  });

  it('연인 + 성별 없음은 관계 미지정과 같은 점수 (예전 점수식)', () => {
    for (let i = 0; i + 1 < people.length; i += 2) {
      const A = people[i], B = people[i + 1];
      expect(analyzeCompat(A, B, { relation: 'lover' }).analysis.score).toBe(analyzeCompat(A, B).analysis.score);
    }
  });
});

describe('궁합 캐시 키 — 연도 없음, 예전 키도 찾는다', () => {
  const p = (y: number, m: number, d: number, h: number | null, sex: 'male' | 'female'): CompatPerson =>
    ({ year: y, month: m, day: d, hour: h, minute: 0, dayBoundaryRule: 'midnight', sex, longitudeE: 127 });
  const likeToRegex = (pattern: string) =>
    new RegExp('^' + pattern.split('%').map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$');

  it('키에 연도가 없고 A/B 순서와 무관하다', () => {
    const x = computeCompat(p(1990, 5, 3, 10, 'female'), p(1992, 8, 21, null, 'male'), 'lover');
    const y = computeCompat(p(1992, 8, 21, null, 'male'), p(1990, 5, 3, 10, 'female'), 'lover');
    expect(x.cacheKey).toBe(y.cacheKey);
    expect(x.cacheKey).not.toMatch(/:y\d{4}$/);
    expect(x.cacheKey.startsWith(`saju:compat:${COMPAT_PROMPT_VERSION}:lover:`)).toBe(true);
  });

  it('찾기 패턴은 지금 키·예전 버전·연도 붙은 키를 잡고, 다른 관계·다른 사람은 안 잡는다', () => {
    const c = computeCompat(p(1990, 5, 3, 10, 'female'), p(1992, 8, 21, null, 'male'), 'lover');
    const re = likeToRegex(c.seenPattern);
    const [, , , , s1, s2] = c.cacheKey.split(':');
    expect(re.test(c.cacheKey)).toBe(true);
    expect(re.test(`saju:compat:1.2:lover:${s1}:${s2}:y2026`)).toBe(true);
    expect(re.test(`saju:compat:1.1:lover:${s1}:${s2}:y2025`)).toBe(true);
    expect(re.test(`saju:compat:1.2:friend:${s1}:${s2}:y2026`)).toBe(false);
    const other = computeCompat(p(1990, 5, 3, 10, 'female'), p(1992, 8, 22, null, 'male'), 'lover');
    expect(re.test(other.cacheKey)).toBe(false);
    expect(compatCacheKey('lover', s1, s2)).toBe(c.cacheKey);
    expect(compatSeenPattern('lover', s1, s2)).toBe(c.seenPattern);
  });

  it('서버 계산은 관계·성별을 점수에 넘긴다', () => {
    const c = computeCompat(p(1990, 5, 3, 10, 'female'), p(1992, 8, 21, null, 'male'), 'coworker');
    expect(c.analysis.relation).toBe('coworker');
    const l = computeCompat(p(1990, 5, 3, 10, 'female'), p(1992, 8, 21, null, 'male'), 'lover');
    expect(l.analysis.spouseStar).toBeDefined();
  });
});
