/**
 * 풀이 타입별 섹션 제목·부제 — 비로그인 미리보기(블러)·이력·로딩 화면이 쓴다.
 * 원본은 features/ 의 기능 스펙 하나뿐이다. 프롬프트도 같은 스펙에서 섹션을 만들므로
 * 화면 라벨과 LLM 이 돌려주는 라벨이 어긋날 수 없다.
 */
import { NATAL_FEATURES, COMPAT_FEATURE, sectionLabels, sectionSubtitles, type ReadingType } from './features';

export type SajuReadingType = ReadingType;

export const SECTION_TITLES: Record<SajuReadingType, string[]> = {
  full:   sectionLabels(NATAL_FEATURES.full.sections),
  today:  sectionLabels(NATAL_FEATURES.today.sections),
  love:   sectionLabels(NATAL_FEATURES.love.sections),
  career: sectionLabels(NATAL_FEATURES.career.sections),
};

/** 미리보기·이력에서 라벨만으로는 뭘 읽는지 모르니 한 줄 설명을 같이 둔다. */
export const SECTION_SUBTITLES: Record<SajuReadingType, string[]> = {
  full:   sectionSubtitles(NATAL_FEATURES.full.sections),
  today:  sectionSubtitles(NATAL_FEATURES.today.sections),
  love:   sectionSubtitles(NATAL_FEATURES.love.sections),
  career: sectionSubtitles(NATAL_FEATURES.career.sections),
};

export const COMPAT_SECTION_TITLES = sectionLabels(COMPAT_FEATURE.sections);

export const COMPAT_SECTION_SUBTITLES = sectionSubtitles(COMPAT_FEATURE.sections);
