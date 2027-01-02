/**
 * 2027 새해 운세(유료)의 계산 부분 — 순수 함수, IO 없음.
 *
 * 원칙 (2026-12-22, 프롬프트 설계 체크리스트):
 *   · 계산은 전부 여기서 한다. AI 는 이 파일이 만든 "근거 문장(fact)" 만 써서 글을 쓴다.
 *   · 근거마다 id 를 붙인다 (Y.love.0, M06.money.1, D.now …). AI 는 문장마다 쓴 근거 id 를 돌려주고,
 *     report2027-prompt.ts 의 검사기가 없는 id·없는 달을 쓴 문장을 지운다.
 *   · 같은 사주면 언제 뽑아도 같은 근거가 나온다 (버전 따라 2027 결론이 뒤집히던 문제를 막는다).
 *
 * 무료 카드(wrapped.ts)와 같은 flow.ts 점수를 쓴다. 다른 점: 태어난 시간을 받고, 분야(일·돈·연애)마다
 * 열두 달 점수와 이유를 다 낸다. 무료 카드는 총운 좋은 달 둘·조심할 달 하나만 보여 준다.
 */
import { STEM_DATA, type Branch, type Element, type Sipshin, type Stem } from './constants';
import { getSipshin } from './sipshin';
import {
  ELEMENT_PLAIN, FLOW_DOMAINS, josaGwa, plainText, lifeFlow, monthFlow, monthPillarOf, yearFlow, yearPillarOf,
  type FlowDomain, type FlowInput, type FlowPoint, type FlowTone,
} from './flow';
import { DAEUN_PLAIN, SEUN_PHRASE, SIPSHIN_PLAIN } from './plain-flow';
import { WRAPPED_KEYWORD } from './wrapped';
import { topPercentOf } from './report2027-percentile';
import type { Report2027Detail } from './report2027-detail';

export const REPORT_YEAR = 2027;
export const REPORT_VERSION = '1.0.0';

export type ReportDomain = Exclude<FlowDomain, 'total'>;
export const REPORT_DOMAINS: readonly ReportDomain[] = ['career', 'money', 'love'];
export const REPORT_DOMAIN_LABEL: Record<ReportDomain, string> = { career: '일', money: '돈', love: '연애' };

/** 근거 한 줄 — AI 에게 넘기는 유일한 재료 */
export interface ReportFact {
  id: string;
  text: string;
  /** 점수를 올렸으면 +, 내렸으면 − */
  delta: number;
}

export interface ReportMonth {
  month: number;
  scores: Record<FlowDomain, number>;
  tone: Record<FlowDomain, FlowTone>;
  /** 분야별 이유 (최대 2개) */
  facts: Record<FlowDomain, ReportFact[]>;
}

export interface DomainPick {
  tone: FlowTone;
  score: number;
  best: number[];
  worst: number;
  facts: ReportFact[];
}

export interface Report2027Data {
  version: string;
  year: number;
  hourKnown: boolean;
  /** 이 사람 바탕 — 일간 이미지 (예: 큰 나무) */
  image: string;
  keyword: string;
  phrase: string;
  year1: {
    tone: FlowTone;
    score: number;
    /** 그해 들어오는 기운 (쉬운 말) */
    incoming: string;
    facts: ReportFact[];
  };
  /** 지금 10년 흐름 안에서 2027 위치 */
  decade: { from: number; to: number; nth: number; phrase: string; score: number; nextFrom: number; nextScore: number } | null;
  months: ReportMonth[];
  domains: Record<ReportDomain, DomainPick>;
  /** 총운이 전달보다 가장 크게 오르는 달·내리는 달 (흐름이 바뀌는 때) */
  turns: { up: number; down: number };
  total: { best: number[]; worst: number };
  /**
   * 1.2.0~ 풀이에 "꼭 필요한 곳에만" 쓸 수 있는 사주 용어와 그 쉬운 뜻 (2026-12-23 사용자: 용어를 쓰되 믿음직스럽게, 잘 풀어서).
   * 예전 저장분엔 없다.
   */
  terms?: {
    year: { stem: Stem; branch: Branch; sipshin: Sipshin };
    months: { month: number; stem: Stem; branch: Branch; sipshin: Sipshin }[];
    body: '신강' | '신약' | '중화';
    decade: { stem: Stem; branch: Branch; sipshin: Sipshin } | null;
  };
}

