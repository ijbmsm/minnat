/**
 * 사주 기능 레지스트리 — 기능별 "입구·출구" 정의를 한곳에 모은다.
 *
 *   입구: 요청 스키마(READING_TYPES, COMPAT_RELATIONS)
 *   엔진: engine → chart → factsheet (+ compat.compareCharts)   ← 모든 기능 공통
 *   출구: 섹션 정의 → 프롬프트(prompt.ts / compat.ts) → 파싱(sectionsText.parseSections) → 화면(sections.ts)
 *
 * 새 기능 추가 순서는 docs/saju-feature-design.md "새 풀이 추가하기" 참고.
 */
import { loveStatusKey, type LoveStatus } from './love-status';
import type { SectionSpec } from './types';
import { kstDateKey, kstYear } from '../time';
import type { NatalFeatureSpec } from './types';

export type { SectionSpec, NatalFeatureSpec, ResultTab } from './types';
export { NATAL_FEATURES, READING_TYPES, type ReadingType } from './natal';
export { COMPAT_FEATURE, COMPAT_RELATIONS, type CompatRelation, type CompatFeatureSpec } from './compat';
export * from './love-status';
export { loveFocusSignals, careerFocusSignals, HONGYEOM_MAP } from './focus';

/** 프롬프트의 "섹션 구성" 블록 — "[라벨] 지시문" 줄을 이어 붙인다. */
export function sectionsPromptBlock(sections: SectionSpec[], preamble: string[] = []): string {
  return [...preamble, ...sections.map(s => `[${s.label}] ${s.instruction}`)].join('\n');
}

export const sectionLabels = (sections: SectionSpec[]): string[] => sections.map(s => s.label);
export const sectionSubtitles = (sections: SectionSpec[]): string[] => sections.map(s => s.subtitle);

/**
 * 원국 풀이 캐시 키 = 팩트시트 키 + 범위 접미사 + 고민 해시 + 연애 상황(연애운에서 골랐을 때만).
 * 이 문자열이 saju_readings.cache_key 와 같아야 "이미 본 풀이 = 무료 재열람" 이 동작하므로
 * 형식을 바꾸면 기존 사용자의 무료 재열람이 깨진다.
 *   scope 'year' → :y{KST 연도}     scope 'day' → :{KST YYYYMMDD}
 */
export function readingCacheKey(
  factsheetKey: string,
  spec: Pick<NatalFeatureSpec, 'cache'>,
  opts: { concern?: string; loveStatus?: LoveStatus | null; now?: Date } = {},
): string {
  const scope = spec.cache.scope === 'day' ? `:${kstDateKey(opts.now)}` : `:y${kstYear(opts.now)}`;
  const concernHash = opts.concern ? `:q${Buffer.from(opts.concern).toString('base64').slice(0, 12)}` : '';
  return factsheetKey + scope + concernHash + loveStatusKey(opts.loveStatus);
}
