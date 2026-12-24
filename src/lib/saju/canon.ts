/**
 * 줄기 — 한 사람의 모든 풀이(종합·오늘·연애·직업·새해 운세)가 같이 쓰는 사실 몇 줄. 전부 계산값, AI 없음.
 *
 * 왜 (2026-12-24 사용자: "풀이끼리 서로의 글을 모른다. 어떻게든 고쳐야 해"):
 *   풀이마다 AI 를 따로 부르니 같은 사람이 풀이마다 다르게 쓰였다 — 직업운 "월급 주머니가 없다" ↔ 새해 운세 "월급처럼 꾸준한 돈",
 *   종합 "오래 생각한 다음 움직인다" ↔ 다른 편 "행동이 빠르다", 글 "조심할 해" ↔ 화면 "보통".
 *   서로의 글을 읽히는 대신(구매 순서에 따라 달라지고 공용 캐시가 깨진다), 엇갈리기 쉬운 지점의 말을 계산으로 먼저 정해
 *   모든 지시문 앞에 같은 줄로 넣는다. 같은 사주면 언제 어느 풀이를 쓰든 같은 줄이다.
 *   같은 말이 되풀이되는 쪽(재탕)은 재료를 풀이마다 가르는 것으로 막는다 (flow.ts flowPromptBlock lens).
 *
 * 이 파일의 문장은 AI 에 넘기는 지시문이다 (화면 말투 검사 밖). 바꾸면 FACTSHEET_VERSION·REPORT_PROMPT 버전을 올린다.
 */
import type { BodyStrength } from './advanced';
import type { Element, Sipshin, Stem } from './constants';
import { chartTraits } from './chart-traits';
import { toneOf, yearFlow, type FlowInput } from './flow';

const EL_KO: Record<Element, string> = { 목: '나무', 화: '불', 토: '흙', 금: '쇠', 수: '물' };
const TONE_KO = { 대길: '아주 좋음', 길: '좋음', 평: '보통', 주의: '조심' } as const;

export interface CanonInput {
  stem: Stem;
  image?: string | null;
  ratios: Record<Element, number>;
  bodyStrength: BodyStrength;
  /** 겉으로 드러난 글자 수 (여덟 글자 또는 시간 모르면 여섯) */
  elements: Record<Element, number>;
  tenGodCounts: Partial<Record<Sipshin, number>>;
  sex: 'male' | 'female';
  flow: FlowInput;
  /** 지금(KST) 연도 */
  year: number;
}

export function canonLines(c: CanonInput): string[] {
  const n = (k: Sipshin) => c.tenGodCounts[k] ?? 0;
  const traits = chartTraits(c.stem, c.ratios, c.bodyStrength, c.image);

  const steady = n('정재'), big = n('편재');
  const money = steady && big ? '꾸준한 수입 글자와 크게 움직이는 돈 글자가 둘 다 있다 — 월급을 바탕에 두고 덩어리 돈을 얹는 판.'
    : steady ? '꾸준한 수입 글자가 있다 — 달마다 들어오는 돈을 차곡차곡 모으는 판.'
    : big ? '크게 움직이는 돈 글자는 있고 꾸준한 수입 글자는 겉에 없다 — "월급이 없다" 가 아니라 "고정 수입은 스스로 만들어 두어야 하는 판" 으로 써. 운에서 꾸준한 수입 글자가 들어오는 해·달에는 꾸준한 돈이 생긴다고 말해도 된다.'
    : '돈 글자가 겉에 없다 — 돈을 쫓기보다 일과 재주가 먼저 서고 돈이 따라오는 판. "돈복이 없다" 로 쓰지 마.';

  const spouse = c.sex === 'female' ? n('정관') + n('편관') : n('정재') + n('편재');
  const love = spouse
    ? '짝을 뜻하는 글자가 겉에 있다 — 인연이 들어올 자리가 원래 있는 판.'
    : '짝을 뜻하는 글자가 겉에 없다 — "인연이 없다" 가 아니라 "천천히, 운에서 그 글자가 들어올 때 열리는 판" 으로 써.';

  const none = (Object.keys(c.elements) as Element[]).filter(e => c.elements[e] === 0).map(e => EL_KO[e]);
  const most = (Object.keys(c.elements) as Element[]).reduce((a, b) => (c.elements[b] > c.elements[a] ? b : a));
  const gaps = none.length
    ? `겉으로 드러난 글자에 ${none.join('·')} 기운이 없다. 속에 숨은 글자에는 있을 수 있으니 "하나도 없다" 고 할 땐 "겉으로 드러난 글자에는" 을 붙여.`
    : '겉으로 드러난 글자에 다섯 가지가 다 있다 — 무엇이 "없다" 는 얘기를 지어내지 마.';

  const [y0, y1] = yearFlow(c.flow, c.year, 2);
  const grade = (p: typeof y0) => `${p.year}년 ${TONE_KO[toneOf(p.scores.total)]}`;

  return [
    `성격: ${traits.line} (${traits.keywords.join(', ')}) — 어느 풀이에서든 이 사람은 이 성격이다. 신살의 뜻이 이와 부딪혀 보이면 성격을 뒤집지 말고 "평소엔 ~인데, 마음이 정해지면 ~" 처럼 조건으로 이어 써.`,
    `오행: ${EL_KO[most]} 쪽이 가장 많다. ${gaps}`,
    `돈: ${money}`,
    `인연: ${love}`,
    `해의 등급: ${grade(y0)}, ${grade(y1)} — 화면이 이 등급을 보여 준다. "보통" 인 해를 "조심할 해"·"위기" 로 쓰지 말고, "좋음" 이 아닌 해를 "가장 좋은 해" 로 쓰지 마.`,
    '"겹친다"·"같이 있다" 는 두 가지가 같은 기둥(같은 자리)에 있을 때만 써. 다른 자리에 있으면 "둘 다 있어서" 정도로.',
  ];
}

/** 지시문에 넣는 한 덩어리 */
export function canonBlock(c: CanonInput): string {
  return ['[줄기 — 이 사람의 모든 풀이가 같이 쓰는 사실. 다른 풀이도 이 말로 쓰여 있으니 벗어나지 마]', ...canonLines(c).map(l => `- ${l}`)].join('\n');
}
