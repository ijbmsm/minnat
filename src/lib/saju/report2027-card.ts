/**
 * 내 2027 그래프 카드 — 무료 결과(총점·열두 달 능선)를 그림 한 장으로 (2026-12-28).
 * 사용자: 광고로 온 사람이 무료 결과를 보고 그냥 나갔다 — 결제 말고 할 수 있는 일이 없었다.
 *
 * 카드 이미지 주소에는 생일 대신 계산이 끝난 숫자만 담는다 (2027 카드 3장 wrapped.ts 와 같은 방식).
 * 문구는 전부 여기 표에서 나온다 — 주소로 글자를 받지 않는다.
 *   코드: 십신번호_총점_높은달-높은달_낮은달_1월점수-…-12월점수
 */
import { SIPSHIN, type Sipshin } from './constants';
import { SEUN_PHRASE } from './plain-flow';
import { topPercentOf } from './report2027-percentile';

export interface GraphCardData {
  sipshin: Sipshin;
  score: number;
  best: [number, number];
  worst: number;
  /** 열두 달 총운 점수 */
  totals: number[];
}

/** 무료 결과(teaser)에서 카드 코드를 만든다. 문구가 표에 없으면 null (카드 버튼을 내지 않는다) */
export function graphCardCode(t: { phrase: string; score: number; best: number[]; worst: number; totals: number[] }): string | null {
  const ss = SIPSHIN.findIndex(s => SEUN_PHRASE[s] === t.phrase);
  if (ss < 0 || t.best.length !== 2 || t.totals.length !== 12) return null;
  const code = [ss, Math.round(t.score), `${t.best[0]}-${t.best[1]}`, t.worst, t.totals.map(v => Math.round(v)).join('-')].join('_');
  return parseGraphCardCode(code) ? code : null;
}

const CODE_RE = /^(\d)_(\d{1,2})_(\d{1,2})-(\d{1,2})_(\d{1,2})_((?:\d{1,2}-){11}\d{1,2})$/;

/** 코드 → 카드 데이터. 이상한 값이면 null */
export function parseGraphCardCode(code: string | null | undefined): GraphCardData | null {
  const m = CODE_RE.exec((code ?? '').trim());
  if (!m) return null;
  const [ss, score, b1, b2, worst] = m.slice(1, 6).map(Number);
  const totals = m[6].split('-').map(Number);
  const month = (x: number) => x >= 1 && x <= 12;
  if (ss > 9 || ![b1, b2, worst].every(month) || b1 >= b2 || worst === b1 || worst === b2) return null;
  return { sipshin: SIPSHIN[ss], score, best: [b1, b2], worst, totals };
}

/** 카드에 적는 글 — 무료 결과 화면의 "내 2027" 칸과 같은 말이다 */
export function graphCardLines(d: GraphCardData) {
  const top = topPercentOf(d.score);
  return {
    kicker: '丁未年 · 붉은 양의 해',
    title: '2027 새해 운세',
    head: `${d.score}점, ${SEUN_PHRASE[d.sipshin]}`,
    /** 굵게 적을 숫자는 따로 준다 (없으면 rank 한 줄만) */
    rank: top !== null
      ? { before: '같은 계산 1만 건 중 ', bold: `상위 ${top}%`, after: '예요.' }
      : { before: d.score >= 50 ? '같은 계산 1만 건 중 가운데쯤이에요.' : '평균보다 낮은 해예요. 벌이기보다 지키는 쪽이 맞아요.', bold: '', after: '' },
    bestText: `${d.best.join('월·')}월`,
    worstText: `${d.worst}월`,
    peakText: '가장 높은 달',
    site: 'drinkplace.kr',
  };
}

/** 능선 깃발을 꽂을 칸 (0부터) — 화면과 같이 열두 달 중 가장 높은 달, 같으면 앞 달 */
export function graphCardPeak(d: GraphCardData): number {
  return d.totals.indexOf(Math.max(...d.totals));
}

/** 그림을 다시 그리면 올린다 (주소가 바뀌어 캐시가 풀린다) */
const CARD_VERSION = '1';

/** 카드 이미지 주소 (1080×1350) */
export function graphCardPath(code: string): string {
  const q = new URLSearchParams({ variant: 'graph', g: code, v: CARD_VERSION });
  return `/api/saju/og?${q.toString()}`;
}