/** "흙(토) 기운이 세게 잡혀서 …" → "흙 기운이 세게 잡혀서 …" (괄호 속 명리 용어를 뺀다, flow.plainText 와 같다) */
export function plainFactText(t: string): string {
  return plainText(t);
}

function factsOf(prefix: string, p: FlowPoint, d: FlowDomain): ReportFact[] {
  return p.reasons[d].map((r, i) => ({ id: `${prefix}.${d}.${i}`, text: plainFactText(r.text), delta: r.delta }))
    .filter(f => f.text);
}

const mm = (m: number) => String(m).padStart(2, '0');

function incomingOf(year: number): string {
  const p = yearPillarOf(year);
  // 천간·지지 오행 (정미년 = 불 + 흙)
  const s = STEM_DATA[p.stem].element;
  const bEl: Record<string, Element> = { 자: '수', 축: '토', 인: '목', 묘: '목', 진: '토', 사: '화', 오: '화', 미: '토', 신: '금', 유: '금', 술: '토', 해: '수' };
  const b = bEl[p.branch];
  return s === b ? `${ELEMENT_PLAIN[s]} 기운` : `${ELEMENT_PLAIN[s]}${josaGwa(ELEMENT_PLAIN[s])} ${ELEMENT_PLAIN[b]} 기운`;
}

export function report2027Of(inp: FlowInput, opts: { hourKnown: boolean; year?: number }): Report2027Data {
  const year = opts.year ?? REPORT_YEAR;
  const y = yearFlow(inp, year, 1)[0];
  const raw = monthFlow(inp, year);
  const sipshin: Sipshin = getSipshin(inp.dayStem, yearPillarOf(year).stem);

  const months: ReportMonth[] = raw.map(p => {
    const facts = {} as Record<FlowDomain, ReportFact[]>;
    for (const d of FLOW_DOMAINS) facts[d] = factsOf(`M${mm(p.month!)}`, p, d);
    return { month: p.month!, scores: p.scores, tone: p.tone, facts };
  });

  const rank = (d: FlowDomain) => [...months].sort((a, b) => b.scores[d] - a.scores[d] || a.month - b.month);
  const domains = {} as Record<ReportDomain, DomainPick>;
  for (const d of REPORT_DOMAINS) {
    const r = rank(d);
    domains[d] = {
      tone: y.tone[d], score: y.scores[d],
      best: [r[0].month, r[1].month].sort((a, b) => a - b),
      worst: r[r.length - 1].month,
      facts: factsOf('Y', y, d),
    };
  }
  const rt = rank('total');

  let up = 2, down = 2, upD = -Infinity, downD = Infinity;
  for (let i = 1; i < months.length; i++) {
    const diff = months[i].scores.total - months[i - 1].scores.total;
    if (diff > upD) { upD = diff; up = months[i].month; }
    if (diff < downD) { downD = diff; down = months[i].month; }
  }

  // 10년 흐름 — 대운 점수 (인생 그래프와 같은 값)
  const life = lifeFlow(inp);
  const idx = inp.daeun.findIndex(d => d.startYear <= year && year < d.startYear + 10);
  let decade: Report2027Data['decade'] = null;
  if (idx >= 0) {
    const cur = inp.daeun[idx];
    const next = inp.daeun[idx + 1];
    decade = {
      from: cur.startYear, to: cur.startYear + 9, nth: year - cur.startYear + 1,
      phrase: DAEUN_PLAIN[getSipshin(inp.dayStem, cur.stem)],
      score: life[idx].scores.total,
      nextFrom: next ? next.startYear : cur.startYear + 10,
      nextScore: next ? life[idx + 1].scores.total : life[idx].scores.total,
    };
  }

  return {
    version: REPORT_VERSION,
    year,
    hourKnown: opts.hourKnown,
    image: STEM_DATA[inp.dayStem].image,
    keyword: WRAPPED_KEYWORD[sipshin],
    phrase: SEUN_PHRASE[sipshin],
    year1: { tone: y.tone.total, score: y.scores.total, incoming: incomingOf(year), facts: factsOf('Y', y, 'total') },
    decade,
    months,
    domains,
    turns: { up, down },
    total: { best: [rt[0].month, rt[1].month].sort((a, b) => a - b), worst: rt[rt.length - 1].month },
    terms: {
      year: { ...yearPillarOf(year), sipshin },
      months: months.map(m => { const p = monthPillarOf(year, m.month); return { month: m.month, ...p, sipshin: getSipshin(inp.dayStem, p.stem) }; }),
      body: inp.bodyStrength === 'strong' ? '신강' : inp.bodyStrength === 'weak' ? '신약' : '중화',
      decade: idx >= 0 ? { stem: inp.daeun[idx].stem, branch: inp.daeun[idx].branch, sipshin: getSipshin(inp.dayStem, inp.daeun[idx].stem) } : null,
    },
  };
}

