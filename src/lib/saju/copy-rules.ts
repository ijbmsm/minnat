/**
 * 사주 문장 검사 — 과장·단정, 투자 비유, 밈 드립, 어색한 한국어, "기운" 되풀이. 순수 함수, IO 없음.
 *
 * 2026-12-22 사용자가 붙인 외부 검토: "AI 냄새보다 사주 서비스 특유의 과장·단정이 더 크다".
 *   1위 갑자기 나오는 전문 용어 (병화·정인격·신강(추정)) → barnum.findJargon 과 화면 접기
 *   2위 미래를 정해 주는 말 (인생 최고점, 저점 매수 구간, 반드시) → OVERCLAIM
 *   3위 "기운이 붙어서 / 커져서 / 흐름이 열려서" 되풀이 → giunCount 한도
 *   4위 재미 문장과 신뢰 문장의 온도차 ("소주 세 병") → MEME
 *   5위 좋은 조언인데 "왜" 가 없음 → 프롬프트 (COPY_PROMPT_RULES)
 * 3,900원 풀이를 팔려면 "과장하지 않는 서비스" 라는 인상이 먼저라서, 같은 목록을 세 군데서 쓴다.
 *   - 화면 고정 문구: __tests__/copy-rules.test.ts 가 사주 화면 소스의 한국어 문자열을 전부 검사
 *   - AI 풀이: voice.ts 가 COPY_PROMPT_RULES 를 system 에 넣고, scripts/saju-qa.ts 규칙 h 가 검사
 *   - 저장된 풀이: polishCopy 가 화면에 그릴 때 고칠 수 있는 말만 바꾼다 (다시 생성하지 않는다)
 */

export interface CopyRule {
  re: RegExp;
  label: string;
}

/** 미래를 정해 주거나 투자 권유처럼 읽히는 말 — 참고용 풀이에는 하나도 없어야 한다 */
export const OVERCLAIM: readonly CopyRule[] = [
  { re: /저점\s*매수|고점\s*매도|매수\s*(타이밍|구간|신호)|매도\s*(타이밍|구간|신호)/, label: '매수·매도' },
  { re: /인생\s*(최고점|최저점)/, label: '인생 최고점' },
  { re: /베팅/, label: '베팅' },
  { re: /대박/, label: '대박' },
  { re: /반드시/, label: '반드시' },
  { re: /무조건/, label: '무조건' },
  { re: /틀림\s*없/, label: '틀림없이' },
  { re: /확실히|확실하게/, label: '확실히' },
  { re: /100\s*%/, label: '100%' },
  { re: /운명(이야|이에요|이다|적인|처럼\s*정해)/, label: '운명 단정' },
  { re: /평생\s*(친구|인연|간다|가요|보장|못)/, label: '평생 단정' },
];

/** 신뢰 문장 옆에서 혼자 튀는 밈 드립 */
export const MEME: readonly CopyRule[] = [
  { re: /소주\s*(\d+|한|두|세|네|다섯)\s*병/, label: '소주 N병' },
  { re: /ㅋㅋ|ㅎㅎ|ㄹㅇ|개꿀/, label: '채팅 밈' },
];

/** 사람이 잘 안 쓰는 말 */
export const AWKWARD: readonly CopyRule[] = [
  { re: /글자를\s*타고(나|났)/, label: '글자를 타고나다' },
  { re: /\(\s*추정\s*\)/, label: '(추정) 괄호' },
  { re: /기운이\s*붙/, label: '기운이 붙다' },
  { re: /부담스러운\s*\S{1,4}\s*(\([^)]*\)\s*)?기운/, label: '부담스러운 ~ 기운' },
  { re: /쳐내/, label: '쳐내다' },
  // 2026-12-23 사용자: "~으면 돼요, 이런 말투를 왜 자꾸 쓰는 거야" — 대충 넘기는 말로 들린다. 부탁은 "~해 주세요", 권유는 "~하는 게 좋아요"
  { re: /면\s*(돼요|됩니다|돼)(?![가-힣])/, label: '~면 돼요' },
];

export const ALL_RULES: readonly CopyRule[] = [...OVERCLAIM, ...MEME, ...AWKWARD];

/** "기운" 은 문장 하나에 한 번, 한 덩어리(카드 한 장·섹션 하나)에 두 번까지 */
export const GIUN_PER_SENTENCE = 1;
export const GIUN_PER_BLOCK = 2;

export function giunCount(text: string): number {
  return (text.match(/기운/g) ?? []).length;
}

export interface CopyIssue {
  label: string;
  /** 걸린 말 */
  hit: string;
}

/** 금지 표현 + "기운" 되풀이. 빈 배열이면 통과. */
export function findCopyIssues(text: string): CopyIssue[] {
  const out: CopyIssue[] = [];
  for (const r of ALL_RULES) {
    const m = text.match(r.re);
    if (m) out.push({ label: r.label, hit: m[0] });
  }
  const g = giunCount(text);
  if (g > GIUN_PER_BLOCK) out.push({ label: `기운 ${g}번`, hit: '기운' });
  else {
    for (const s of text.split(/(?<=[.!?])\s+/)) {
      if (giunCount(s) > GIUN_PER_SENTENCE) { out.push({ label: '한 문장에 기운 두 번', hit: s.trim() }); break; }
    }
  }
  return out;
}

/** 금지 표현만 (기운 횟수 제외) — 한 문장씩 검사할 때 */
export function findBannedCopy(text: string): CopyIssue[] {
  return ALL_RULES.flatMap(r => {
    const m = text.match(r.re);
    return m ? [{ label: r.label, hit: m[0] }] : [];
  });
}

