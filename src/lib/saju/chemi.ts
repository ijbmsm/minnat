/**
 * 케미 — 궁합 엔진 점수를 "너와 나" 판정 한 줄로. 규칙만 쓴다 (LLM 없음).
 *
 * 링크를 받은 사람이 처음 보는 화면은 전부 여기서 그린다. 입소문이 나도 API 를 한 번도 부르지 않게.
 * 점수는 compareCharts 의 종합 점수(0~100)를 그대로 % 로 보여 준다. 재미로 보는 숫자다.
 */
import type { CompatAnalysis, CompatLevel, CompatRelation } from './compat';

/** 관계 × 단계 → 판정 한 줄. 홍보 말투 금지, 술자리에서 읽어 줄 만한 길이로. */
const VERDICT: Record<CompatRelation, Record<CompatLevel, string>> = {
  friend: {
    '천생연분': '둘이 만나면 2차는 기본이에요.',
    '좋음':     '연락 안 해도 오래 가는 사이예요.',
    '보통':     '잘 맞는 데 반, 안 맞는 데 반이에요.',
    '노력 필요': '가끔 부딪혀도 한잔이면 풀려요.',
    '주의':     '단둘이 술은 조심하는 게 좋아요.',
  },
  lover: {
    '천생연분': '서로 놓치면 손해인 조합이에요.',
    '좋음':     '같이 있으면 편해서 오래 가요.',
    '보통':     '맞춰 가는 재미가 있는 사이예요.',
    '노력 필요': '싸우고 화해하면서 가까워지는 쪽이에요.',
    '주의':     '끌리는 만큼 부딪히기 쉬워서, 다툰 날은 하루 쉬고 얘기하는 게 좋아요.',
  },
  spouse: {
    '천생연분': '같이 살수록 닮아 가는 부부예요.',
    '좋음':     '집에 같이 있을 때 편한 부부예요.',
    '보통':     '맞는 데 반, 맞춰 가는 데 반인 부부예요.',
    '노력 필요': '다투고 풀면서 서로를 알아 가는 부부예요.',
    '주의':     '생활 리듬이 달라서, 다툰 날은 하루 쉬고 얘기하는 게 좋아요.',
  },
  coworker: {
    '천생연분': '같이 일하면 일이 빨리 끝나요.',
    '좋음':     '역할만 나누면 손발이 잘 맞아요.',
    '보통':     '일은 되는데 회식은 따로 가도 돼요.',
    '노력 필요': '결정할 땐 한 명이 정리하는 게 나아요.',
    '주의':     '같은 프로젝트면 중간에 한 번 맞춰 보는 게 좋아요.',
  },
  family: {
    '천생연분': '말 안 해도 아는 사이예요.',
    '좋음':     '티격태격해도 결국 서로 편이에요.',
    '보통':     '가까운데 가끔 서운한 사이예요.',
    '노력 필요': '거리를 조금 두면 더 잘 지내요.',
    '주의':     '같이 살면 각자 방이 필요해요.',
  },
};

export interface Chemi {
  /** 0~100 */
  pct: number;
  level: CompatLevel;
  line: string;
}

export function chemiOf(analysis: Pick<CompatAnalysis, 'score' | 'level'>, relation: CompatRelation = 'friend'): Chemi {
  const pct = Math.max(0, Math.min(100, Math.round(analysis.score)));
  return { pct, level: analysis.level, line: VERDICT[relation][analysis.level] };
}

/** 카톡·링크 미리보기 제목 — 결론(%)은 가린다. 받은 사람이 눌러야 보인다. */
export function chemiTeaserTitle(name: string | null | undefined): string {
  const n = cleanName(name);
  return n ? `${n}님이랑 너, 케미 ██%` : '나랑 너, 케미 ██%';
}

/** 미리보기·카드에 찍을 이름. 10자로 자르고 꺾쇠·줄바꿈은 뺀다 */
export function cleanName(name: string | null | undefined): string {
  return (name ?? '').replace(/[<>\n\r\t]/g, '').trim().slice(0, 10);
}

/** "너와 나" 미리보기 이미지 주소 (1200×630). 디자인이 바뀌면 v 를 올려 카톡 캐시를 끊는다 */
export function chemiOgPath(stem: string, branch: string, name?: string | null): string {
  const n = cleanName(name);
  return `/api/saju/og?${new URLSearchParams({ variant: 'vs', stem, branch, ...(n ? { name: n } : {}), v: '2' }).toString()}`;
}