/** 모든 근거를 id → 근거로 (검사기·프롬프트 공용) */
export function factIndex(r: Report2027Data): Map<string, ReportFact> {
  const m = new Map<string, ReportFact>();
  const add = (f: ReportFact) => m.set(f.id, f);
  r.year1.facts.forEach(add);
  for (const d of REPORT_DOMAINS) r.domains[d].facts.forEach(add);
  // 1.4.0: 같은 글(그달 오행 한 줄)이 전체·일·돈·연애 칸마다 똑같이 들어가 있었다 → AI 가 그대로 일곱 번 따라 썼다 (12-23 실제 생성).
  // 그달 전체 칸에 있는 글은 분야 칸에서 빼고, 분야 칸에는 그 분야에만 있는 이유만 남긴다.
  // 해 단위도 같다: 분야 칸에 Y.total 과 같은 글이 있으면 뺀다.
  const yearTotal = new Set(r.year1.facts.filter(f => f.id.startsWith('Y.total')).map(f => f.text));
  for (const [id, f] of m) if (!id.startsWith('Y.total') && id.startsWith('Y.') && yearTotal.has(f.text)) m.delete(id);
  for (const mo of r.months) {
    const total = new Set(mo.facts.total.map(f => f.text));
    for (const d of FLOW_DOMAINS) for (const f of mo.facts[d]) if (d === 'total' || !total.has(f.text)) add(f);
  }
  // 계산값 자체도 근거로 쓸 수 있게 id 를 준다
  add({ id: 'Y.score', text: `2027 전체 점수 ${r.year1.score}점 (50이 보통)`, delta: r.year1.score - 50 });
  add({ id: 'Y.incoming', text: `2027년에 들어오는 기운: ${r.year1.incoming}`, delta: 0 });
  add({ id: 'Y.turn.up', text: `${r.turns.up}월에 전달보다 가장 크게 올라요`, delta: 1 });
  add({ id: 'Y.turn.down', text: `${r.turns.down}월에 전달보다 가장 크게 내려가요`, delta: -1 });
  // 1.2.0 용어 근거 — 용어 옆에 쉬운 뜻을 같이 둔다
  if (r.terms) {
    const t = r.terms;
    // 1.5.0 공통 기준: 쉬운 뜻 먼저, 이름은 괄호로 (docs/saju-style.md §2)
    add({ id: 'T.year', text: `2027 ${t.year.stem}${t.year.branch}년의 윗글자는 나에게 ${SIPSHIN_PLAIN[t.year.sipshin]}(${t.year.sipshin})`, delta: 0 });
    for (const x of t.months) add({ id: `T.M${mm(x.month)}`, text: `${x.month}월(${x.stem}${x.branch}월)의 윗글자는 나에게 ${SIPSHIN_PLAIN[x.sipshin]}(${x.sipshin})`, delta: 0 });
    add({ id: 'T.body', text: `${t.body === '신강' ? '내 힘이 센 편' : t.body === '신약' ? '내 힘이 약한 편' : '균형 잡힌 편'}(${t.body})`, delta: 0 });
    if (t.decade) add({ id: 'T.decade', text: `지금 10년 흐름(대운)은 ${t.decade.stem}${t.decade.branch}, 나에게 ${SIPSHIN_PLAIN[t.decade.sipshin]}(${t.decade.sipshin})`, delta: 0 });
  }
  if (r.decade) add({ id: 'D.now', text: `${r.decade.from}~${r.decade.to}년 10년 중 ${r.decade.nth}번째 해, ${r.decade.phrase}`, delta: 0 });
  // 1.6.0 달의 성격과 반기 — 글이 점수와 다른 방향을 말하던 것("상반기엔 늦추라" 인데 1~3월이 좋음, 47점 달에 "시도하기 좋은 달")을
  // 지우는 검사 대신 재료에서 먼저 정해 준다 (2026-12-24 사용자 비평, agy 회의). 기준은 fallbackMonth 와 같다
  {
    const tot = (mo: (typeof r.months)[number]) => mo.scores.total;
    const top = r.months.reduce((x, y) => (tot(y) > tot(x) ? y : x)), bottom = r.months.reduce((x, y) => (tot(y) < tot(x) ? y : x));
    const avg = (ms: typeof r.months) => Math.round(ms.reduce((n, mo) => n + tot(mo), 0) / ms.length);
    const h1 = avg(r.months.filter(mo => mo.month <= 6)), h2 = avg(r.months.filter(mo => mo.month > 6));
    add({ id: 'Y.big', text: `크게 다룰 달: ${bigMonthsOf(r).join('·')}월 (가장 높은 두 달과 가장 낮은 두 달)`, delta: 0 });
    add({ id: 'Y.top', text: `전체 점수가 가장 높은 달은 ${top.month}월`, delta: 1 });
    add({ id: 'Y.bottom', text: `전체 점수가 가장 낮은 달은 ${bottom.month}월`, delta: -1 });
    add({ id: 'Y.half', text: Math.abs(h1 - h2) < 4 ? '상반기와 하반기가 비슷해요' : h1 > h2 ? '상반기가 하반기보다 나아요' : '하반기가 상반기보다 나아요', delta: 0 });
    for (const mo of r.months) {
      const bestDom = Math.max(mo.scores.career, mo.scores.money, mo.scores.love);
      const label = bestDom >= 55 && tot(mo) >= 50 ? '밀어 볼 달' : bestDom < 50 ? '쉬어 가는 달' : '무난한 달';
      add({ id: `M${mm(mo.month)}.label`, text: `${mo.month}월의 성격: ${label}`, delta: 0 });
    }
  }
  for (const mo of r.months) for (const d of FLOW_DOMAINS) {
    add({ id: `M${mm(mo.month)}.${d}.score`, text: `${mo.month}월 ${d === 'total' ? '전체' : REPORT_DOMAIN_LABEL[d as ReportDomain]} ${mo.scores[d]}점`, delta: mo.scores[d] - 50 });
  }
  return m;
}

