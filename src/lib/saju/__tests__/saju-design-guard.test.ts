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
import * as fs from 'node:fs';
// node 22 에 있지만 @types/node 가 아직 모른다
const globSync = (fs as unknown as { globSync: (p: string) => string[] }).globSync;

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
    // 종합 풀이·오늘·연애·직업 결과는 2026-12-24 한지 세트로 옮겼다 (아래 '한지 화면 검사'가 본다)
  });
});

describe('공용 디자인 세트는 서버 화면에서도 쓴다', () => {
  it('saju-ui.tsx 는 "use client" 모듈에서 값을 가져오지 않는다 (서버 화면에선 값 대신 참조가 온다)', () => {
    const ui = readFileSync(join(process.cwd(), 'src/components/saju-ui.tsx'), 'utf8');
    expect(ui).not.toMatch(/from "\.\/saju-visual"/);
    expect(ui).not.toMatch(/^"use client"/m);
  });
});

/**
 * 사주 화면 전체 — 2026-12-23 사용자 "머지하고 나머지도": 종합 사주와 나머지 사주 화면이 같은 세트를 쓴다.
 * 그림(공유 이미지, 게임 카드, 아이콘 액자)만 예외이고, 그 줄 위 6줄 안에 `saju-ui: 그림` 표시를 단다.
 */
const SAJU_FILES = [
  ...globSync('src/components/saju-*.tsx'),
  ...globSync('src/components/intl-saju/*.tsx'),
  ...globSync('src/app/saju/**/*.tsx'),
  ...globSync('src/app/en/saju/**/*.tsx'),
  ...globSync('src/app/ja/saju/**/*.tsx'),
].filter(f => !f.endsWith('saju-ui.tsx') && !f.includes('skeleton'));

const RADII = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 20, 999]);
const CARD_BG = String.raw`(INK\.bgRaise|INK\.card\b|["']var\(--sj-bg-raise\)["'])`;
const CARD_LINE = String.raw`border: \`1px solid \$\{INK\.cardLine\}\``;
const HAND_CARD = new RegExp(String.raw`borderRadius: 14,\s*(${CARD_LINE},\s*background: ${CARD_BG}|background: ${CARD_BG},\s*${CARD_LINE})`);

describe('사주 화면 전체 디자인 검사', () => {
  it('검사할 사주 화면을 찾았다', () => {
    expect(SAJU_FILES.length).toBeGreaterThan(30);
    expect(SAJU_FILES).toContain('src/components/saju-page.tsx');
  });
  it('손으로 그린 칸을 잡는다', () => {
    expect(HAND_CARD.test("borderRadius: 14, border: `1px solid ${INK.cardLine}`, background: INK.card }")).toBe(true);
    expect(HAND_CARD.test("borderRadius: 14,\n      background: 'var(--sj-bg-raise)', border: `1px solid ${INK.cardLine}`")).toBe(true);
    expect(HAND_CARD.test("borderRadius: 14, border: `1px solid ${INK.cardLine}`, background: INK.bg }")).toBe(false);
  });
  for (const f of SAJU_FILES) {
    it(f, () => {
      const src = readFileSync(join(process.cwd(), f), 'utf8');
      const L = src.split('\n');
      const hits: string[] = [];
      L.forEach((l, i) => {
        const art = L.slice(Math.max(0, i - 6), i + 1).some(x => x.includes('saju-ui: 그림'));
        if (/linear-gradient|radial-gradient/.test(l) && !art) hits.push(`${i + 1}: 그라데이션 칸`);
        if (/borderLeft\s*:/.test(l) && !/INK\.hair|HAIR|'none'|"none"/.test(l)) hits.push(`${i + 1}: 왼쪽 색 테두리`);
        for (const m of l.matchAll(/borderRadius:\s*(?:[^,}]*\?\s*)?(\d+)(?:\s*:\s*(\d+))?/g)) {
          for (const g of [m[1], m[2]]) if (g !== undefined && !RADII.has(Number(g)) && !art) hits.push(`${i + 1}: 모서리 ${g} — SAJU_RADII 밖`);
        }
      });
      if (HAND_CARD.test(src)) hits.push('칸을 손으로 그림 — SAJU_CARD_FRAME / SajuCard 를 쓴다');
      expect(hits).toEqual([]);
    });
  }
});

/**
 * 한지 화면 — 정본은 종합 풀이 결과 화면 (docs/saju-hanji-spec.md, 2026-12-23).
 * 한지 부품과 한지로 옮긴 화면 구간에서는 글자 여덟 단계·모서리 3 이하·흰색 없음·고정폭 글꼴 없음을 지킨다.
 * 한자·간지를 그림처럼 크게 쓰는 글자(26 이상)와 clamp() 는 부품이 정한 값이라 통과시킨다.
 */
