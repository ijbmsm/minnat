/**
 * 영어·일본어 사주 — 해외 출생 변환, 고정 풀이 빈칸, 번역 누락 검사.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, it, expect } from 'vitest';
import { buildSeolgiIndex, type SeolgiRow } from '../seolgi-loader';
import { computeFourPillars, fromKST } from '../engine';
import { STEMS, BRANCHES, ELEMENTS, SIPSHIN } from '../constants';
import { calcIntlSaju, INTL_CITIES, parseIntlBirth, defaultCityId, isRealDate } from '../intl/birth';
import { buildIntlReading, branchRelation, intlToday } from '../intl/reading';
import { STEM_INTL, BRANCH_INTL, ELEMENT_INTL, TEN_GOD_INTL, STEM_SLUG, SLUG_STEM } from '../intl/names';
import { DAY_MASTER_INTL } from '../intl/day-master';
import { COPY } from '../intl/copy';
import { INTL_LANGS, hreflang, intlPath } from '../intl/locale';

const INDEX = buildSeolgiIndex(JSON.parse(readFileSync(join(process.cwd(), 'public', 'seolgi.json'), 'utf-8')) as SeolgiRow[]);
const pillar = (p: { stem: string; branch: string } | null) => (p ? `${p.stem}${p.branch}` : null);

describe('해외 출생 변환', () => {
  it('서울 출생은 한국 입력과 같다', () => {
    const a = calcIntlSaju(INDEX, { year: 1995, month: 3, day: 14, hour: 13, minute: 30, sex: 'female', cityId: 'seoul' });
    const b = computeFourPillars(INDEX, fromKST(1995, 3, 14, 13, 30, 126.98), 'female');
    expect([a.year, a.month, a.day, a.hour].map(pillar)).toEqual([b.year, b.month, b.day, b.hour].map(pillar));
  });

  it('뉴욕 밤 11시 출생은 한국 날짜(다음 날 오후)가 아니라 뉴욕 날짜로 일주가 정해진다', () => {
    // 2000-01-01 23:00 EST = 2000-01-02 13:00 KST. 일주는 뉴욕 달력 1월 1일 = 戊午
    const fp = calcIntlSaju(INDEX, { year: 2000, month: 1, day: 1, hour: 23, minute: 0, sex: 'male', cityId: 'newyork' });
    expect(pillar(fp.day)).toBe('무오');
    expect(fp.hour?.branch).toBe('자'); // 뉴욕 경도(74°W)는 동부표준시(75°W)보다 4분 빠르다 → 약 23:04, 子시(야자시)
  });

  it('도쿄는 같은 시계(UTC+9)라도 경도 보정으로 한국보다 시각이 늦게 잡힌다', () => {
    // 도쿄 12:50 → 평균태양시 약 13:09 (未시). 서울 12:50 → 약 12:18 (午시)
    const tokyo = calcIntlSaju(INDEX, { year: 1990, month: 6, day: 1, hour: 12, minute: 50, sex: 'male', cityId: 'tokyo' });
    const seoul = calcIntlSaju(INDEX, { year: 1990, month: 6, day: 1, hour: 12, minute: 50, sex: 'male', cityId: 'seoul' });
    expect(tokyo.hour?.branch).toBe('미');
    expect(seoul.hour?.branch).toBe('오');
  });

  it('시간을 모르면 시주 없이', () => {
    const fp = calcIntlSaju(INDEX, { year: 1988, month: 8, day: 8, hour: null, minute: 0, sex: 'male', cityId: 'london' });
    expect(fp.hour).toBeNull();
    expect(buildIntlReading(fp, 2026).timeKnown).toBe(false);
  });

  it('모든 도시의 시간대가 이 런타임에서 열린다', () => {
    for (const c of INTL_CITIES) {
      expect(() => new Intl.DateTimeFormat('en-US', { timeZone: c.tz })).not.toThrow();
      expect(Math.abs(c.lon)).toBeLessThanOrEqual(180);
    }
    expect(new Set(INTL_CITIES.map((c) => c.id)).size).toBe(INTL_CITIES.length);
  });

  it('기본 도시와 저장 형식', () => {
    expect(defaultCityId('ja')).toBe('tokyo');
    expect(defaultCityId('en', 'Europe/London')).toBe('london');
    expect(parseIntlBirth(JSON.stringify({ year: 1990, month: 2, day: 3, hour: null, minute: 0, sex: 'male', cityId: 'paris' }))?.cityId).toBe('paris');
    expect(parseIntlBirth(JSON.stringify({ year: 1990, month: 2, day: 3, hour: null, minute: 0, sex: 'male', cityId: 'atlantis' }))).toBeNull();
    expect(isRealDate(2023, 2, 29)).toBe(false);
    expect(isRealDate(2024, 2, 29)).toBe(true);
  });
});

describe('기본 풀이', () => {
  it('오행 개수 합이 글자 수와 같고, 표 순서는 시·일·월·년', () => {
    const fp = calcIntlSaju(INDEX, { year: 1995, month: 3, day: 14, hour: 13, minute: 30, sex: 'female', cityId: 'la' });
    const r = buildIntlReading(fp, 2026);
    expect(r.rows.map((x) => x.palace)).toEqual(['시', '일', '월', '년']);
    expect(r.elements.reduce((s, e) => s + e.count, 0)).toBe(r.elementTotal);
    expect(r.thisYear.year).toBe(2026);
    expect(`${r.thisYear.stem}${r.thisYear.branch}`).toBe('병오');
    expect(`${r.nextYear.stem}${r.nextYear.branch}`).toBe('정미');
  });

  it('지지 관계', () => {
    expect(branchRelation('자', '오')).toBe('clash');
    expect(branchRelation('오', '미')).toBe('harmony');
    expect(branchRelation('인', '인')).toBe('same');
    expect(branchRelation('자', '인')).toBeNull();
  });

  it('오늘 일진은 같은 날짜면 같다', () => {
    const t = intlToday(INDEX, '갑', '자', { year: 2024, month: 1, day: 1 });
    expect(`${t.pillar.stem}${t.pillar.branch}`).toBe('갑자'); // 2024-01-01 = 甲子 (엔진 기준점)
    expect(t.tenGod).toBe('비견');
  });
});

describe('번역 빈칸 없음', () => {
  it('용어·일간·문구가 두 언어 다 채워져 있다', () => {
    for (const lang of INTL_LANGS) {
      for (const s of STEMS) {
        expect(STEM_INTL[s].name[lang]).toBeTruthy();
        const d = DAY_MASTER_INTL[s][lang];
        for (const v of Object.values(d)) expect(v.length).toBeGreaterThan(3);
      }
      for (const b of BRANCHES) expect(BRANCH_INTL[b].animal[lang]).toBeTruthy();
      for (const e of ELEMENTS) for (const k of ['name', 'gist', 'lack', 'excess', 'lucky'] as const) expect(ELEMENT_INTL[e][k][lang]).toBeTruthy();
      for (const g of SIPSHIN) for (const k of ['name', 'classic', 'gist', 'theme'] as const) expect(TEN_GOD_INTL[g][k][lang]).toBeTruthy();
      expect(COPY[lang].faq.length).toBeGreaterThanOrEqual(5);
    }
  });

  it('일본어 문구에 한국어(한글)가 섞이지 않는다 (사주 원어 표기 제외)', () => {
    const hangul = /[가-힣]/;
    const allowed = new Set(['사주', '사']);
    const strings = JSON.stringify([COPY.ja, Object.values(DAY_MASTER_INTL).map((d) => d.ja)]);
    const found = (strings.match(/[가-힣]+/g) ?? []).filter((w) => !allowed.has(w));
    expect(found).toEqual([]);
    expect(hangul.test(JSON.stringify(Object.values(DAY_MASTER_INTL).map((d) => d.en)))).toBe(false);
  });

  it('주소·hreflang', () => {
    expect(intlPath('en')).toBe('/en/saju');
    expect(intlPath('ja', 'today')).toBe('/ja/saju/today');
    expect(hreflang('', '/saju')).toEqual({ ko: '/saju', en: '/en/saju', ja: '/ja/saju', 'x-default': '/en/saju' });
    for (const s of STEMS) expect(SLUG_STEM[STEM_SLUG[s]]).toBe(s);
  });
});

describe('단톡방 궁합 번역', () => {
  it('단계·역할·문구가 두 언어 다 있고, 한글이 섞이지 않는다', async () => {
    const g = await import('../intl/group-copy');
    const levels = ['천생연분', '좋음', '보통', '노력 필요', '주의'] as const;
    for (const lang of INTL_LANGS) {
      for (const lv of levels) {
        expect(g.LEVEL_INTL[lv][lang]).toBeTruthy();
        expect(g.PAIR_LINE[lv][lang]).toBeTruthy();
        expect(g.LOW_LINE[lv][lang]).toBeTruthy();
      }
      for (const r of ['mood', 'treasurer', 'second', 'taxi'] as const) expect(g.ROLE_INTL[r].label[lang]).toBeTruthy();
      expect(g.EXAMPLE_NAMES[lang]).toHaveLength(4);
      for (const t of [0, 18, 25, 32]) expect(g.kundaliLineIntl(t, lang)).toBeTruthy();
      for (const m of [{ money: 2, pals: 0 }, { money: 0, pals: 1 }, { money: 0, pals: 0 }]) expect(g.payerWhy(m, lang)).toBeTruthy();
    }
    const all = JSON.stringify([g.GROUP_COPY, ...[g.LEVEL_INTL, g.PAIR_LINE, g.LOW_LINE, g.ROLE_INTL].map((x) => Object.values(x)), g.EXAMPLE_NAMES]); // 열쇠(한국어 단계 이름)는 빼고 값만
    expect(all.match(/[가-힣]+/g) ?? []).toEqual([]);
    expect(g.nicknameIntl('계', '사', 'en')).toBe('Black Snake');
    expect(g.nicknameIntl('계', '사', 'ja')).toBe('黒い蛇');
  });
});
