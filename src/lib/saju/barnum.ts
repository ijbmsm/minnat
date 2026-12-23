/**
 * "누구에게나 맞는 문장" 검사 — 사주 풀이 QA 용. 순수 함수, IO 없음.
 *
 * 2026-12-16 사용자 친구 피드백: "읽다가 나 그런 사람이지 했는데, 근데 당연한 말이 너무 많다".
 * 공감 문장(바넘 문장)은 섹션당 한두 개면 "내 얘기네" 가 되지만, 그 이상이면 아무 생일에나 맞는 글이 된다.
 * voice.ts 의 [공감은 조금, 나머지는 이 차트만의 얘기] 규칙을 글자로 검사한다.
 *
 * 한 문장이 "보편 문장" 인 조건: 단골 공감 표현이거나, "~있지?/~잖아" 로 끝나는 공감형이거나,
 * "~하는 편이야 / ~하는 사람이야" 처럼 성격을 평서문으로 단정하는데,
 * 이 차트에 묶는 근거(연도·달·나이, 기운 과부족, 호출자가 넘긴 차트 고유어)가 문장 안에 하나도 없을 때.
 *
 * 2026-12-16 2차: 공감형 말끝만 보면 "마지막까지 남아 일을 끝내는 사람이 너야" 같은 평서문 일반론이 빠졌다.
 * 그래서 성격 단정 말끝을 넣고, 풀이 전체 평균 한도를 1 → 0.5 로 내렸다.
 */

/** 아무 생일에나 맞는 단골 공감 표현 — voice.ts 의 금지 목록과 같은 뜻으로 맞춘다. */
export const STOCK_LINES: Array<{ re: RegExp; label: string }> = [
  { re: /곱씹/, label: '곱씹는다' },
  { re: /거절(을|하는 걸|하기가)?\s*(잘\s*)?못/, label: '거절을 못 한다' },
  { re: /혼자\s*(만의\s*)?(있는|쉬는|보내는)\s*시간/, label: '혼자 있는 시간' },
  { re: /겉으?론[^.?!]{0,30}속으?론/, label: '겉으론 ~ 속으론' },
  { re: /괜찮은\s*척/, label: '괜찮은 척' },
  { re: /티를?\s*(못|안)\s*내/, label: '티를 못 낸다' },
  { re: /타이밍을\s*놓/, label: '타이밍을 놓친다' },
  { re: /쌓아\s*두다|쌓아두다|쌓아\s*뒀다가/, label: '쌓아 두다 터진다' },
  { re: /책임감에\s*눌/, label: '책임감에 눌린다' },
  { re: /생각이\s*(너무\s*)?많/, label: '생각이 많다' },
  { re: /정이\s*(뚝\s*)?떨어/, label: '정이 떨어진다' },
  { re: /입을\s*닫/, label: '입을 닫는다' },
  { re: /사람\s*많은\s*자리/, label: '사람 많은 자리' },
  { re: /마음\s*(한\s*)?(켠|구석)/, label: '마음 한구석' },
  { re: /남들\s*(눈|시선)을?\s*(신경|의식)/, label: '남의 시선' },
  { re: /손해\s*(볼|보는)\s*(때|날|일)/, label: '손해 보는 날' },
];

/** "~할 때가 있지?", "~잖아" 처럼 동의를 구하는 말끝 — 근거 없이 쓰면 공감형 보편 문장이다. */
const AGREE_TAG = /(있지|않아|그렇지|편이지|많지|하지)(요)?\s*\?\s*$|(있죠|많죠|그렇죠|하죠|편이죠|않나요)\s*\?\s*$|잖아(요)?\s*[.!?]?\s*$/;

/**
 * 성격을 평서문으로 단정하는 말끝 — "~하는 편이야", "~하는 쪽이야", "~하는 사람이 너야", "~스타일이야".
 * 근거 없이 쓰면 공감형과 똑같이 아무 생일에나 맞는다. ("~편은 아니야" 같은 부정형은 뺀다)
 */
const TRAIT_TAG = /(편|쪽|스타일|타입|사람)(이)?(야|이야|이지|이에요|예요)\s*[.!]?\s*$|사람이\s*너야\s*[.!]?\s*$/;

/**
 * 이 차트에 묶는 근거.
 *   ① 연도·달·나이 숫자 ② 쉬운 말 오행 + 기운 / 기운의 과부족 ③ 호출자가 넘긴 차트 고유어(바탕 이미지 단어 등)
 */
const ANCHOR_PATTERNS: RegExp[] = [
  /20\d\d\s*년|\d{1,2}\s*월|\d{2}\s*대|\d{1,2}\s*~\s*\d{1,2}\s*세|\d{1,2}\s*세/,
  /(?<![가-힣])(불|물|나무|쇠|흙|금|수|목|화|토)\s*(의\s*)?기운/,
  /기운(이|은|도)?\s*(하나도|아예|전혀)?\s*(없|비어|넘치|많|모자라|부족|셋|넷|겹|꽉)/,
  // "불이 없어서", "물이 넘쳐서" — 기운이란 말 없이 과부족만 말해도 이 차트 얘기다
  /(?<![가-힣])(불|물|나무|쇠|흙|땅)(이|은|도|가)\s*(하나도|아예|전혀|너무)?\s*(없|비어|넘치|넘쳐|모자라|부족)/,
  // "불처럼 달아오르는 쪽은 아예 없어", "땅처럼 묵직한 쪽이 넘쳐" — 같은 절 안의 과부족
  /(?<![가-힣])(불|물|나무|쇠|흙|땅)처럼[^.?!,]{0,20}(없|넘치|넘쳐|많|모자라|부족|비어)/,
];

