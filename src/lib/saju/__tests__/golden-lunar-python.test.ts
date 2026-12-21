/**
 * 독립 만세력 대조 — lunar_python(6tail, MIT)이 낸 4주를 공개 진입점 calcSajuServer 로 맞춰 본다.
 * 생성: scripts/gen-saju-golden.py (표본 규칙·출처는 fixture 의 meta 에 있다).
 *
 * 엔진 내부를 보지 않는다 — 다른 작업이 엔진 구조를 바꿔도 이 테스트는 입출력만 본다.
 * 표본은 시진 한가운데·절기에서 1일 이상 떨어진 시각만이라, 두 구현의 경계 규칙 차이로는 갈리지 않는다.
 * 여기서 갈리면 어느 한쪽 계산이 틀린 것이다 — KASI 로 다시 확인한다(scripts/verify-*-kasi.ts).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import path from 'path';
import { calcSajuServer } from '../server';

interface GoldenCase {
  input: { year: number; month: number; day: number; hour: number; minute: number };
  beijingClock: string;
  expected: { year: string; month: string; day: string; hour: string };
  note?: string;
}

const golden: { meta: { source: string }; cases: GoldenCase[] } = JSON.parse(
  readFileSync(path.join(__dirname, 'fixtures', 'golden-lunar-python.json'), 'utf8'),
);

const gz = (p: { stem: string; branch: string } | null) => (p ? p.stem + p.branch : null);

describe(`독립 만세력 대조 (${golden.cases.length}건, lunar_python)`, () => {
  it('표본이 충분하고 기준점 두 개가 들어 있다', () => {
    expect(golden.cases.length).toBeGreaterThanOrEqual(100);
    expect(golden.cases.find((c) => c.input.year === 1999 && c.input.month === 4 && c.input.day === 4)?.expected.day).toBe('병술');
    expect(golden.cases.find((c) => c.input.year === 2024 && c.input.month === 1 && c.input.day === 1)?.expected.day).toBe('갑자');
  });

  it.each(golden.cases.map((c) => [`${c.input.year}-${c.input.month}-${c.input.day} ${c.input.hour}:${String(c.input.minute).padStart(2, '0')}${c.note ? ` (${c.note})` : ''}`, c] as const))(
    '%s',
    (_label, c) => {
      const r = calcSajuServer(c.input.year, c.input.month, c.input.day, c.input.hour, 'male', 127, c.input.minute, 'midnight', 'true_solar');
      expect({ year: gz(r.year), month: gz(r.month), day: gz(r.day), hour: gz(r.hour) }).toEqual(c.expected);
    },
  );
});
