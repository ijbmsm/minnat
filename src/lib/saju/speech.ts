/**
 * 사주 화면 말투 검사 — 기준(docs/saju-style.md §1): 화면 문장은 해요체 하나. 순수 함수, IO 없음.
 *
 * 2026-12-23 사용자: "모든 풀이, 모든 기능들이 너무 제각각이야", "정상적인 말투로", "해요체로 바꾸자".
 * 그때 실측: AI 풀이는 반말, 고정 문구는 해요체, 오늘의 사주 궁합 줄·허브 FAQ 는 합쇼체,
 * 용어 풀이·일주 페이지는 "~함/~됨" 명사형과 "~다" 해설서체가 한 화면에 섞여 있었다.
 *
 * 문장 끝만 본다. 마침표·물음표·느낌표로 끝나는 두 어절 이상 문장만 판정한다 (라벨·버튼 글씨는 건너뛴다).
 * 카톡 공유 문구처럼 일부러 반말인 곳은 부르는 쪽(테스트)의 허용 목록이 맡는다.
 */

export type SpeechKind = '반말' | '합쇼체' | '해라체' | '명사형' | '봐요체' | '끊긴 문장';

export interface SpeechIssue { kind: SpeechKind; sentence: string }

const HAPSYO = /(습니다|ㅂ니다|[입합됩줍봅갑옵십]니다|습니까|[입합됩]니까|십시오)$/;
const HAERA = /[가-힣]다$/; // 합쇼체(~니다)는 앞에서 먼저 거른다
const NOMINAL = /(함|됨|임|있음|없음|좋음|강함|약함|많음|적음|약해짐|커짐|풀림|꺾임|뭉침)$/;
const BANMAL = /([가-힣](야|해|어|아|지|래|냐|니|자|봐|줘|돼|네|거든|잖아|했어|됐어|있어|없어|같아|좋아|싫어|몰라|할게|볼게|줄게|해 봐|알아|보여|나와|와|워|겨|져|쳐|켜|려|이야))$/;
const BWAYO = /(로|으로)\s*(봐요|봐|풀어요|풀이해요|해석돼요|해석해요)$/;

/** 문장 하나 끝 말 → 말투 종류. 해요체·판정 불가면 null */
export function speechOf(sentence: string): SpeechKind | null {
  const s = sentence.replace(/["'”’」』)\]]+$/, '').replace(/[.!?…~]+$/, '').trim();
  if (!s || s.split(/\s+/).length < 2) return null;
  if (BWAYO.test(s)) return '봐요체';
  if (/요$/.test(s)) return null;
  if (HAPSYO.test(s)) return '합쇼체';
  if (NOMINAL.test(s)) return '명사형';
  if (HAERA.test(s)) return '해라체';
  if (BANMAL.test(s)) return '반말';
  // 세 어절 이상인 완결 문장이 "요" 로 안 끝나면 "고집 강함." "태어난 해의 기운." 같은 끊긴 문장이다
  if (/\.$/.test(sentence.trim()) && s.split(/\s+/).length >= 3 && /[가-힣]$/.test(s) && !/죠$/.test(s)) return '끊긴 문장';
  return null;
}

/** 글 한 덩어리에서 해요체가 아닌 문장. 빈 배열이면 통과. */
export function findSpeechIssues(text: string): SpeechIssue[] {
  if (!/[.!?]/.test(text)) return [];
  const out: SpeechIssue[] = [];
  for (const raw of text.split(/(?<=[.!?])\s+|\n+/)) {
    const t = raw.trim();
    if (!/[.!?]["'”’」』)\]]*$/.test(t)) continue;
    const k = speechOf(t);
    if (k) out.push({ kind: k, sentence: t });
  }
  return out;
}
