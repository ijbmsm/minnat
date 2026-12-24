/**
 * 사주 글 기준 — 칸 사전 하나 (2026-12-23 사용자: "다른 서비스여도 같은 풀이를 보여준다면 기준이 같아야지", "추천대로 다 가").
 *
 * 종합·오늘·연애·직업·궁합·2027 새해 운세의 AI 지시문 세 벌(voice.ts+prompt.ts / compat.ts / report2027-prompt.ts)과
 * 고정 문구가 같은 칸을 같은 기준으로 쓰게 한다. 칸 이름·길이·말끝·점수·용어·등급 이름이 여기 한 곳에만 있다.
 * 순수 데이터 + 작은 검사 함수 (IO 없음). 문서: docs/saju-style.md §7.
 *
 * 이 파일의 문구는 세 지시문 모두에 들어간다 → 바꾸면 FACTSHEET_VERSION · COMPAT_FEATURE.promptVersion · REPORT_PROMPT_VERSION 을 같이 올린다.
 */
import type { Sipshin } from './constants';
import type { FlowTone } from './flow';

export const WRITING_STANDARD_VERSION = '1.0.0';

// ── 1. 칸 사전 ────────────────────────────────────────────────────────────────
// 풀이 크기는 셋뿐이다.
//   long  = 긴 풀이  (종합 풀이)                결론 · 더 들여다보기 · 근거 · 해볼 것
//   short = 짧은 풀이(연애·직업·궁합·2027 분야)   결론 · 근거 · 해볼 것
//   card  = 한 장 카드(오늘의 사주·2027 달·하루 한 줄)  한 줄 · (덧붙임 한 줄) · 해볼 것 — 근거 문단 없음, 용어 없음

export type SlotId = 'title' | 'lead' | 'more' | 'reason' | 'todo' | 'line';
export type ReadingSize = 'long' | 'short' | 'card';

export interface SlotRule {
  /** 화면·문서에서 부르는 이름 — 서비스마다 다르게 부르지 않는다 */
  name: string;
  sentences: [number, number];
  /** 공백 포함 글자 수 */
  chars: [number, number];
  /** 이 칸에 명리 용어를 써도 되는지 */
  terms: boolean;
}

export const SLOTS: Record<ReadingSize, Partial<Record<SlotId, SlotRule>>> = {
  long: {
    title:  { name: '제목',          sentences: [0, 0], chars: [10, 22],  terms: false },
    lead:   { name: '결론',          sentences: [3, 4], chars: [170, 260], terms: false },
    more:   { name: '더 들여다보기', sentences: [2, 3], chars: [120, 200], terms: false },
    reason: { name: '근거',          sentences: [1, 2], chars: [60, 120],  terms: true },
    todo:   { name: '해볼 것',       sentences: [1, 1], chars: [25, 60],   terms: false },
  },
  short: {
    title:  { name: '제목',    sentences: [0, 0], chars: [10, 22],  terms: false },
    lead:   { name: '결론',    sentences: [2, 3], chars: [100, 170], terms: false },
    reason: { name: '근거',    sentences: [1, 2], chars: [50, 110],  terms: true },
    todo:   { name: '해볼 것', sentences: [1, 1], chars: [25, 60],   terms: false },
  },
  card: {
    title:  { name: '제목',    sentences: [0, 0], chars: [8, 18],  terms: false },
    line:   { name: '한 줄',   sentences: [1, 2], chars: [30, 120], terms: false },
    more:   { name: '덧붙임',  sentences: [1, 1], chars: [25, 60],  terms: false },
    todo:   { name: '해볼 것', sentences: [1, 1], chars: [25, 60],  terms: false },
  },
};

/** 궁합 해볼 것은 두 사람 몫이라 문장 둘 (A 한 문장, B 한 문장) */
export const COMPAT_TODO: SlotRule = { name: '해볼 것', sentences: [2, 2], chars: [40, 110], terms: false };

/** 한 문장 길이 — 모든 칸 공통 */
export const SENTENCE_CHARS = 45;
/** 근거 칸 하나에 쓸 수 있는 용어 수 */
export const TERMS_PER_REASON = 2;