/** 크게 다룰 달 — 전체 점수가 가장 높은 두 달과 가장 낮은 두 달 (같은 점수면 이른 달). 달 순서로 돌려준다 */
export function bigMonthsOf(r: Pick<Report2027Data, 'months'>): number[] {
  const by = [...r.months].sort((a, b) => b.scores.total - a.scores.total || a.month - b.month);
  return [...by.slice(0, 2), ...by.slice(-2)].map(m => m.month).sort((a, b) => a - b);
}

/** 무료로 보여 주는 맛보기 — 계산값만, AI 없음. 결과 화면과 결제 화면이 쓴다.
 *  2026-12-22 토론(GPT·Gemini) 반영: 분야별 좋은 달·바뀌는 달은 숫자를 보내지 않는다 (무료가 결론을 다 주면 살 이유가 없다).
 *  대신 "내 최고의 달" 하나를 분야별 점수와 근거 한 줄까지 보여 준다 — 남의 샘플보다 내 값이 끌린다. */
/** 정밀 풀이 화면에 보여 줄 원국·오행 — 기존 사주 결과와 같은 그림 조각에 넣는다 (2026-12-23 "원국·오행도 보여 줘") */
export interface Report2027Chart {
  pillars: { year: Report2027PillarLite; month: Report2027PillarLite; day: Report2027PillarLite; hour: Report2027PillarLite | null };
  elements: { el: Element; count: number }[];
  /** 원국 상세표·신강약·대운 표·일별 달력 (계산만, AI 없음). 2026-12-23 추가 — 예전 응답엔 없다 */
  detail?: Report2027Detail;
}
export type Report2027PillarLite = { stem: Stem; branch: Branch };