/**
 * 저장된 풀이를 화면에 그릴 때 — 뜻이 바뀌지 않게 바꿀 수 있는 말만 바꾼다.
 * "반드시" 는 저장된 풀이 실측(2026-12-22, 16편 중 4편)에서 "서명 전 반드시 다시 읽어 봐" 같은 권유로만 쓰여서 "꼭" 으로 바꾼다.
 * "무조건·확실히" 처럼 문장을 같이 고쳐야 하는 말은 여기서 건드리지 않는다 (프롬프트가 맡는다).
 */
export function polishCopy(text: string): string {
  if (!text) return text;
  return text
    .replace(/반드시/g, '꼭')
    .replace(/저점\s*매수\s*(구간|타이밍)/g, '다시 오르기 전 준비 $1')
    .replace(/저점\s*매수/g, '다시 오르기 전 준비')
    .replace(/인생\s*최고점/g, '가장 높은 흐름')
    .replace(/인생\s*최저점/g, '가장 낮은 흐름')
    .replace(/기운이\s*붙/g, '힘이 붙')
    .replace(/\s*\(\s*추정\s*\)/g, '')
    .replace(/글자를\s*타고났/g, '성향을 타고났')
    .replace(/쳐내(기|고)/g, '정리하$1');
}

/** AI 프롬프트에 그대로 들어가는 규칙 — voice.ts 가 system 에 붙인다 */
export const COPY_PROMPT_RULES = `[과장·단정 금지 — 이 풀이는 참고용이다]
- 미래를 정해 주는 말은 쓰지 마: 반드시, 무조건, 틀림없이, 확실히, 100%, "운명이에요", "평생 ~". 대신 "~하기 쉬워요", "~할 때가 많아요".
- 주식·투자 말을 쓰지 마: 매수, 매도, 저점, 고점, 베팅, 대박, 인생 최고점. 돈 얘기는 월급·지출·계약 같은 생활 장면으로만.
- 나이와 점수를 묶어서 예언처럼 쓰지 마 ("44세에 인생 최고"). 시기는 "~쯤", "~무렵" 으로 열어 둬.
- 술·밈 드립으로 웃기지 마 ("소주 세 병", "ㅋㅋ"). 재미는 일상 장면 하나로 충분해.

[같은 말 되풀이 금지 — 기계가 쓴 티가 제일 많이 나는 곳]
- "기운" 이라는 말은 한 섹션에 두 번까지, 한 문장에 한 번까지. 나머지는 흐름·분위기·성향·상황·힘·쪽으로 바꿔 써.
- "기운이 붙다", "기운이 커지다", "흐름이 열리다" 같은 틀은 쓰지 마. 무엇이 어떻게 달라지는지를 말해 ("말이 먼저 나가기 쉬워요").
- "글자를 타고났다", "쳐내다" 는 쓰지 마. "~한 성향이 있어요", "정리하다" 처럼 사람이 쓰는 말로.
- 같은 말끝("~기 좋아요", "~쉬워요")을 세 문장 연달아 쓰지 마.

[권할 땐 이유 반 줄]
- 행동을 권하면 왜 그런지 쉬운 말로 같은 문장에 붙여. 좋은 예) "마음이 앞서는 날이라 결제는 10분 묵혔다가 누르는 게 좋아요."
- 말투는 처음부터 끝까지 같은 해요체. 갑자기 해설서처럼 설명하지 마.`;

/**
 * 번역투·AI 티 규칙 — im-not-ai(Humanize KR, MIT, github.com/epoko77-ai/im-not-ai) 의 quick-rules 를
 * 사주 짧은 글에 자주 걸리는 것만 추려 옮겼다. 2026-12-23 사용자 요청 ("이거 적용시켜").
 * 낱말 목록 쪽은 humanize-ko.ts (검사용, 프롬프트에는 안 넣는다).
 */
export const HUMANIZE_PROMPT_RULES = `[번역투·AI 티 금지 — 한국 사람이 쓴 글처럼]
- "~에 대해", "~에 있어서", "~와 관련하여", "~을 통해", "~에 의해", "~에 기반하여" 를 쓰지 마. 조사로 바로 이어 ("돈에 있어서" → "돈에서", "대화를 통해" → "대화로").
- "가지고 있다" 직역 금지 ("강한 추진력을 가지고 있어요" → "추진력이 강해요").
- 의의를 부풀리는 말 금지: 결론적으로, 주목할 만해요, 시사하는 바가 커요, 중요한 것은 ~예요, ~하는 이유예요, ~할 때예요, ~라는 점이에요.
- 같은 완곡("~할 수 있어요", "~로 보여요")을 문단에서 세 번 넘게 쓰거나 겹쳐 쓰지 마. 그렇다고 단정으로 바꾸지도 마.
- 문장 앞 "또한/따라서/즉/결국" 을 연달아 쓰지 마. 같은 말끝 네 문장 연속 금지.
- 볼드·따옴표·대시(—)로 꾸미지 마. 이모지 금지.
- "~하면 돼요", "~이면 돼요" 로 끝내지 마. 권유는 "~하는 게 좋아요" 나 "~해 보세요", 사실은 그냥 사실로 써.
- 이런 낱말은 쓰지 마: 무게(책임의 무게), 쥐다, 짚다, 얹다, 먹히다, 손보다, 결을 맞추다, 잠재력을 열다, 여정, 렌즈, 축.`;
