/**
 * 공개 만세력 API·MCP 공용 — AI 없이 계산만 한다 (API 비용 0).
 *
 * 입구: /api/v1/manse, /api/v1/day, /api/mcp (MCP 도구 세 개)
 * 계산은 사이트와 같은 엔진(engine.ts → chart.ts)을 쓴다. 화면 전용으로 다시 짜지 않는다.
 * 모든 응답에 출처(attribution)를 넣는다 — 외부 서비스가 결과를 보여 줄 때 술자리 링크가 함께 나가게.
 */
import { SITE_URL } from '../seo';
import type { SeolgiIndex } from './seolgi-loader';
import { computeFourPillars, fromKST, DEFAULT_TIME_CORRECTION, type FourPillars, type Pillar, type TimeCorrection, type DayBoundaryRule } from './engine';
import { analyzeChart, dayPillarOn, seyunPillar } from './chart';
import { JIJANGGAN } from './advanced';
import { STEM_DATA, BRANCH_DATA, STEMS, BRANCHES, type Stem, type Branch, type Element } from './constants';
import { getSipshin, getBranchSipshin } from './sipshin';
import { iljuCard, parseIlju } from './ilju';
import { lunarToSolar } from './lunar';

/** 1.1 (2026-12-27): 지지의 tenGod 를 본기(hiddenStems 의 정기) 기준으로 — 子·午·巳·亥 에서 정·편이 뒤집혀 있었다. yinYang 은 지지의 겉 음양 그대로다. */
export const API_VERSION = '1.1';

/** 출처 표기 — 모든 응답에 그대로 붙는다 */
export const ATTRIBUTION = {
  name: '술자리 무료 만세력',
  url: `${SITE_URL}/saju/manse`,
  site: SITE_URL,
  docs: `${SITE_URL}/developers`,
  logo: `${SITE_URL}/icon-512.png`,
  logoSmall: `${SITE_URL}/icon-192.png`,
  text: '만세력 계산: 술자리 무료 만세력 (drinkplace.kr)',
  html: `<a href="${SITE_URL}/saju/manse" rel="noopener">만세력 계산: 술자리 무료 만세력</a>`,
  notice: '결과를 화면이나 답변에 쓸 때는 이 출처 문구와 링크를 함께 보여 주세요.',
} as const;

const POS_KO: Record<string, string> = { yeogi: '여기', junggi: '중기', jeongi: '정기' };
const PALACE_KEYS = ['year', 'month', 'day', 'hour'] as const;
const YANG = (b: boolean) => (b ? '양' : '음');

export interface ManseInput {
  year: number; month: number; day: number;
  /** null = 시간 모름 */
  hour: number | null;
  minute: number;
  /** 대운 방향에 필요. 없으면 대운을 빼고 답한다 */
  sex: 'male' | 'female' | null;
  calendar: 'solar' | 'lunar';
  leapMonth: boolean;
  longitude: number;
  correction: TimeCorrection;
  dayBoundary: DayBoundaryRule;
}

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

type Raw = Record<string, unknown>;
const str = (v: unknown): string | undefined => (v === undefined || v === null || v === '' ? undefined : String(v).trim());

function bool(v: unknown): boolean {
  const s = str(v)?.toLowerCase();
  return s === 'true' || s === '1' || s === 'yes' || s === 'y';
}

/** 쿼리스트링·MCP 인자 공용 파서. 잘못된 값은 한국어+영어 한 줄 오류로 돌려준다. */
export function parseManseInput(raw: Raw): ParseResult<ManseInput> {
  const date = str(raw.date);
  const m = date?.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return { ok: false, error: 'date 는 YYYY-MM-DD 형식이어야 해요 (date must be YYYY-MM-DD)' };
  const year = +m[1], month = +m[2], day = +m[3];
  if (year < 1900 || year > 2100) return { ok: false, error: '1900~2100년만 계산할 수 있어요 (year must be 1900-2100)' };
  if (month < 1 || month > 12 || day < 1 || day > 31) return { ok: false, error: '없는 날짜예요 (invalid date)' };

  const time = str(raw.time);
  let hour: number | null = null, minute = 0;
  if (time && time.toLowerCase() !== 'unknown') {
    const t = time.match(/^(\d{1,2}):(\d{2})$/);
    if (!t || +t[1] > 23 || +t[2] > 59) return { ok: false, error: 'time 은 HH:MM (00:00~23:59) 이어야 해요 (time must be HH:MM)' };
    hour = +t[1]; minute = +t[2];
  }

  const sexRaw = str(raw.sex)?.toLowerCase();
  let sex: ManseInput['sex'] = null;
  if (sexRaw) {
    if (['male', 'm', '남', '남자'].includes(sexRaw)) sex = 'male';
    else if (['female', 'f', '여', '여자'].includes(sexRaw)) sex = 'female';
    else return { ok: false, error: 'sex 는 male 또는 female 이에요' };
  }

  const cal = (str(raw.calendar) ?? 'solar').toLowerCase();
  if (cal !== 'solar' && cal !== 'lunar') return { ok: false, error: 'calendar 는 solar 또는 lunar 예요' };

  const lonRaw = str(raw.longitude ?? raw.lon);
  const longitude = lonRaw === undefined ? 127.0 : Number(lonRaw);
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) return { ok: false, error: 'longitude 는 -180~180 숫자예요' };

  const corr = (str(raw.correction) ?? DEFAULT_TIME_CORRECTION).toLowerCase();
  if (corr !== 'true_solar' && corr !== 'local_mean' && corr !== 'standard') {
    return { ok: false, error: 'correction 은 true_solar, local_mean, standard 중 하나예요' };
  }
  const zi = (str(raw.day_boundary ?? raw.dayBoundary) ?? 'midnight').toLowerCase();
  if (zi !== 'midnight' && zi !== 'zi_hour') return { ok: false, error: 'day_boundary 는 midnight 또는 zi_hour 예요' };

  return {
    ok: true,
    value: {
      year, month, day, hour, minute, sex,
      calendar: cal, leapMonth: bool(raw.leap ?? raw.leap_month), longitude,
      correction: corr, dayBoundary: zi,
    },
  };
}