const range = (r: [number, number], unit: string) => (r[0] === r[1] ? `${r[0]}${unit}` : `${r[0]}~${r[1]}${unit}`);

/** 프롬프트용 — 크기별 칸 구성 한 덩어리 */
export function slotRulesText(size: ReadingSize, opts: { compat?: boolean } = {}): string {
  const s = SLOTS[size];
  const lines: string[] = [];
  // 긴 풀이의 편에는 해볼 것이 없다 (3.0.0) — 풀이 끝에 세 가지로 모은다
  const order: SlotId[] = size === 'card' ? ['line', 'more', 'todo'] : size === 'long' ? ['lead', 'more', 'reason'] : ['lead', 'reason', 'todo'];
  for (const id of order) {
    const r = id === 'todo' && opts.compat ? COMPAT_TODO : s[id];
    if (!r) continue;
    lines.push(`   - ${r.name}: ${range(r.sentences, '문장')}, 공백 포함 ${range(r.chars, '자')}${r.terms ? `, 용어 ${TERMS_PER_REASON}개까지` : ', 용어 없이'}`);
  }
  return lines.join('\n');
}

// ── 2. 글 전체 규칙 (세 지시문 공통) ─────────────────────────────────────────────

export const TITLE_SHAPE =
  '제목은 마침표 없이 명사로 끝나는 짧은 말이에요 ("한 만큼 돌려받는 해", "말 한마디가 커지는 달"). "~요"로 끝나는 문장이나 "돈은 좋고 말은 조심" 처럼 중간에 끊긴 말은 쓰지 않아요. 명리 용어와 기운 이름만 있는 제목도 쓰지 않아요.';

export const TODO_SHAPE =
  '해볼 것은 이유와 행동을 한 문장에 붙여요 ("말이 빨라지는 날이라 회의에서는 결론부터 한 줄로 말해 보세요" — 이 예시의 행동을 그대로 가져다 쓰지 않아요). 끝은 "~해 보세요" 나 "~하는 게 좋아요" 둘 중 하나예요. "~하세요", "~하지 마세요", "~해요"(시키는 뜻) 로 끝내지 않아요. 날짜·횟수·장소처럼 손에 잡히게 써요.';

/** 확신 정도 — 2026-12-23 "~하는 편이에요" 를 권하던 지시와 그 문장을 성격 단정으로 잡던 검사기(barnum)가 부딪혀 정리했다 */
export const CERTAINTY_RULE =
  '확신은 세 단계예요. (1) 계산으로 정해진 것(어느 해·어느 달, 비거나 넘치는 오행)은 그대로 말해요: "불 기운이 하나도 없어요". ' +
  '(2) 그래서 생기기 쉬운 일·마음은 "~기 쉬워요", "~할 때가 많아요" 로 말해요. 같은 말끝을 세 문장 연달아 쓰지 않아요. ' +
  '(3) "~하는 편이에요", "~한 사람이에요" 처럼 성격을 정리하는 문장은 공감 문장으로 쳐서 칸마다 한 번까지예요. ' +
  '미래를 잘라 말하는 낱말([과장·단정 금지] 목록)과 "무너져요" 같은 센 말은 쓰지 않고, "~일 수도 있어요" 를 겹쳐 쓰며 흐리지도 않아요.';

export const BAD_NEWS_RULE =
  '좋지 않은 얘기는 장면 하나와 그때 미루거나 줄일 것 하나를 같은 칸에 같이 써요 ("10월엔 작은 말이 크게 번지기 쉬워서, 중요한 얘기는 만나서 하는 게 좋아요"). 경고만 하고 끝내지 않고, 겁주지도 않아요. 좋은 얘기도 언제·어디서인지 조건 하나를 붙여요.';

export const SCORE_RULE =
  '점수·퍼센트·"N/100" 같은 숫자는 글에 쓰지 않아요. 점수는 화면의 표·막대·점이 보여 줘요. 글에는 그 숫자가 생활에서 뭘 뜻하는지만 써요. 연도·달·나이 같은 시기 숫자는 써요.';

