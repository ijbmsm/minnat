/**
 * 화면 부품 기준(docs/saju-style.md §4) — 기능마다 따로 그리던 것이 다시 생기지 않게.
 * 2026-12-23 사용자: "모든 풀이, 모든 기능들이 너무 제각각이야".
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../../../..');
const comps = [
  ...readdirSync(join(ROOT, 'src/components')).filter(f => /^saju-.*\.tsx$/.test(f)).map(f => join(ROOT, 'src/components', f)),
  ...readdirSync(join(ROOT, 'src/components/intl-saju')).map(f => join(ROOT, 'src/components/intl-saju', f)),
];
const read = (p: string) => readFileSync(p, 'utf-8');

describe('사주 화면 부품 — 하나씩만', () => {
  it('카드 바탕을 종이색으로 박아 두지 않는다 (다크 모드에서 혼자 튄다) — var(--sj-bg-raise) 를 쓴다', () => {
    const bad = comps.filter(p => /rgba\(250,\s*248,\s*243|#2[0-4][0-9a-f]{4}\b/.test(read(p)));
    expect(bad.map(p => p.replace(ROOT + '/', ''))).toEqual([]);
  });
  it('영어·일본어 풀이는 공용 원국 표(PillarColumns)와 오행 막대(OhaengStackBar)를 쓴다', () => {
    // 만세력은 2026-12-24 한지 디자인으로 옮기면서 괘선 표(HanjiTable)·가는 막대(HanjiMeter)로 바꿨다 (docs/saju-hanji-spec.md)
    for (const f of ['src/components/intl-saju/intl-saju-app.tsx']) {
      const src = read(join(ROOT, f));
      expect(src, f).toContain('<PillarColumns');
      expect(src, f).toContain('<OhaengStackBar');
      expect(src, f).not.toMatch(/<table[\s>]/);
    }
  });
  it('만세력은 한지 괘선 표로 그린다', () => {
    const src = read(join(ROOT, 'src/components/saju-manse.tsx'));
    expect(src).toMatch(/HanjiTable|hanjiCell/);
    expect(src).not.toMatch(/<table[\s>]/);
  });
  it('12운성은 lib/saju/unsung 하나로 센다 (화면마다 따로 세지 않는다)', () => {
    for (const p of comps) expect(read(p), p).not.toMatch(/UNSUNG_YANG_START|function getUnsung/);
  });
});