function stemOut(s: Stem, dm: Stem | null) {
  const d = STEM_DATA[s];
  return { ko: s, hanja: d.hanja, element: d.element, yinYang: YANG(d.yang), tenGod: dm ? getSipshin(dm, s) : null };
}

function branchOut(b: Branch, dm: Stem) {
  const d = BRANCH_DATA[b];
  return {
    ko: b, hanja: d.hanja, element: d.element, yinYang: YANG(d.yang), animal: d.animal,
    tenGod: getBranchSipshin(dm, b),
    hiddenStems: JIJANGGAN[b].map(h => ({ ko: h.stem, hanja: STEM_DATA[h.stem].hanja, role: POS_KO[h.pos] ?? h.pos })),
  };
}

function pillarOut(p: Pillar, dm: Stem, isDayMaster = false) {
  return {
    ganji: `${p.stem}${p.branch}`,
    hanja: `${STEM_DATA[p.stem].hanja}${BRANCH_DATA[p.branch].hanja}`,
    stem: stemOut(p.stem, isDayMaster ? null : dm),
    branch: branchOut(p.branch, dm),
  };
}

function iljuOut(stem: Stem, branch: Branch) {
  const c = iljuCard(stem, branch);
  return {
    name: `${c.pillar}일주`,
    hanja: c.hanja,
    nickname: c.nickname,
    vibe: c.vibe,
    keywords: c.keywords,
    seat: c.seat,
    url: `${SITE_URL}/saju/ilju/${encodeURIComponent(c.pillar)}`,
  };
}

const STRENGTH_KO = { strong: '신강', neutral: '중화', weak: '신약' } as const;

/** 원국 계산. 사이트 /saju/manse 와 같은 엔진·같은 기본값(서울 경도, 지역시 local_mean, 자정 기준). */
export function computeManse(index: SeolgiIndex, input: ManseInput) {
  const solar = input.calendar === 'lunar'
    ? lunarToSolar(input.year, input.month, input.day, input.leapMonth)
    : { year: input.year, month: input.month, day: input.day };
  const fp: FourPillars = computeFourPillars(
    index,
    fromKST(solar.year, solar.month, solar.day, input.hour, input.minute, input.longitude, input.dayBoundary, input.correction),
    input.sex ?? 'male',
  );
  const facts = analyzeChart(fp);
  const dm = fp.day.stem;
  const pillars: Record<string, ReturnType<typeof pillarOut> | null> = {};
  for (const k of PALACE_KEYS) {
    const p = fp[k];
    pillars[k] = p ? pillarOut(p, dm, k === 'day') : null;
  }
  const ys = facts.advanced.yongSin;
  return {
    apiVersion: API_VERSION,
    input: {
      ...input,
      solarDate: `${solar.year}-${String(solar.month).padStart(2, '0')}-${String(solar.day).padStart(2, '0')}`,
      timeKnown: input.hour !== null,
    },
    pillars,
    /** 전통 표기 순서(시 일 월 년). 시간 모름이면 시주 자리가 -- */
    eightCharacters: [...PALACE_KEYS].reverse().map(k => pillars[k]?.hanja ?? '--').join(' '),
    dayMaster: { ...stemOut(dm, null), image: STEM_DATA[dm].image },
    ilju: iljuOut(fp.day.stem, fp.day.branch),
    elements: facts.elements as Record<Element, number>,
    tenGods: facts.tenGodCounts,
    bodyStrength: STRENGTH_KO[facts.advanced.bodyStrength],
    yongsin: { element: ys.yongsin, label: ys.label, note: 'heuristic (억부법)' },
    sinsal: facts.sinsal.map(s => s.name),
    // startAge = 대운수(절기까지 일수 ÷ 3, 반올림) — 다른 만세력 앱이 보여 주는 숫자. startYear = 실제로 바뀌는 해.
    daeun: input.sex
      ? facts.daeun.map(d => ({
          startAge: d.daeunSu, startYear: d.startYear,
          ganji: `${d.stem}${d.branch}`, hanja: `${STEM_DATA[d.stem].hanja}${BRANCH_DATA[d.branch].hanja}`,
          tenGods: [d.sipshinStem, d.sipshinBranch],
        }))
      : null,
    calendar: {
      sajuYear: fp.trace.sajuYear,
      monthTerm: fp.trace.monthTermName,
      monthTermAt: fp.trace.jieUTC,
      ipchunAt: fp.trace.ipchunUTC,
      nearSolarTermBoundary: fp.trace.boundaryCaution,
      timezoneNote: fp.trace.tzAdjust,
      timeCorrection: input.correction,
    },
    attribution: ATTRIBUTION,
  };
}

