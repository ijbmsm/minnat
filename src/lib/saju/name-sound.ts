/**
 * 이름의 소리 오행 (발음오행). 사주 계산에는 이름이 쓰이지 않는다 — 이름은 선택 입력이고, 한글 이름을 넣은 사람에게만 덤으로 보여 준다 (2026-12-23).
 *
 * 글자마다 첫소리(초성)가 어느 기운인지 본다. 기준은 작명에서 가장 널리 쓰는 쪽(운해본):
 *   ㄱㅋ 나무 · ㄴㄷㄹㅌ 불 · ㅇㅎ 흙 · ㅅㅈㅊ 쇠 · ㅁㅂㅍ 물
 * (훈민정음 해례본은 ㅇㅎ 을 물, ㅁㅂㅍ 을 흙으로 본다 — 화면에 기준을 밝힌다.)
 *
 * 계산만 한다. AI 글이 아니라 같은 이름이면 늘 같은 결과가 나온다.
 * 획수 풀이(수리)·글자 뜻 오행(자원오행)은 한자 이름이 있어야 하고 사주와의 연결이 약해 만들지 않기로 했다 (2026-12-23).
 */
import { GENERATES, CONTROLS, type Element } from './constants';

const CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'] as const;

const CHO_ELEMENT: Record<string, Element> = {
  ㄱ: '목', ㄲ: '목', ㅋ: '목',
  ㄴ: '화', ㄷ: '화', ㄸ: '화', ㄹ: '화', ㅌ: '화',
  ㅇ: '토', ㅎ: '토',
  ㅅ: '금', ㅆ: '금', ㅈ: '금', ㅉ: '금', ㅊ: '금',
  ㅁ: '수', ㅂ: '수', ㅃ: '수', ㅍ: '수',
};

export const SOUND_RULE_LINE = '글자의 첫소리로 봤어요. ㄱㅋ은 나무, ㄴㄷㄹㅌ은 불, ㅇㅎ은 흙, ㅅㅈㅊ은 쇠, ㅁㅂㅍ은 물이에요.';

export interface NameSyllable { char: string; cho: string; element: Element }
export type NameLink = '살림' | '누름' | '같음' | '무난';

export interface NameSound {
  syllables: NameSyllable[];
  counts: Record<Element, number>;
  /** 가장 많이 나오는 소리. 같으면 앞 글자 쪽 */
  top: Element;
  /** 이웃한 글자끼리의 사이 (앞 → 뒤) */
  links: { from: NameSyllable; to: NameSyllable; kind: NameLink }[];
}

/** 한글 음절만 뽑는다 (빈칸·영문·숫자는 버린다) */
export function hangulSyllables(name: string): string[] {
  return [...name].filter(c => c >= '가' && c <= '힣');
}

export function linkOf(a: Element, b: Element): NameLink {
  if (a === b) return '같음';
  if (GENERATES[a] === b || GENERATES[b] === a) return '살림';
  if (CONTROLS[a] === b || CONTROLS[b] === a) return '누름';
  return '무난';
}

export function nameSound(name: string): NameSound | null {
  const syllables: NameSyllable[] = hangulSyllables(name).map(char => {
    const cho = CHO[Math.floor((char.charCodeAt(0) - 0xac00) / 588)];
    return { char, cho, element: CHO_ELEMENT[cho] };
  });
  if (syllables.length === 0) return null;
  const counts: Record<Element, number> = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 };
  for (const s of syllables) counts[s.element] += 1;
  let top = syllables[0].element;
  for (const s of syllables) if (counts[s.element] > counts[top]) top = s.element;
  const links = syllables.slice(1).map((to, i) => ({ from: syllables[i], to, kind: linkOf(syllables[i].element, to.element) }));
  return { syllables, counts, top, links };
}

const PLAIN: Record<Element, string> = { 목: '나무', 화: '불', 토: '흙', 금: '쇠', 수: '물' };