const HANJI_SIZES = new Set([12, 13.5, 14.5, 16, 16.5, 18, 22]);
function hanjiHits(src: string, from = 0): string[] {
  const L = src.split('\n');
  const hits: string[] = [];
  L.forEach((l, i) => {
    const art = L.slice(Math.max(0, i - 6), i + 1).some(x => x.includes('saju-ui: 그림'));
    for (const m of l.matchAll(/fontSize:\s*([0-9.]+)\b/g)) {
      const n = Number(m[1]);
      if (n < 26 && !HANJI_SIZES.has(n)) hits.push(`${from + i + 1}: 글자 크기 ${n} — 여덟 단계 밖 (HANJI_TYPE)`);
    }
    for (const m of l.matchAll(/borderRadius:\s*(?:[^,}]*\?\s*)?(\d+)(?:\s*:\s*(\d+))?/g)) {
      for (const g of [m[1], m[2]]) if (g !== undefined && Number(g) > 3 && Number(g) !== 999 && !art) hits.push(`${from + i + 1}: 모서리 ${g} — 한지 화면은 3 이하`);
    }
    // 바탕·글자색으로 쓴 흰색만 — SVG 마스크의 흰색은 색이 아니라 가림값이다
    if (/(background|backgroundColor|color):\s*["'`]#fff(fff)?\b/i.test(l)) hits.push(`${from + i + 1}: 흰색 — paperLight 를 쓴다`);
    if (/fontFamily:\s*MONO\b/.test(l)) hits.push(`${from + i + 1}: 고정폭 글꼴`);
  });
  return hits;
}
/** 파일에서 함수 하나의 구간(다음 최상위 선언 전까지)만 잘라 온다 */
function sliceFn(src: string, name: string): { text: string; line: number } {
  const a = src.search(new RegExp(String.raw`^(export )?function ${name}\(`, 'm'));
  if (a < 0) throw new Error(`${name} 을 찾지 못했다`);
  const rest = src.slice(a + 1);
  const b = rest.search(/^(export )?(function|const) /m);
  return { text: src.slice(a, b < 0 ? undefined : a + 1 + b), line: src.slice(0, a).split('\n').length - 1 };
}

describe('한지 화면 검사 (docs/saju-hanji-spec.md)', () => {
  // 한지로 옮긴 파일 — 파일 전체를 본다 (2026-12-24: 사주 화면 전부)
  for (const f of [
    'src/components/saju-hanji.tsx',
    'src/components/saju-hanji-panel.tsx',
    'src/components/saju-cards.tsx',
    'src/components/saju-welcome-back.tsx',
    'src/components/saju-free-tools.tsx',
    'src/app/saju/page.tsx',
    'src/components/saju-2027-report-page.tsx',
    'src/components/saju-2027-sample-peek.tsx',
    'src/components/saju-sijin.tsx',
    'src/components/saju-2027-report.tsx',
    'src/components/saju-2027-detail.tsx',
    'src/app/saju/2027/report/sample/page.tsx',
    'src/components/saju-page.tsx',
    'src/components/saju-flow.tsx',
    'src/components/saju-guide.tsx',
    'src/components/saju-manse.tsx',
    'src/app/saju/manse/page.tsx',
    'src/components/saju-group-page.tsx',
    'src/components/saju-wrapped-page.tsx',
    'src/app/saju/2027/page.tsx',
    'src/app/saju/2027/tti-links.tsx',
    'src/app/saju/2027/tti/[animal]/page.tsx',
    'src/app/saju/2027/samjae/page.tsx',
    'src/components/saju-dogam.tsx',
    'src/app/saju/dogam/page.tsx',
    'src/components/saju-world.tsx',
    'src/app/saju/world/page.tsx',
    'src/components/saju-compat-page.tsx',
    'src/components/saju-compat-invite-page.tsx',
    'src/components/saju-compat-ui.tsx',
    'src/app/saju/ilju/[pillar]/page.tsx',
    'src/components/ilju-cta.tsx',
    'src/app/saju/terms/page.tsx',
    'src/app/saju/view/[id]/page.tsx',
    'src/app/saju/view/[id]/skeleton.tsx',
    'src/components/saju-history.tsx',
    'src/components/saju-paywall.tsx',
    'src/components/saju-birth-input.tsx',
    'src/components/saju-invite-share.tsx',
    'src/components/saju-capture-mark.tsx',
  ]) {
    it(f, () => {
      expect(hanjiHits(readFileSync(join(process.cwd(), f), 'utf8'))).toEqual([]);
    });
  }
  it('검사기가 어긴 것을 잡는다', () => {
    expect(hanjiHits('fontSize: 15, borderRadius: 12')).toHaveLength(2);
    expect(hanjiHits("fontSize: 60, borderRadius: 2, fontSize: 'clamp(22px, 5.8vw, 25px)'")).toEqual([]);
  });
});