export const TERM_RULE =
  `명리 용어는 근거 칸에서만, 근거가 되는 것만 ${TERMS_PER_REASON}개까지 써요. 쉬운 이름을 먼저 말하고 용어는 괄호로 한 번만: "꾸준한 수입·살림(정재)". ` +
  '쉬운 이름은 [쉬운 말] 에 적힌 그대로 써요 — 같은 용어를 다른 뜻으로 바꿔 부르지 않아요. 같은 풀이에서 다시 나오면 쉬운 이름만 써요.';

export const MARKUP_RULE =
  '볼드(**), 따옴표로 감싼 강조, 대시(—), 이모지는 글에 쓰지 않아요.';

/** 세 지시문이 그대로 붙이는 공통 블록 */
export const WRITING_STANDARD_RULES = `[글 기준 — 사주 화면 전체 공통 (writing-standard.ts)]
- ${TITLE_SHAPE}
- 한 문장은 ${SENTENCE_CHARS}자 안팎, 생각 하나.
- ${CERTAINTY_RULE}
- ${BAD_NEWS_RULE}
- ${TODO_SHAPE}
- ${SCORE_RULE}
- ${TERM_RULE}
- ${MARKUP_RULE}
- 분야 이름은 일 · 돈 · 연애 순서로, 이 말 그대로 써요 (재물·연애운·관계 같은 다른 이름 쓰지 않기). 등급은 아주 좋음 · 좋음 · 보통 · 조심 네 가지예요.`;

// ── 3. 이름 한 벌 ────────────────────────────────────────────────────────────

/** 점수 4단계 — 해·달·날·도감 공통. 궁합은 COMPAT_GRADES. */
export const GRADES = ['아주 좋음', '좋음', '보통', '조심'] as const;
export type Grade = typeof GRADES[number];
/** 계산 엔진의 네 단계 → 화면 등급 */
export const TONE_GRADE: Record<FlowTone, Grade> = { 대길: '아주 좋음', 길: '좋음', 평: '보통', 주의: '조심' };

/** 등급을 문장 끝에 붙일 때 — "조심할 달", "좋은 해" */
export const GRADE_PHRASE: Record<Grade, { year: string; month: string; day: string }> = {
  '아주 좋음': { year: '아주 좋은 해', month: '아주 좋은 달', day: '아주 좋은 날' },
  '좋음':      { year: '좋은 해',      month: '좋은 달',      day: '좋은 날' },
  '보통':      { year: '보통인 해',    month: '보통인 달',    day: '보통인 날' },
  '조심':      { year: '조심할 해',    month: '조심할 달',    day: '조심할 날' },
};

/** 궁합 5단계 — compat.ts CompatLevel 과 같다 */
export const COMPAT_GRADES = ['천생연분', '좋음', '보통', '노력 필요', '주의'] as const;

/** 분야 — 순서도 이대로 */
export const DOMAIN_NAMES = { career: '일', money: '돈', love: '연애' } as const;
export const TOTAL_NAME = '총운';

/** 이유가 하나도 없는 칸에 쓰는 한 줄 — 흐름 탭·중요한 날 같이 */
export const QUIET_LINE = '크게 흔들리는 일 없이 무난하게 지나가기 쉬워요.';

/** 칸 이름 — 화면·공유 카드가 같이 쓴다 */
export const SLOT_NAME = { todo: '해볼 것', reason: '왜 이렇게 봤는지', more: '더 들여다보기' } as const;

// ── 4. 쉬운 이름 사전 (용어 → 쉬운 이름 하나) ──────────────────────────────────────
// 글 속에서 "쉬운 이름(용어)" 로 쓸 때의 쉬운 이름. AI 의 [쉬운 말] 블록, 화면 칩, 고정 문구가 전부 이걸 쓴다.
// 화면에서 누르면 뜨는 긴 설명은 plain-terms.ts (그 설명도 이 쉬운 이름을 담고 있어야 한다 — writing-standard.test.ts).

export const SIPSHIN_GLOSS: Record<Sipshin, string> = {
  비견: '나와 닮은 사람·동료',
  겁재: '경쟁·함께 뛰는 힘',
  식신: '꾸준히 만들어 내는 재주',
  상관: '말솜씨·새로운 시도',
  편재: '크게 움직이는 돈',
  정재: '꾸준한 수입·살림',
  편관: '도전·무거운 책임',
  정관: '규칙·자리·신뢰',
  편인: '독특한 생각·직감',
  정인: '배움·도와주는 사람',
};