export interface NameReading {
  /** 한 줄 결론 — 제목 모양(명사로 끝남) */
  title: string;
  /** 사주와 이름 사이 */
  body: string;
  /** 글자 소리가 이어지는 모양 */
  flow: string;
  /** 해볼 것 — 이유 + 행동 한 문장 */
  todo: string;
  fit: 'helps' | 'heavy' | 'apart' | 'open';
}

/**
 * 소리 오행을 사주와 맞대어 읽는다.
 * yongsin = 균형을 잡아 주는 기운, gisin = 흔드는 기운. 둘 다 없으면(중화·종격) 소리 흐름만 본다.
 */
export function readName(sound: NameSound, yongsin: Element | null, gisin: Element | null): NameReading {
  const top = PLAIN[sound.top];
  const need = yongsin ? PLAIN[yongsin] : null;
  const hasNeed = !!yongsin && sound.counts[yongsin] > 0;
  const heavy = !!gisin && sound.counts[gisin] > 0 && !hasNeed;

  const clash = sound.links.find(l => l.kind === '누름');
  const allFeed = sound.links.length > 0 && sound.links.every(l => l.kind === '살림');
  const flow = clash
    ? `'${clash.from.char}'${(clash.from.char.charCodeAt(0) - 0xac00) % 28 ? '과' : '와'} '${clash.to.char}' 소리는 서로 누르는 사이예요. 또박또박 끊어 부르면 조금 세게 들릴 때가 많아요.`
    : allFeed
      ? '글자 소리가 앞에서 뒤로 서로 살려 주며 이어져요. 부르기 편하고 귀에 부드럽게 남는 이름이에요.'
      : '글자 소리가 부딪히지 않고 무난하게 이어져요.';

  if (!yongsin || !need) {
    return {
      fit: 'open', flow,
      title: `${top} 소리가 중심인 이름`,
      body: '이 사주는 균형을 잡아 줄 쪽을 하나로 고르기 어려워요. 그래서 이름은 사주와 맞대지 않고 소리의 흐름만 봤어요.',
      todo: '소리가 고르게 들리는 이름이라 처음 만나는 자리에서는 성까지 붙여 또렷하게 말해 보세요.',
    };
  }
  if (hasNeed) {
    return {
      fit: 'helps', flow,
      title: `필요한 ${need} 소리를 불러 주는 이름`,
      body: `이름을 부를 때마다 ${need} 소리가 나요. 사주에서 균형을 잡아 주는 쪽(용신)과 같아서 이름이 자주 불리는 자리에서 힘을 받기 쉬워요.`,
      todo: '이름이 사주를 돕는 쪽이라 별명보다 본이름으로 불러 달라고 말해 보세요.',
    };
  }
  if (heavy) {
    return {
      fit: 'heavy', flow,
      title: `${PLAIN[gisin!]} 소리가 센 이름`,
      body: `이름에 ${PLAIN[gisin!]} 소리가 들어 있어요. 사주에서 이미 넘치는 쪽이라 이름만으로는 필요한 ${need} 쪽이 채워지지 않아요.`,
      todo: `이름에 ${need} 소리가 없어서 닉네임이나 아이디를 지을 때 ${need} 소리 글자를 하나 넣어 보세요.`,
    };
  }
  return {
    fit: 'apart', flow,
    title: `${top} 소리가 중심인 이름`,
    body: `사주에 필요한 ${need} 쪽과는 겹치지 않는 소리예요. 이름이 사주를 돕지도 흔들지도 않아요.`,
    todo: `이름에 ${need} 소리가 없어서 닉네임이나 아이디를 지을 때 ${need} 소리 글자를 하나 넣어 보세요.`,
  };
}

/** 그 기운 소리가 나는 첫소리 — "물 소리 글자"가 뭔지 보여 줄 때 */
export function choOf(el: Element): string[] {
  return ['ㄱ', 'ㅋ', 'ㄴ', 'ㄷ', 'ㄹ', 'ㅌ', 'ㅇ', 'ㅎ', 'ㅅ', 'ㅈ', 'ㅊ', 'ㅁ', 'ㅂ', 'ㅍ'].filter(c => CHO_ELEMENT[c] === el);
}
