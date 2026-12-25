/**
 * 스레드 자동 게시의 글감 — 하루 한 건, 72종을 차례로 돈다 (60일주 + 12띠). AI 를 쓰지 않는다 (비용 0).
 * 글과 그림은 사이트에 이미 있는 계산값·카드에서만 나온다: 일주 카드(ilju.ts), 띠별 한 해(zodiac-year.ts).
 * 2026-12-25 홍보 플랜: 사용자가 매일 손댈 여력이 없어 "한 번 만들어 두면 도는 것" 만 한다.
 */
import { STEMS, BRANCHES } from './constants';
import { iljuCard, iljuCardPath } from './ilju';
import { NO_RELATION_TEXT, RELATION_TEXT, TTI, ttiPagePath, ttiYear } from './zodiac-year';

export const THREADS_SITE = 'https://drinkplace.kr';
/** 첫 게시일 (KST). 이날이 0번이다 */
export const THREADS_START = '2026-12-26';
const YEAR = 2027;

export interface ThreadsPost {
  /** 0~71 */
  slot: number;
  kind: 'ilju' | 'tti';
  text: string;
  /** 그림 주소 (공개). 없으면 글만 올리고 link 를 미리보기로 붙인다 */
  imageUrl: string | null;
  link: string;
}

/** 다섯 건마다 띠 하나 — 일주 5 · 띠 1 을 열두 번 */
function slotPlan(slot: number): { kind: 'ilju'; i: number } | { kind: 'tti'; i: number } {
  const round = Math.floor(slot / 6), pos = slot % 6;
  return pos === 5 ? { kind: 'tti', i: round } : { kind: 'ilju', i: round * 5 + pos };
}

export function threadsPostAt(slot: number): ThreadsPost {
  const s = ((slot % 72) + 72) % 72;
  const plan = slotPlan(s);
  if (plan.kind === 'tti') {
    const t = TTI[plan.i];
    const y = ttiYear(t, YEAR);
    const rel = y.relations[0];
    const months = (list: { year: number; month: number }[]) => list.map(m => m.year > YEAR ? `다음 해 ${m.month}월` : `${m.month}월`).join(' · ');
    const lines = [
      `${YEAR}년 ${t.name}`,
      rel ? RELATION_TEXT[rel].body : NO_RELATION_TEXT,
      y.goodMonths.length ? `기운이 맞는 달: ${months(y.goodMonths)}` : '',
      y.roughMonths.length ? `부딪히는 달: ${months(y.roughMonths)}` : '',
      '띠는 여덟 글자 중 한 글자예요. 생년월일을 넣으면 내 열두 달을 따로 계산해요.',
    ].filter(Boolean);
    const link = `${THREADS_SITE}${ttiPagePath(YEAR, t.slug)}?from=threads`;
    return { slot: s, kind: 'tti', text: `${lines.join('\n\n')}\n\n${link}`, imageUrl: null, link };
  }
  // 60갑자 순서(갑자 → 을축 → 병인 …)로 돈다 — 천간이 날마다 바뀌어 같은 성격 글이 이어지지 않는다
  const p = { stem: STEMS[plan.i % 10], branch: BRANCHES[plan.i % 12] };
  const c = iljuCard(p.stem, p.branch);
  // 일주 페이지 주소는 한글이라 글에 넣으면 %EA… 로 길게 보인다 → 계산 첫 화면으로 보낸다
  const link = `${THREADS_SITE}/saju?from=threads`;
  const lines = [
    `${c.pillar}일주 · ${c.nickname}`,
    `${c.core} ${c.seat}`,
    `강점은 ${c.strengthShort}, 조심할 것은 ${c.weaknessShort}.`,
    '내 일주는 생년월일을 넣으면 바로 나와요.',
  ];
  return {
    slot: s, kind: 'ilju', text: `${lines.join('\n\n')}\n\n${link}`,
    imageUrl: `${THREADS_SITE}${iljuCardPath(p.stem, p.branch)}`, link,
  };
}

/** KST 날짜(YYYY-MM-DD) → 그날의 글. 첫 게시일보다 앞이면 null */
export function threadsPostOn(kstDate: string): ThreadsPost | null {
  const days = Math.round((Date.parse(`${kstDate}T00:00:00Z`) - Date.parse(`${THREADS_START}T00:00:00Z`)) / 86400000);
  return days < 0 ? null : threadsPostAt(days);
}
