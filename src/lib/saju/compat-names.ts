/**
 * 궁합 풀이 글의 'A'·'B' 를 화면에서 이름으로 바꾼다 (2026-12-24).
 *
 * AI 글은 일부러 A·B 로 쓴다 — 같은 두 사람의 풀이를 여러 사람이 같이 쓰고(캐시), 이름은 AI 에 넘기지 않는다.
 * 대신 화면이 이름을 안다. 받침에 맞춰 조사까지 고친다 ("A는" → "하늘은", "B가" → "바다가").
 * 글 속 A 가 누구인지는 정해져 있다: 두 원국을 글자 순으로 늘어놓았을 때 앞사람 (compat-server.computeCompat 의 textA).
 */

const hasBatchim = (w: string): boolean => {
  const c = w.charCodeAt(w.length - 1);
  return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0;
};
const endsWithRieul = (w: string): boolean => {
  const c = w.charCodeAt(w.length - 1);
  return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 === 8;
};

/** 이름 뒤에 올 조사를 받침에 맞춘다 */
function josaFor(name: string, josa: string): string {
  const b = hasBatchim(name);
  switch (josa) {
    case '은': case '는': return b ? '은' : '는';
    case '이': case '가': return b ? '이' : '가';
    case '을': case '를': return b ? '을' : '를';
    case '과': case '와': return b ? '과' : '와';
    case '로': case '으로': return b && !endsWithRieul(name) ? '으로' : '로';
    case '랑': case '이랑': return b ? '이랑' : '랑';
    default: return josa;
  }
}

function withJosa(name: string, josa: string | undefined): string {
  if (!josa) return name;
  // "나" 는 주격에서 모양이 바뀐다
  if (name === '나' && (josa === '이' || josa === '가')) return '내가';
  return name + josaFor(name, josa);
}

const AB_RE = /(?<![A-Za-z0-9])([AB])(?![A-Za-z0-9])(으로|이랑|은|는|이|가|을|를|과|와|로|랑)?/g;

/** 글 속 A·B 를 이름으로. nameOfA·nameOfB 는 글의 A·B 에 해당하는 사람의 화면 이름 */
export function nameCompatText(text: string, nameOfA: string, nameOfB: string): string {
  if (!text) return text;
  return text.replace(AB_RE, (_m, who: string, josa: string | undefined) => withJosa(who === 'A' ? nameOfA : nameOfB, josa));
}

/**
 * 섹션 목록의 제목·본문에 이름을 넣는다.
 * textA: 글의 A 가 '나'(self)인지 '상대'(partner)인지. 모르면(예전 저장분) 글을 그대로 둔다 — 틀린 이름을 넣느니 A·B 가 낫다.
 */
export function nameCompatSections<S extends { title: string; body: string }>(
  sections: S[], textA: 'self' | 'partner' | undefined, selfName: string, partnerName: string,
): S[] {
  if (!textA) return sections;
  const a = textA === 'self' ? selfName : partnerName;
  const b = textA === 'self' ? partnerName : selfName;
  // 이름을 안 넣은 사람은 화면에서도 'A'·'B' 로 불린다 — 그대로 두면 글의 A·B 와 뒤바뀔 수 있어 말로 바꾼다
  const safe = (n: string, fallback: string) => (n === 'A' || n === 'B' || !n.trim() ? fallback : n);
  const an = safe(a, textA === 'self' ? '나' : '상대');
  const bn = safe(b, textA === 'self' ? '상대' : '나');
  return sections.map(s => ({ ...s, title: nameCompatText(s.title, an, bn), body: nameCompatText(s.body, an, bn) }));
}