export function parseDayInput(raw: Raw): ParseResult<{ year: number; month: number; day: number }> {
  const date = str(raw.date);
  if (!date) {
    const k = new Date(Date.now() + 9 * 3600_000);
    return { ok: true, value: { year: k.getUTCFullYear(), month: k.getUTCMonth() + 1, day: k.getUTCDate() } };
  }
  const m = date.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return { ok: false, error: 'date 는 YYYY-MM-DD 형식이어야 해요 (date must be YYYY-MM-DD)' };
  const year = +m[1], month = +m[2], day = +m[3];
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return { ok: false, error: '1900~2100년 사이의 날짜만 돼요' };
  }
  return { ok: true, value: { year, month, day } };
}

function plainPillar(p: Pillar) {
  return {
    ganji: `${p.stem}${p.branch}`,
    hanja: `${STEM_DATA[p.stem].hanja}${BRANCH_DATA[p.branch].hanja}`,
    elements: [STEM_DATA[p.stem].element, BRANCH_DATA[p.branch].element],
    animal: BRANCH_DATA[p.branch].animal,
  };
}

/** 날짜의 간지(연·월·일). 정오(KST) 기준 — 그날의 일진. */
export function computeDay(index: SeolgiIndex, d: { year: number; month: number; day: number }) {
  const fp = computeFourPillars(index, fromKST(d.year, d.month, d.day, 12, 0, 127.0), 'male');
  const dayP = dayPillarOn(index, d.year, d.month, d.day);
  return {
    apiVersion: API_VERSION,
    date: `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`,
    year: plainPillar(fp.year),
    month: plainPillar(fp.month),
    day: plainPillar(dayP),
    seyun: plainPillar(seyunPillar(d.year)),
    ilju: iljuOut(dayP.stem, dayP.branch),
    note: '연·월주는 그날 정오(한국 시간) 기준이에요. 절입일에는 시각에 따라 바뀔 수 있어요.',
    attribution: ATTRIBUTION,
  };
}

/** 60갑자 일주 설명 (고정 글, AI 아님) */
export function computeIlju(raw: Raw): ParseResult<ReturnType<typeof iljuOut> & { attribution: typeof ATTRIBUTION }> {
  const name = str(raw.ilju ?? raw.name);
  if (!name) return { ok: false, error: 'ilju 에 갑자·을축 같은 일주 이름을 넣어 주세요' };
  const p = parseIlju(name) ?? parseHanja(name);
  if (!p) return { ok: false, error: `${name} 은 60갑자 일주가 아니에요` };
  return { ok: true, value: { ...iljuOut(p.stem, p.branch), attribution: ATTRIBUTION } };
}

function parseHanja(s: string): { stem: Stem; branch: Branch } | null {
  const v = s.replace(/日柱$|일주$/, '').trim();
  if (v.length !== 2) return null;
  const stem = STEMS.find(x => STEM_DATA[x].hanja === v[0]);
  const branch = BRANCHES.find(x => BRANCH_DATA[x].hanja === v[1]);
  if (!stem || !branch) return null;
  return parseIlju(`${stem}${branch}`);
}

/** 사람이 읽는 한 단락 요약 — MCP 도구의 text 출력에 쓴다 */
export function manseSummary(r: ReturnType<typeof computeManse>): string {
  const p = r.pillars;
  const line = (k: string, label: string) => {
    const x = p[k];
    return x ? `${label} ${x.ganji}(${x.hanja})` : `${label} 모름`;
  };
  const el = Object.entries(r.elements).map(([k, v]) => `${k}${v}`).join(' ');
  const daeun = r.daeun ? `\n대운: ${r.daeun.slice(0, 5).map(d => `${d.startAge}세 ${d.ganji}`).join(', ')}` : '';
  return [
    `사주 여덟 글자(시 일 월 년): ${r.eightCharacters}`,
    `${line('year', '연주')}, ${line('month', '월주')}, ${line('day', '일주')}, ${line('hour', '시주')}`,
    `일간 ${r.dayMaster.ko}(${r.dayMaster.hanja}, ${r.dayMaster.element}) · ${r.ilju.name}: ${r.ilju.vibe}`,
    `오행 개수: ${el} · ${r.bodyStrength}${r.yongsin.element ? ` · 용신 ${r.yongsin.element}` : ''}`,
    `절기: ${r.calendar.monthTerm} 이후 · 시각 보정: ${r.calendar.timeCorrection}${daeun}`,
    '',
    `${ATTRIBUTION.text} — ${ATTRIBUTION.url}`,
    ATTRIBUTION.notice,
  ].join('\n');
}
