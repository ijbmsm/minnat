/**
 * 한국어 "AI 티" 낱말 검사 — im-not-ai(Humanize KR, MIT) 어휘 레이어를 옮겨 왔다. 순수 함수, IO 없음.
 *
 * 2026-12-23 사용자: "https://github.com/epoko77-ai/im-not-ai 프로젝트에 일단 이거 적용시켜".
 * 원본: skills/humanize-korean/references/lexicon.json 의 tier=change 항목(141개)만, 탐지 정규식과 "일반" 고치는 법만.
 * 라이선스 전문: ./data/humanize-ko-LICENSE.txt (MIT, Copyright (c) 2026 epoko77-ai).
 *
 * 쓰는 곳: 화면 고정 문구 테스트(copy-rules.test.ts), AI 풀이 검사(scripts/saju-qa.ts).
 * 화면 번들에는 넣지 않는다 (58KB). 프롬프트 쪽은 같은 원본의 quick-rules 를 줄인 HUMANIZE_PROMPT_RULES (copy-rules.ts).
 */
import LEX from './data/humanize-ko-lexicon.json';

interface Entry { id: string; word: string; re: string; not: string | null; how: string }
const ENTRIES = (LEX as { entries: Entry[] }).entries.map(e => ({
  ...e, rx: new RegExp(e.re), ex: e.not ? new RegExp(e.not) : null,
}));

export interface AiTell { id: string; word: string; hit: string; how: string }

/** 원본이 "바꾼다" 로 판정한 낱말이 걸리면 돌려준다. 제외 문맥(regex_detect_exclude)이 같은 글에 있으면 건너뛴다. */
export function findAiTells(text: string): AiTell[] {
  const out: AiTell[] = [];
  for (const e of ENTRIES) {
    const m = text.match(e.rx);
    if (!m) continue;
    if (e.ex && e.ex.test(text)) continue;
    out.push({ id: e.id, word: e.word, hit: m[0], how: e.how });
  }
  return out;
}

export const AI_TELL_COUNT = ENTRIES.length;
