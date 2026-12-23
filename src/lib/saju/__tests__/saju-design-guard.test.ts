/**
 * 사주 화면 디자인 검사 — 바깥 틀은 공용 디자인 세트(components/saju-ui.tsx)만 쓴다 (docs/saju-style.md §4).
 * 2026-12-23 사용자: "디자인 관련된 것들은 그냥 컴포넌트로 정리할 건 정리하고 어느 정도 통일이 되어 있어야 하는데
 * 자꾸 이렇게 매번 바꾸면 어카냐?"
 *
 * 공용 세트로 옮긴 화면은 아래 목록에 넣는다. 옮긴 화면에서 칸을 새로 그리면 이 검사가 막는다.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const MIGRATED = [
  'src/components/saju-2027-report.tsx',
  'src/components/saju-2027-report-page.tsx',
  'src/components/saju-2027-detail.tsx',
];

const RULES: { what: string; re: RegExp }[] = [
  { what: '그라데이션 칸', re: /linear-gradient|radial-gradient/ },
  { what: '왼쪽 색 테두리', re: /borderLeft\s*:/ },
  { what: '반투명 칸(INK.card) — SAJU_CARD 를 쓴다', re: /background:\s*INK\.card\b/ },
  { what: '모서리 15~24 칸 — 칸은 SAJU_CARD(14)', re: /borderRadius:\s*(1[5-9]|2[0-4])\b/ },
  { what: '화면마다 새로 만든 card 스타일', re: /const card\s*:\s*React\.CSSProperties\s*=\s*\{/ },
  { what: '알약 칩(999 둥근 칸에 회색 바탕) — SajuKeywords 를 쓴다', re: /borderRadius:\s*999[^}]*background:\s*INK\.panel/ },
];

describe('사주 화면 디자인 검사 (공용 디자인 세트)', () => {
  for (const f of MIGRATED) {
    it(f, () => {
      const src = readFileSync(join(process.cwd(), f), 'utf8');
      const hits = RULES.flatMap(r => src.split('\n').map((l, i) => (r.re.test(l) ? `${i + 1}: ${r.what}` : null)).filter(Boolean));
      expect(hits).toEqual([]);
    });
  }
  it('공용 디자인 세트의 칸 값은 종합 풀이 칸과 같다', () => {
    const ui = readFileSync(join(process.cwd(), 'src/components/saju-ui.tsx'), 'utf8');
    expect(ui).toMatch(/borderRadius: 14/);
    expect(ui).toMatch(/background: INK\.bgRaise/);
    const page = readFileSync(join(process.cwd(), 'src/components/saju-page.tsx'), 'utf8');
    expect(page).toMatch(/borderRadius: 14,\s*\n\s*background: 'var\(--sj-bg-raise\)', border: `1px solid \$\{INK\.cardLine\}`/);
  });
});

describe('공용 디자인 세트는 서버 화면에서도 쓴다', () => {
  it('saju-ui.tsx 는 "use client" 모듈에서 값을 가져오지 않는다 (서버 화면에선 값 대신 참조가 온다)', () => {
    const ui = readFileSync(join(process.cwd(), 'src/components/saju-ui.tsx'), 'utf8');
    expect(ui).not.toMatch(/from "\.\/saju-visual"/);
    expect(ui).not.toMatch(/^"use client"/m);
  });
});