export const TERM_GLOSS: Record<string, string> = {
  ...SIPSHIN_GLOSS,
  비겁: '편들어 주는 동료',
  식상: '내가 내놓는 말·재주',
  재성: '돈과 내가 다루는 것',
  관성: '나를 다스리는 규칙·책임',
  인성: '나를 받쳐 주는 힘',
  일간: '타고난 바탕',
  일지: '속마음 자리',
  신강: '내 힘이 센 편',
  신약: '내 힘이 약한 편',
  공망: '비어 있는 자리',
  용신: '균형을 잡아 주는 기운',
};

/** "쉬운 이름(용어)" 꼴 */
export function glossed(term: string): string {
  const g = TERM_GLOSS[term];
  return g ? `${g}(${term})` : term;
}

// ── 5. 검사 ──────────────────────────────────────────────────────────────────

/** 문장 나누기 — 마침표·물음표·느낌표 뒤 */
export function sentencesOf(text: string): string[] {
  return text.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean);
}

const SCORE_IN_PROSE = /\d+\s*점(?![심])|\d+\s*%|\d+\s*\/\s*(?:5|10|36|100)\b|상위\s*\d+/u;
/** 글 속 점수 숫자 */
export function scoreInProse(text: string): string | null {
  const m = SCORE_IN_PROSE.exec(text);
  return m ? m[0] : null;
}