const CARRY_OVER = /^(그래서|그러니|그러다 보니|그 때문에|그래서인지)/;
const SUGGESTION = /(봐|봐요|보세요|게 좋아요)\s*[.!]?\s*$/;

export function splitSentences(text: string): string[] {
  return text
    .split(/\n+/)
    .flatMap(line => line.split(/(?<=[.!?])\s+/))
    .map(s => s.trim())
    .filter(s => s.length >= 6);
}

export function isAnchored(sentence: string, extraAnchors: readonly string[] = []): boolean {
  if (ANCHOR_PATTERNS.some(re => re.test(sentence))) return true;
  return extraAnchors.some(w => w.length >= 2 && sentence.includes(w));
}

export interface UniversalLine {
  sentence: string;
  /** 걸린 단골 표현 이름, 또는 '공감형 말끝' */
  why: string;
}

/** 이 차트에 묶이지 않은 보편 문장들. */
export function findUniversalLines(text: string, extraAnchors: readonly string[] = []): UniversalLine[] {
  const out: UniversalLine[] = [];
  let prevAnchored = false;
  for (const s of splitSentences(text)) {
    // "그래서 ~" 는 바로 앞 문장의 근거를 이어받는다 ("불 기운이 비어 있어. 그래서 시동이 늦잖아.")
    const anchored: boolean = isAnchored(s, extraAnchors) || (prevAnchored && CARRY_OVER.test(s));
    prevAnchored = anchored;
    if (anchored) continue;
    // "해볼 것" 행동 제안은 묘사가 아니다
    if (SUGGESTION.test(s)) continue;
    const stock = STOCK_LINES.find(p => p.re.test(s));
    if (stock) { out.push({ sentence: s, why: stock.label }); continue; }
    if (AGREE_TAG.test(s)) { out.push({ sentence: s, why: '공감형 말끝' }); continue; }
    if (TRAIT_TAG.test(s)) out.push({ sentence: s, why: '성격 단정' });
  }
  return out;
}

/** 섹션당 허용하는 공감 문장 수 — voice.ts 의 "섹션당 한두 개". */
export const UNIVERSAL_PER_SECTION = 2;

export interface SectionVerdict {
  label: string;
  universal: UniversalLine[];
  /** 차트에 묶인 문장이 하나라도 있는지 */
  anchored: boolean;
  /** 허용 개수를 넘었는지 */
  over: boolean;
}

/** 섹션별 판정 — QA 스크립트와 테스트가 같이 쓴다. */
export function judgeSections(
  sections: ReadonlyArray<{ label?: string; title: string; body: string }>,
  extraAnchors: readonly string[] = [],
): SectionVerdict[] {
  return sections.map(s => {
    const universal = findUniversalLines(s.body, extraAnchors);
    const anchored = splitSentences(s.body).some(x => isAnchored(x, extraAnchors));
    return { label: s.label ?? s.title, universal, anchored, over: universal.length > UNIVERSAL_PER_SECTION };
  });
}

/** 풀이 전체 평균 한도 — 섹션마다 한두 개씩 꽉 채우면 글 전체가 다시 "당연한 말" 이 된다. */
export const UNIVERSAL_AVG_LIMIT = 0.5;

/** 풀이 한 편 판정 — 섹션당 평균 보편 문장 수. */
export function judgeReading(
  sections: ReadonlyArray<{ label?: string; title: string; body: string }>,
  extraAnchors: readonly string[] = [],
): { sections: SectionVerdict[]; total: number; average: number; over: boolean } {
  const verdicts = judgeSections(sections, extraAnchors);
  const total = verdicts.reduce((n, v) => n + v.universal.length, 0);
  const average = verdicts.length ? total / verdicts.length : 0;
  return { sections: verdicts, total, average, over: average > UNIVERSAL_AVG_LIMIT };
}

/**
 * 본문에 새어 나온 명리 용어 — voice.ts 의 JARGON_LIST 와 같은 뜻. 본문·근거·해볼 것 어디에도 쓰면 안 된다.
 * 오탐을 줄이려고 두 글자 일반어와 겹치는 것(합·충·형·파·식신 같은 단독 한 글자)은 빼고, 사주 밖에서 거의 안 쓰는 말만 잡는다.
 */
const JARGON_RE = new RegExp(
  '(비견|겁재|식신|편재|정재|편관|정관|편인|신강|신약|격국|용신|기신|희신|' +
  '도화살?|홍염|역마살?|화개살?|천을귀인|문창귀인|귀인|장성살?|백호|(?<![가-힣])양인|(?<![가-힣])원진|귀문|망신살|반안살|육해살|겁살|' +
  '사령|지장간|대운|원국|(?<![가-힣])일간|(?<![가-힣])일주(?!일)|월지|배우자성|' +
  '[갑을병정무기경신임계][자축인묘진사오미신유술해](?=년|월|일|시|운|\\s*\\())',
  'g',
);

/** 본문에서 찾은 명리 용어 (중복 제거, 처음 나온 순). */
export function findJargon(text: string): string[] {
  const seen = new Set<string>();
  for (const m of text.matchAll(JARGON_RE)) seen.add(m[1]);
  return [...seen];
}