export interface TeaserLine { label: string; text: string }

export interface Report2027Teaser {
  keyword: string;
  phrase: string;
  score: number;
  /** 같은 계산 1만 건 중 상위 몇 % (가운데보다 아래면 null) */
  topPercent: number | null;
  tone: FlowTone;
  hourKnown: boolean;
  /** 열두 달 전체 점수 (그래프용) */
  totals: number[];
  best: number[];
  worst: number;
  /** 내 최고의 달 맛보기 — 분야별 점수와 그 달 가장 큰 이유 한 줄 */
  taste: { month: number; scores: Record<FlowDomain, number>; reason: { domain: string; text: string } | null; /** 그 달에 생기기 쉬운 일 — 전체·분야마다 한 줄 (2027-01-02~, 그 전에 저장된 결과에는 없다) */ lines?: TeaserLine[] };
  /** 잠긴 편 제목 — 달 숫자는 가린다 (본문은 결제 뒤) */
  lockedTitles: { label: string; title: string }[];
  /** 분야별 한 해 평균 (높은 순). 어느 달이 좋은지는 정밀 풀이 몫이라 달은 안 보여 준다 */
  domainYear: { domain: ReportDomain; label: string; avg: number }[];
  /** 가장 낮은 달이 왜 낮은지 한 줄 (계산 근거). 피하는 법은 정밀 풀이 몫 */
  low: { month: number; reason: string | null; lines?: TeaserLine[] };
}

