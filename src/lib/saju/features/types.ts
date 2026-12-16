/**
 * 사주 기능(풀이 종류) 정의 타입.
 *
 * 구조: 입구(입력 폼·요청 스키마) → 공통 엔진(engine → chart → factsheet) → 기능 스펙 → 출구(프롬프트·화면).
 * 엔진은 모든 기능이 같이 쓰고, 기능마다 다른 건 이 스펙뿐이다.
 * 새 풀이를 추가할 때는 스펙 하나를 만들어 레지스트리(index.ts)에 넣는다.
 */
import type { SajuFactSheet } from '../factsheet';

/** 풀이 한 섹션 — 화면 라벨·부제와 LLM 지시문을 한 곳에서 정의한다. */
export interface SectionSpec {
  /** 고정 라벨. LLM 이 이 라벨을 그대로 돌려주고, 화면 목차·미리보기도 이걸 쓴다. */
  label: string;
  /** 미리보기·이력에서 라벨 옆에 붙는 한 줄 설명. */
  subtitle: string;
  /** LLM 지시문 — 프롬프트에 "[라벨] 지시문" 으로 들어간다. 여러 줄 가능. */
  instruction: string;
}

/** 결과 화면 탭. 'ai' = AI 풀이, 나머지는 엔진 계산만으로 그리는 탭 (LLM 비용 0). */
export type ResultTab = 'ai' | 'flow' | 'manse' | 'ohaeng' | 'daeun' | 'olhae' | 'gunghap';

/** 한 사람의 원국을 읽는 풀이 (종합·오늘·연애·직업). */
export interface NatalFeatureSpec<T extends string = string> {
  type: T;
  /** 화면 표시용. tabs = 결과 화면에 보이는 탭과 순서 */
  ui: { title: string; sub: string; tabs: ResultTab[] };
  /** system 프롬프트 첫 줄에 붙는 페르소나 */
  persona: string;
  /** 섹션 목록보다 앞에 오는 공통 지시 (예: 오늘의 사주의 분량 규칙) */
  preamble?: string[];
  sections: SectionSpec[];
  /** 본문 문단 규칙. 없으면 voice.ts 의 NATAL_BODY_RULE (3문단). */
  bodyRule?: string;
  /** 프롬프트에 적는 분량. max_tokens 는 이 값 × 1.45 */
  tokenBudget: { free: number; paid: number };
  /** [초점 신호] — 이 렌즈에서 중요한 팩트. 기본은 팩트시트의 notableSignals. */
  focusSignals?: (fs: SajuFactSheet, sex: 'male' | 'female') => string[];
  /**
   * 캐시·저장 범위. 'year' = 세운이 바뀌는 해마다 새 풀이, 'day' = 날짜마다 새 풀이.
   * ttlSeconds 가 없으면 Redis 에 영구 보관.
   */
  cache: { scope: 'year' | 'day'; ttlSeconds?: number };
  /** 오늘 일진을 엔진에서 받아 프롬프트에 넣는지 */
  needsTodayPillar?: boolean;
}
