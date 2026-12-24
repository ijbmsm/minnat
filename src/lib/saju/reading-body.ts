/**
 * 풀이 섹션 body → 화면용 세 덩어리 [본문, 근거, 해볼 것].
 *
 * 프롬프트(voice.ts)는 body 를 빈 줄로 나뉜 3문단으로 쓰게 한다: 본문 / 근거 / 해볼 것.
 * 화면은 본문과 해볼 것만 펼쳐 보여주고, 근거는 "왜 이렇게 봤는지" 아래 접어 둔다.
 * 예전 풀이(2.2.0 이전, 근거 문단이 용어투성이)도 같은 모양이라 그대로 접힌다.
 *
 * - 빈 줄로 나뉜 문단이 3개 이상: 첫 문단 = 본문, 마지막 = 해볼 것, 사이 = 근거
 * - 처방 한 줄(색: … · 오늘 할 것: …)이 붙은 섹션: 해볼 것은 그 한 줄이 맡으므로 첫 문단 = 본문, 나머지 = 근거
 * - 4문단 이상(2.4.0 종합 풀이: 본문 / 더 들여다보기 / 근거 / 해볼 것): 앞 두 문단을 본문으로 펼친다.
 *   처방 섹션은 4문단 + 처방 한 줄이라, 처방이 붙은 3문단 이상이면 역시 앞 두 문단이 본문.
 * - 그 밖(문단 구분이 없거나 2문단): 전부 본문으로 보여준다 (접으면 내용이 사라져 보인다)
 */
import { splitParagraphs } from '@/lib/paragraphs';
import { polishCopy } from './copy-rules';
import type { SectionShape } from './writing-standard';

/** 풀이 끝의 해볼 것 편(shape 'todos') — 줄마다 한 가지 */
export function closingTodos(body: string): string[] {
  return polishCopy(body).split(/\n+/).map(l => l.trim()).filter(Boolean);
}

export interface ReadingBodyParts {
  lead: string[];
  why: string[];
  action: string | null;
}

export function splitReadingBody(raw: string, opts: { hasRemedy?: boolean; shape?: SectionShape } = {}): ReadingBodyParts {
  // 이미 저장된 풀이도 화면에 그릴 때 고칠 수 있는 말은 고친다 — 다시 생성하지 않는다 (copy-rules.ts, 2026-12-22)
  const text = polishCopy(raw);
  const explicit = /\n\s*\n/.test(text.trim());
  const paras = splitParagraphs(text);
  // 3.0.0~ (shape 'lmr'): 결론 · 더 들여다보기 · 근거. 해볼 것은 편에 없다 — 마지막 문단을 해볼 것으로 읽으면 근거가 숙제 칸에 들어간다
  if (opts.shape === 'lmr' && explicit && paras.length >= 3) return { lead: paras.slice(0, 2), why: paras.slice(2), action: null };
  if (explicit && opts.hasRemedy && paras.length >= 3) {
    return { lead: paras.slice(0, 2), why: paras.slice(2), action: null };
  }
  if (explicit && !opts.hasRemedy && paras.length >= 4) {
    return { lead: paras.slice(0, 2), why: paras.slice(2, -1), action: paras[paras.length - 1] };
  }
  if (explicit && opts.hasRemedy && paras.length >= 2) {
    return { lead: [paras[0]], why: paras.slice(1), action: null };
  }
  if (explicit && !opts.hasRemedy && paras.length >= 3) {
    return { lead: [paras[0]], why: paras.slice(1, -1), action: paras[paras.length - 1] };
  }
  return { lead: paras, why: [], action: null };
}

/** 공유·검색용 발췌 — 근거 문단은 빼고 본문만. */
export function readingLead(text: string): string {
  return splitReadingBody(text).lead.join(' ');
}