const MARKUP = /\*\*|—|[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
export function markupIn(text: string): string | null {
  const m = MARKUP.exec(text);
  return m ? m[0] : null;
}

/** 제목 모양 — 통과하면 null */
export function titleProblem(title: string): string | null {
  const t = title.trim();
  if (!t) return '빈 제목';
  if (/[.!?]$/.test(t)) return '마침표';
  if (/(요|다)$/.test(t)) return '문장으로 끝남';
  return null;
}

/** 해볼 것 말끝 — 통과하면 null */
export function todoProblem(todo: string): string | null {
  const end = todo.trim().replace(/[.!?…]+$/, '');
  if (/(보세요|좋아요)$/.test(end)) return null;
  if (/(하세요|마세요)$/.test(end)) return '시키는 말';
  return '말끝';
}

// ── 6. 칸 단위로 고치기 (원국 풀이·궁합) ──────────────────────────────────────────
// 2027 새해 운세는 report2027-prompt.ts 가 문장마다 고치고 기본 문장으로 채운다. 원국·궁합도 같은 원칙으로:
// 칸 하나가 이상하다고 풀이 전체를 버리지 않는다. 고칠 수 있는 건 고치고, 기준을 어긴 문장만 빼고, 빈 칸은 기본 문장으로 채운다.

/**
 * shape — 본문 문단을 어떻게 읽는지 (reading-body.ts). 없으면 예전 모양(마지막 문단이 해볼 것)이다.
 *   'lmr'   결론 · 더 들여다보기 · 근거 (해볼 것 없음)
 *   'todos' 풀이 끝의 해볼 것 편 — 줄마다 한 가지
 */
export type SectionShape = 'lmr' | 'todos';
export interface FitSection { label?: string; title: string; body: string; shape?: SectionShape }

/** 풀이 끝에 붙는 해볼 것 편 — 연애운·직업운·궁합. 종합은 처방 편이 그 자리다 */
export const CLOSING_LABEL = '해볼 것';
export const CLOSING_COUNT = 3;
/** 오늘의 사주 세 편 — 한 장 카드 크기라 문단 구조가 없다 */
const CARD_LABELS = new Set(['에너지', '집중', '주의']);
export interface FitNote { label: string; what: string }

/** 섹션 라벨별 기본 해볼 것 — AI 가 해볼 것을 빼먹거나 기준을 어겨 지웠을 때만 쓴다 */
export const FALLBACK_TODO: Record<string, string> = {
  총평: '이번 주에 내 강점이 드러난 장면 하나를 적어 두면, 다음 결정 때 기준이 돼서 좋아요.',
  기질: '이번 주 대화 하나를 골라 내 첫 반응을 적어 두면, 반복되는 모습이 보여서 좋아요.',
  오행: '넘치는 쪽 일은 하루 한 번 줄여 보고, 비어 있는 쪽 일은 하루 한 번 해 보세요.',
  강점: '이번 주에 잘한 일 하나를 짧게 기록해 두면, 다음에 나를 소개할 때 쓰기 좋아요.',
  약점: '자주 걸리는 상황이 오면 바로 답하기보다 10분 두고 답해 보세요.',
  관계: '이번 주에 고마웠던 사람 한 명에게 짧게 연락해 보세요.',
  '일과 돈': '이번 달 지출 중 줄일 수 있는 것 하나만 골라 두면, 다음 달이 가벼워져서 좋아요.',
  올해: '남은 몇 주 동안 미뤄 둔 일 하나를 끝내 두면, 내년 시작이 가벼워져서 좋아요.',
  내년: '내년 1월 첫 주에 올해 할 일 세 가지를 적어 두면, 흐름을 놓치지 않아서 좋아요.',
  '한 해': '그해 첫 달에 꼭 끝낼 일 하나를 정해 두면, 흐름이 바뀌어도 중심이 남아서 좋아요.',
  '인생 흐름': '지금 10년에 꼭 해 두고 싶은 일 하나를 적어 두면, 큰 결정 때 기준이 돼서 좋아요.',
  민낯: '다음 연락이 오면 바로 답하기 전에 내 마음을 한 줄로 적어 보세요.',
  인연: '이번 달엔 평소 안 가던 모임 한 곳에 한 번 나가 보세요.',
  타이밍: '좋은 시기로 적힌 해를 달력에 적어 두면, 큰 결정을 그쪽으로 모을 수 있어서 좋아요.',
  '피할 유형': '끌리는 사람이 생기면 일주일 두고 그 사람의 말과 행동을 견줘 보세요.',
  무기: '이번 달 안에 내 장점이 드러나는 자리 하나를 먼저 잡아 보세요.',
  직업: '관심 가는 일 하나를 골라 그 일을 하는 사람 글을 이번 주에 세 편 읽어 보세요.',
  '직장 vs 사업': '움직이기 전에 석 달 생활비부터 따로 떼어 두는 게 좋아요.',
  재물: '이번 달 들어온 돈과 나간 돈을 한 번만 적어 보면, 새는 곳이 보여서 좋아요.',
  환경: '이번 달 안에 가장 지치는 일 하나를 적고, 줄일 방법을 하나만 정해 보세요.',
  케미: 'A는 처음 만난 날 좋았던 점 하나를 말해 보세요. B는 그 말에 한 가지 덧붙여 보세요.',
  속도: 'A는 결정 전에 하루 시간을 달라고 말해 보세요. B는 그 하루를 기다려 보세요.',
  갈등: 'A는 서운할 때 그날 말해 보세요. B는 바로 답하기보다 먼저 들어 보세요.',
  영향: 'A는 B 덕분에 달라진 점 하나를 말해 보세요. B도 하나를 말해 보세요.',
  시너지: 'A는 같이 해 볼 작은 일 하나를 골라 보세요. B는 날짜를 정해 보세요.',
  오래가려면: 'A는 둘만의 약속 하나를 제안해 보세요. B는 지킬 수 있는 크기로 줄여 보세요.',
};

const TODO_LINE_RE = /(보세요|좋아요)\s*[.!]?$/;
/** 시키는 말끝 — "해 보세요" 는 권하는 말이라 걸리지 않는다 */
const TODO_COMMAND_RE = /(?<!보)(세요|십시오)\s*[.!]?$|마세요\s*[.!]?$/;

/**
 * 섹션 하나를 칸 기준에 맞춘다 — 점수 숫자·꾸밈은 지우고, 해볼 것이 빠졌거나 시키는 말이면 기본 문장으로.
 * remedy(처방 한 줄이 붙은 섹션)는 해볼 것 대신 처방 줄이 있으므로 건드리지 않는다.
 */
export function fitSection(sec: FitSection, notes: FitNote[], opts: { remedy?: boolean } = {}): FitSection {
  const label = sec.label ?? sec.title;
  const remedy = opts.remedy || /색\s*:[^\n]*·/.test(sec.body);
  let title = sec.title.replace(/\*\*/g, '').trim();
  if (/[.]$/.test(title)) { title = title.replace(/[.]+$/, ''); notes.push({ label, what: '제목 마침표' }); }

  const paras = sec.body.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean).map(p => {
    let q = p.replace(/\*\*/g, '');
    const kept = sentencesOf(q).filter(s => {
      const sc = scoreInProse(s);
      if (sc && !/^에너지\s*[1-5]\s*\/\s*5/.test(s)) { notes.push({ label, what: `점수 숫자 "${sc}"` }); return false; }
      return true;
    });
    q = kept.join(' ');
    return q;
  }).filter(Boolean);

  // 3.0.0 (2026-12-25, 플랜 P2): 편은 결론 · 더 들여다보기 · 근거 세 칸이고 해볼 것은 편에 없다 — 풀이 끝 "해볼 것" 편이 세 가지를 한 번에 낸다.
  // 예전엔 여기서 편마다 해볼 것을 검사하고 빠지면 기본 문장을 채웠다 (스물일곱 개의 숙제, 그중 몇은 판박이).
  if (label === CLOSING_LABEL) {
    const lines = sec.body.split(/\n+/).map(l => l.replace(/\*\*/g, '').replace(/^\s*(?:[-·•]|\d+[.)])\s*/, '').trim()).filter(Boolean)
      .filter(l => { if (scoreInProse(l)) { notes.push({ label, what: '점수 숫자' }); return false; } return true; })
      .slice(0, CLOSING_COUNT);
    // 맛보기 단계에서는 본문이 비어 온다 — 그건 어긋난 게 아니다
    if (lines.length > 0 && lines.length < CLOSING_COUNT) notes.push({ label, what: `해볼 것 ${lines.length}개` });
    return { label: CLOSING_LABEL, title, body: lines.join('\n'), shape: 'todos' };
  }
  if (CARD_LABELS.has(label)) return { ...(sec.label ? { label: sec.label } : {}), title, body: paras.join('\n\n') };
  // 버릇대로 넷째 문단에 해볼 것을 붙여 오면 뗀다 (근거 뒤에 오는 "~해 보세요" 한 문장)
  if (!remedy && paras.length >= 4 && sentencesOf(paras[paras.length - 1]).every(x => TODO_LINE_RE.test(x) || TODO_COMMAND_RE.test(x))) {
    notes.push({ label, what: '편에 붙은 해볼 것 뗌' });
    paras.pop();
  }
  if (paras.length > 0 && paras.length < 3) notes.push({ label, what: `문단 ${paras.length}개` });
  return { ...(sec.label ? { label: sec.label } : {}), title, body: paras.join('\n\n'), ...(paras.length >= 3 ? { shape: 'lmr' as const } : {}) };

}