/** 근거 말은 토막말도 있다(지시문 재료라 그대로 둔다) — 손님 화면에는 문장으로 바꿔 낸다 */
const TEASER_SENTENCE: Record<string, string> = {
  '배움·자격·윗사람 도움': '윗사람이 도와주거나 배울 기회가 생겨요',
  '큰 책임·도전 기회': '큰일을 맡을 기회가 와요',
  '판을 키울 기회': '하던 일을 키울 기회가 와요',
  '자리·인정 얘기가 나오기 쉬운 흐름': '인정받거나 새 자리를 맡을 수 있어요',
  '전문 기술을 쌓기 좋은 흐름': '전문 기술을 쌓기 좋은 때예요',
  '실력을 보여 주기 좋은 흐름': '실력을 보여 주기 좋은 때예요',
  '새 방식·독립 시도에 힘이 붙어요': '새 방식이나 혼자 해 보는 일에 힘이 붙어요',
  '동료·협업 힘이 생겨요': '동료와 손발이 잘 맞아요',
  '성과가 보상으로 이어져요': '애쓴 만큼 보상이 따라와요',
  '월급처럼 꾸준한 돈이 들어오는 흐름': '월급처럼 꾸준한 돈이 들어와요',
  '부수입이 생길 여지가 커지는 흐름': '부수입이 생길 수 있어요',
  '재주가 돈으로 이어지는 흐름': '가진 재주가 돈이 돼요',
  '아이디어가 수입이 되는 흐름': '떠오른 생각이 수입이 될 수 있어요',
  '도움 줄 사람·문서 운': '도와줄 사람이 생기고 계약도 잘 풀려요',
  '기댈 데가 생겨요': '돈 문제로 기댈 데가 생겨요',
  '진지한 인연이 들어오기 쉬워요': '진지하게 만날 사람이 들어와요',
  '강하게 끌리는 사람이 나타나기 쉬워요': '강하게 끌리는 사람이 나타날 수 있어요',
  '편안하고 안정적인 인연이 들어오기 쉬워요': '편안하게 기댈 사람이 들어와요',
  '설레는 만남이 생기기 쉬워요': '설레는 만남이 생길 수 있어요',
  '표현이 부드러워져 매력이 잘 보여요': '말과 표정이 부드러워져 매력이 잘 보여요',
  '가까운 사람과 마음이 잘 맞아 사이가 깊어지기 쉬워요': '가까운 사람과 마음이 맞아 사이가 깊어져요',
  '나와 잘 맞는 흐름이라 마음이 한 사람에게 묶이기 쉬워요': '한 사람에게 마음이 깊어져요',
  '나갈 돈·책임이 늘기 쉬워요': '나갈 돈과 책임이 늘어요',
  '돈보다 공부·준비에 마음이 가요': '돈보다 공부나 준비에 마음이 가요',
  '돈이 새거나 빌려줄 일이 생기기 쉬워요': '돈이 새거나 빌려줄 일이 생길 수 있어요',
  '돈 흐름이 굼떠지기 쉬워요': '들어올 돈이 늦어질 수 있어요',
  '하고 싶은 일에 돈이 새기 쉬워요': '하고 싶은 일에 돈을 쓰게 돼요',
  '씀씀이가 커지기 쉬워요': '씀씀이가 커져요',
  '큰돈 욕심이 부담이 되기 쉬워요': '큰돈 욕심이 부담으로 돌아와요',
  '윗사람·규칙과 부딪히기 쉬워요': '윗사람이나 규칙과 부딪힐 수 있어요',
  '윗사람과 부딪히기 쉬워요': '윗사람과 부딪힐 수 있어요',
  '생각만 많아지기 쉬워요': '생각만 많고 손이 안 움직여요',
  '준비만 길어지기 쉬워요': '준비만 길어져요',
  '일을 벌이다 힘이 빠지기 쉬워요': '일을 벌이다 힘이 빠져요',
  '일이 많아 지치기 쉬워요': '일이 많아 지쳐요',
  '벌인 일이 버거워지기 쉬워요': '벌여 둔 일이 버거워져요',
  '압박과 책임이 무겁기 쉬워요': '맡은 책임이 무겁게 느껴져요',
  '일하는 자리와 부딪혀서 이직이나 부서 이동 같은 변화가 생기기 쉬워요': '이직이나 부서 이동 얘기가 나올 수 있어요',
  '가까운 사람과 부딪혀서 사이가 크게 바뀔 수 있어요': '가까운 사람과 부딪혀 사이가 달라질 수 있어요',
  '말이 날카로워져 다툼이 잦기 쉬워요': '말이 날카로워져 자주 다퉈요',
  '경쟁자나 주변 간섭이 끼기 쉬워요': '경쟁자가 생기거나 주변에서 끼어들어요',
  '마음이 조금 앞서기 쉬워요': '마음이 앞서서 서두르게 돼요',
  '말끝이 날카로워지기 쉬워요': '말끝이 날카로워져요',
  '몸과 마음이 무거워지기 쉬워요': '몸과 마음이 무거워요',
  '생각이 길어지기 쉬워요': '생각이 길어져 결정이 늦어요',
  '일을 자꾸 벌이기 쉬워요': '일을 자꾸 벌이게 돼요',
  '움직이기가 한결 가벼워요': '몸이 가벼워 움직이기 좋아요',
};
function teaserSentence(t: string): string {
  const plain = t.replace(/^(필요한 )?\S+ 기운이 (들어와서|세게 잡혀서) /, '');
  return TEASER_SENTENCE[plain] ?? plain;
}

