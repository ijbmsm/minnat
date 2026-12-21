/**
 * 해외용 기본 풀이 — 결정적(AI 없음). 사이트 공통 엔진(analyzeChart)의 값을 고정 번역 문장에 붙인다.
 * 화면 전용으로 계산을 다시 짜지 않는다 (CLAUDE.md: 신살·궁합이 화면과 AI 에서 달랐던 원인).
 */
import type { SeolgiIndex } from '../seolgi-loader';
import type { FourPillars, Pillar } from '../engine';
import { analyzeChart, currentDaeun, dayPillarOn, seyunPillar } from '../chart';
import { getSipshin, getBranchSipshin } from '../sipshin';
import { BRANCHES, ELEMENTS, type Stem, type Branch, type Element, type Sipshin } from '../constants';
import type { Lang } from './locale';

export interface IntlPillarRow {
  palace: '시' | '일' | '월' | '년';
  pillar: Pillar | null;
  /** 일간 본인은 null */
  tenGodStem: Sipshin | null;
  tenGodBranch: Sipshin | null;
}

export interface IntlReading {
  dayMaster: Stem;
  dayBranch: Branch;
  /** 화면 순서: 시 · 일 · 월 · 년 (한국 만세력과 같은 오른쪽→왼쪽 읽기) */
  rows: IntlPillarRow[];
  elements: { el: Element; count: number }[];
  elementTotal: number;
  strongest: Element[];
  missing: Element[];
  strength: 'strong' | 'neutral' | 'weak';
  helpful: Element | null;
  daeunNow: { startAge: number; startYear: number; stem: Stem; branch: Branch; tenGod: Sipshin } | null;
  thisYear: { year: number; stem: Stem; branch: Branch; tenGod: Sipshin };
  nextYear: { year: number; stem: Stem; branch: Branch; tenGod: Sipshin };
  timeKnown: boolean;
}

export function buildIntlReading(fp: FourPillars, nowYear: number): IntlReading {
  const facts = analyzeChart(fp);
  const dm = fp.day.stem;
  const byPalace = new Map(facts.pillars.map((p) => [p.palace, p]));
  const row = (palace: IntlPillarRow['palace'], pillar: Pillar | null): IntlPillarRow => {
    const f = byPalace.get(palace);
    return { palace, pillar, tenGodStem: f?.sipshinStem ?? null, tenGodBranch: f?.sipshinBranch ?? null };
  };
  const elements = ELEMENTS.map((el) => ({ el, count: facts.elements[el] }));
  const max = Math.max(...elements.map((e) => e.count));
  const d = currentDaeun(facts.daeun, nowYear);
  const yearOf = (y: number) => {
    const p = seyunPillar(y);
    return { year: y, stem: p.stem, branch: p.branch, tenGod: getSipshin(dm, p.stem) };
  };
  return {
    dayMaster: dm,
    dayBranch: fp.day.branch,
    rows: [row('시', fp.hour), row('일', fp.day), row('월', fp.month), row('년', fp.year)],
    elements,
    elementTotal: facts.elementTotal,
    strongest: elements.filter((e) => e.count === max && max > 0).map((e) => e.el),
    missing: elements.filter((e) => e.count === 0).map((e) => e.el),
    strength: facts.advanced.bodyStrength,
    helpful: facts.advanced.yongSin.yongsin,
    daeunNow: d ? { startAge: d.startAge, startYear: d.startYear, stem: d.stem, branch: d.branch, tenGod: d.sipshinStem } : null,
    thisYear: yearOf(nowYear),
    nextYear: yearOf(nowYear + 1),
    timeKnown: !!fp.hour,
  };
}

/* ── 오늘의 운 ── */

const CLASH_PAIRS = new Set(['자오', '축미', '인신', '묘유', '진술', '사해']);
const HARMONY_PAIRS = new Set(['자축', '인해', '묘술', '진유', '사신', '오미']);
const pairKey = (a: Branch, b: Branch) =>
  BRANCHES.indexOf(a) <= BRANCHES.indexOf(b) ? `${a}${b}` : `${b}${a}`;

export type DayRelation = 'clash' | 'harmony' | 'same' | null;

export function branchRelation(a: Branch, b: Branch): DayRelation {
  if (a === b) return 'same';
  const k = pairKey(a, b);
  if (CLASH_PAIRS.has(k)) return 'clash';
  if (HARMONY_PAIRS.has(k)) return 'harmony';
  return null;
}

export interface IntlToday {
  date: { year: number; month: number; day: number };
  pillar: Pillar;
  tenGod: Sipshin;
  branchTenGod: Sipshin;
  relation: DayRelation;
}

/** 그날(그 사람의 달력 날짜) 일진이 내 일간·일지와 만나는 모양 */
export function intlToday(index: SeolgiIndex, dm: Stem, dayBranch: Branch, date: { year: number; month: number; day: number }): IntlToday {
  const pillar = dayPillarOn(index, date.year, date.month, date.day);
  return {
    date,
    pillar,
    tenGod: getSipshin(dm, pillar.stem),
    branchTenGod: getBranchSipshin(dm, pillar.branch),
    relation: branchRelation(dayBranch, pillar.branch),
  };
}

export const RELATION_TEXT: Record<'clash' | 'harmony' | 'same', Record<Lang, string>> = {
  clash: {
    en: "Today's animal clashes with your day animal. Plans may shift at the last minute, so leave some slack and double-check travel and messages.",
    ja: '今日の十二支はあなたの日柱の十二支と「冲（ちゅう）」の関係。予定が直前に変わりやすいので、余裕を持ち、移動や連絡は念入りに。',
  },
  harmony: {
    en: "Today's animal pairs well with your day animal. Good for meeting people, making up after an argument or signing something.",
    ja: '今日の十二支はあなたの日柱の十二支と「合（ごう）」の関係。人に会う、仲直りする、契約するのに向いた日です。',
  },
  same: {
    en: "Today shares your day animal. You feel more like yourself than usual, for better and for worse.",
    ja: '今日はあなたの日柱と同じ十二支。良くも悪くも、いつも以上に「自分らしさ」が出る日です。',
  },
};