/**
 * 섹션 목록을 라벨 순서에 맞춘다. 순서가 바뀐 건 바로잡고, 빠진 칸은 남긴 채 notes 에 적는다
 * (빈 칸을 지어낸 글로 채우지 않는다 — 화면은 있는 칸만 그린다).
 */
export function fitSections(sections: FitSection[], labels: string[]): { sections: FitSection[]; notes: FitNote[] } {
  const notes: FitNote[] = [];
  const byLabel = new Map<string, FitSection>();
  const extra: FitSection[] = [];
  for (const s of sections) {
    if (s.label && labels.includes(s.label) && !byLabel.has(s.label)) byLabel.set(s.label, s);
    else if (!s.label) extra.push(s);           // 라벨 없이 온 칸만 빈 자리에 순서대로 넣는다
    else notes.push({ label: s.label, what: '모르는 라벨·중복이라 뺌' });
  }
  const out: FitSection[] = [];
  for (const l of labels) {
    const s = byLabel.get(l) ?? extra.shift();
    if (!s) { notes.push({ label: l, what: '칸 빠짐' }); continue; }
    const withLabel = { ...s, label: s.label && labels.includes(s.label) ? s.label : l };
    out.push(fitSection(withLabel, notes));
  }
  return { sections: out, notes };
}