/** 그 달에 생기기 쉬운 일 — 전체 한 줄, 분야마다 그 분야에만 있는 가장 큰 이유 한 줄. sign 은 좋은 쪽(1)·조심할 쪽(-1) */
function teaserLines(m: Report2027Data['months'][number], sign: 1 | -1): TeaserLine[] {
  const pick = (fs: ReportFact[]) => fs.filter(f => f.delta * sign > 0).sort((a, b) => (b.delta - a.delta) * sign)[0]?.text;
  const common = new Set(m.facts.total.map(f => f.text));
  const out: TeaserLine[] = [];
  const add = (label: string, t: string | undefined) => {
    const text = t && teaserSentence(t);
    if (text && !out.some(x => x.text === text)) out.push({ label, text });
  };
  add('전체', pick(m.facts.total));
  for (const d of REPORT_DOMAINS) add(REPORT_DOMAIN_LABEL[d], pick(m.facts[d].filter(f => !common.has(f.text))));
  return out;
}

/** 가장 낮은 달에서 점수를 가장 많이 깎은 이유 한 줄 */
function lowOf(r: Report2027Data): Report2027Teaser['low'] {
  const m = r.months.find(x => x.month === r.total.worst) ?? r.months[0];
  const neg = FLOW_DOMAINS.flatMap(d => m.facts[d]).filter(f => f.delta < 0).sort((a, b) => a.delta - b.delta);
  return { month: m.month, reason: neg[0]?.text ?? null, lines: teaserLines(m, -1) };
}

export function teaserOf(r: Report2027Data): Report2027Teaser {
  const top = [...r.months].sort((a, b) => b.scores.total - a.scores.total || a.month - b.month)[0];
  // 근거 한 줄은 그 달 가장 높은 분야의 이유를 먼저 (6월 돈 80이면 돈 이유) — 없으면 그 달 가장 큰 이유
  const lead = REPORT_DOMAINS.reduce((a, d) => (top.scores[d] > top.scores[a] ? d : a), 'career' as ReportDomain);
  const pos = (fs: ReportFact[]) => fs.filter(f => f.delta > 0).sort((a, b) => b.delta - a.delta);
  // 전체 칸과 같은 이유(오행 한 줄)는 분야마다 겹치니, 그 분야에만 있는 이유를 먼저 쓴다
  const common = new Set(top.facts.total.map(f => f.text));
  const own = pos(top.facts[lead]).filter(f => !common.has(f.text));
  const reason = own[0]
    ? { domain: REPORT_DOMAIN_LABEL[lead] as string, text: own[0].text }
    : (pos(FLOW_DOMAINS.flatMap(d => top.facts[d]))[0] ? { domain: '전체', text: pos(FLOW_DOMAINS.flatMap(d => top.facts[d]))[0].text } : null);
  return {
    keyword: r.keyword, phrase: r.phrase, score: r.year1.score, topPercent: topPercentOf(r.year1.score),
    tone: r.year1.tone, hourKnown: r.hourKnown,
    totals: r.months.map(m => m.scores.total),
    best: r.total.best,
    worst: r.total.worst,
    taste: { month: top.month, scores: top.scores, reason, lines: teaserLines(top, 1) },
    domainYear: REPORT_DOMAINS
      .map(d => ({ domain: d, label: REPORT_DOMAIN_LABEL[d] as string, avg: Math.round(r.months.reduce((a, m) => a + m.scores[d], 0) / r.months.length) }))
      .sort((a, b) => b.avg - a.avg),
    low: lowOf(r),
    lockedTitles: [
      { label: '열두 달', title: '달마다 일·돈·연애 점수와 그 달에 할 것' },
      { label: '일·돈·연애', title: '분야마다 가장 좋은 달과 조심할 달' },
      { label: '바뀌는 때', title: '흐름이 오르는 달과 꺾이는 달, 왜 그런지까지' },
      ...(r.decade ? [{ label: '10년 흐름', title: '지금 10년 중 2027이 어디쯤인지' }] : []),
    ],
  };
}
