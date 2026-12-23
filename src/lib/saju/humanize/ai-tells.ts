/**
 * 한국어 AI 말투 검사 — im-not-ai (github.com/epoko77-ai/im-not-ai, MIT, Copyright (c) 2026 epoko77-ai) 를 옮겨 왔다.
 *
 * 2026-12-23 사용자: "im-not-ai 프로젝트에 일단 이거 적용시켜".
 * im-not-ai 통합 가이드(docs/en/integration.md)대로 나눴다:
 * - 생성 때(프롬프트)에는 "절대 규칙"만 준다. 빈도 규칙("~를 통해" 3번 이상 등)을 프롬프트에 넣으면 금지어가 돼서 글이 더 어색해진다고 그쪽이 실측했다.
 * - 끝난 글은 코드로 검사한다. 낱말 사전(lexicon.json, 197개)과 구조 규칙(S1 몇 개)을 정규식으로 본다.
 * - 검사는 고치지 않고 판정만 한다 ("Gates should judge, not repair"). 걸린 문장은 검사기(report2027-prompt.ts)가 계산값 문장으로 바꾼다.
 */
import LEXICON from './lexicon.json';

export interface AiTell {
  id: string;
  /** 사전 표제어 또는 규칙 이름 */
  what: string;
  /** strong = 문장을 빼야 하는 것 (사전 restore=true·확실히 어색 / 구조 S1), weak = 세기만 */
  level: 'strong' | 'weak';
}

interface Entry { id: string; w: string; tier: 'change' | 'conditional'; restore: boolean; re: string; ex: string | null }
const ENTRIES = (LEXICON as { entries: Entry[] }).entries.map(e => ({
  ...e, r: new RegExp(e.re, 'u'), x: e.ex ? new RegExp(e.ex, 'u') : null,
}));

/**
 * 사주 글에서 그 말 자체가 뜻인 낱말 — 사전에 걸려도 세지 않는다.
 * X-14 기둥: 사주의 네 기둥(시주·일주·월주·년주)은 학술 용어라 은유가 아니다 (im-not-ai Do-NOT: 학술 용어 제외).
 */
const DOMAIN_KEEP = new Set(['X-14']);

/** im-not-ai quick-rules 의 S1(결정적) 구조 규칙 중 짧은 운세 문장에 맞는 것만 */
const STRUCT: { id: string; what: string; re: RegExp }[] = [
  { id: 'A-8', what: '이중 피동(~되어지다·~지게 되다)', re: /되어지|되어진|되어져|지게\s?된다|지게\s?돼요/u },
  { id: 'A-3', what: '~에 있어(서)', re: /에\s?있어(?:서)?,?\s?(?:가장|중요|핵심|필요|큰)/u },
  { id: 'A-9', what: '~에 의해', re: /에\s?의해(?:서)?\s/u },
  { id: 'A-7', what: '~를 가지고 있다', re: /(?:을|를)\s?가지고\s?있/u },
  { id: 'D-2', what: '의의 과장(시사하는 바·주목할 만)', re: /시사하는\s?바|주목할\s?만/u },
  { id: 'D-6', what: '결말 공식(~할 때예요·~시점이에요)', re: /(?:할|볼|챙길|나설)\s?때(?:예요|입니다)[.!]?$|시점(?:이에요|입니다)[.!]?$/u },
  { id: 'D-8', what: '분열문(중요한 것은·핵심은)', re: /(?:중요한|필요한)\s?(?:것은|건)\s|(?:핵심|관건)은\s/u },
  { id: 'A-21', what: '단순한 X를 넘어', re: /단순한\s?\S+(?:을|를)\s?넘어/u },
  { id: 'J-3', what: '대시(—) 부가 설명', re: /[—–]/u },
  { id: 'J-1', what: '볼드(**)', re: /\*\*/u },
  // 우리 쪽 추가 (12-23 실제 생성): '알아봐 보세요' 처럼 '보다'가 겹친 권유
  { id: 'X-보다', what: '~봐 보세요 겹침', re: /봐\s?보세요/u },
];

/** 문장 하나에서 AI 말투를 찾는다 */
export function findAiTells(s: string): AiTell[] {
  const out: AiTell[] = [];
  for (const e of ENTRIES) {
    if (DOMAIN_KEEP.has(e.id)) continue;
    if (e.r.test(s) && !(e.x && e.x.test(s))) out.push({ id: e.id, what: e.w, level: e.restore ? 'strong' : 'weak' });
  }
  for (const r of STRUCT) if (r.re.test(s)) out.push({ id: r.id, what: r.what, level: 'strong' });
  return out;
}

/** 프롬프트에 넣을 "쓰지 않을 낱말" — 사전에서 확실히 어색하다고 판정된(restore=true) 표제어만 */
export function avoidWordsLine(): string {
  return ENTRIES.filter(e => e.restore && !DOMAIN_KEEP.has(e.id)).map(e => e.w).join(', ');
}
