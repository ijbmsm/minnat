/**
 * 근거 배정 — 편마다 어느 사실을 근거로 쓸지 계산으로 먼저 정한다. 순수 함수, AI 없음.
 *
 * 왜 (2026-12-24 사용자 비평 3차, 44세 역할): "근거 문장이 거의 다 같다. 물이 없다, 배움이 많다, 월급 글자가 없다 —
 * 이 셋으로 종합·연애·직업 스물한 편을 거의 다 돌린다. 중간부터는 근거를 안 펴 봤다."
 *   지시문에 "근거는 섹션마다 달라야 한다" 고 적어도, 편마다 무엇을 쓸지 정해 주지 않으면 AI 는 가장 눈에 띄는 사실 셋으로 돌아간다.
 *   그래서 쓰기 전에 계획을 세운다: 이 사주에서 근거가 될 사실을 죄다 뽑고(후보), 편의 주제에 맞는 것을 한두 개씩 나눠 준다(배정).
 *   한 사실은 풀이 하나에 두 번까지만 쓰인다. 같은 사주면 언제 풀어도 같은 배정이다.
 *
 * 문장은 AI 에 넘기는 재료다 (화면 말투 검사 밖). 용어는 "쉬운 이름(용어)" 모양 — 근거 칸의 용어 규칙과 같다.
 * 바꾸면 FACTSHEET_VERSION 을 올린다.
 */
import type { BodyStrength } from './advanced';
import type { Branch, Element, Sipshin, Stem } from './constants';
import { SINSAL_PLAIN, uniqueSinsal } from './plain-flow';
import { SIPSHIN_GLOSS } from './writing-standard';

/** 근거가 말하는 주제 — 편이 원하는 주제와 맞춰 고른다 */
export type EvidenceTopic =
  | 'self'      // 타고난 바탕·성격
  | 'balance'   // 넘치고 모자란 기운
  | 'strength'  // 잘 쓰는 힘
  | 'lack'      // 없는 힘
  | 'people'    // 사람 사이
  | 'partner'   // 짝·속마음 자리
  | 'work'      // 일하는 자리
  | 'money'     // 돈
  | 'decade'    // 지금 10년
  | 'year'      // 그해 들어오는 기운
  | 'remedy';   // 균형을 잡아 주는 기운

export interface Evidence { id: string; topics: EvidenceTopic[]; text: string }

/** 구조적으로 SajuFactSheet 와 같은 필드 — 순환 import 를 피하려고 풀어 쓴다 */
export interface EvidenceInput {
  dayMaster: { stem: Stem; element: Element; image: string };
  pillars: Array<{ palace: '년' | '월' | '일' | '시'; stem: Stem; branch: Branch; sipshinStem: Sipshin | null; sipshinBranch: Sipshin; branchElement: Element }>;
  elements: Record<Element, number>;
  tenGodCounts: Partial<Record<Sipshin, number>>;
  bodyStrength: BodyStrength;
  advanced: { yongSin: { yongsin: Element | null; gisin?: Element | null }; geokGuk: { name: string } };
  sinsal: Array<{ name: string; desc: string; branches: Branch[] }>;
  /** 지금 지나는 10년의 윗글자 십신 */
  currentDaeun?: { sipshinStem: Sipshin; startYear: number } | null;
  /** 풀이가 다루는 해에 들어오는 십신 (윗글자·아랫글자) */
  yearAhead?: { year: number; sipshinStem: Sipshin; sipshinBranch: Sipshin } | null;
  sex: 'male' | 'female';
}

const EL: Record<Element, string> = { 목: '나무', 화: '불', 토: '흙', 금: '쇠', 수: '물' };
const SEASON: Record<Element, string> = { 목: '봄', 화: '여름', 토: '환절기', 금: '가을', 수: '겨울' };
const GROUPS: { name: string; plain: string; of: Sipshin[]; topics: EvidenceTopic[] }[] = [
  { name: '비겁', plain: '편들어 주는 동료', of: ['비견', '겁재'], topics: ['people', 'self'] },
  { name: '식상', plain: '내가 내놓는 말·재주', of: ['식신', '상관'], topics: ['strength', 'work'] },
  { name: '재성', plain: '돈과 내가 다루는 것', of: ['편재', '정재'], topics: ['money'] },
  { name: '관성', plain: '나를 다스리는 규칙·책임', of: ['편관', '정관'], topics: ['work', 'people'] },
  { name: '인성', plain: '나를 받쳐 주는 힘', of: ['편인', '정인'], topics: ['self', 'strength'] },
];
const TOPIC_OF: Record<Sipshin, EvidenceTopic[]> = {
  비견: ['people', 'self'], 겁재: ['people', 'money'], 식신: ['strength', 'work'], 상관: ['strength', 'people'],
  편재: ['money'], 정재: ['money'], 편관: ['work', 'people'], 정관: ['work', 'people'], 편인: ['self', 'strength'], 정인: ['self', 'strength'],
};
const g = (s: Sipshin) => `${SIPSHIN_GLOSS[s]}(${s})`;

/** 이 사주에서 근거가 될 사실을 전부 뽑는다. 순서는 늘 같다 */
export function evidencePool(f: EvidenceInput): Evidence[] {
  const out: Evidence[] = [];
  const n = (s: Sipshin) => f.tenGodCounts[s] ?? 0;
  const pillar = (p: '년' | '월' | '일' | '시') => f.pillars.find(x => x.palace === p);

  // 타고난 바탕
  out.push({ id: 'self.image', topics: ['self'], text: `타고난 바탕이 ${f.dayMaster.image}${EL[f.dayMaster.element] ? ` 같은 ${EL[f.dayMaster.element]} 기운` : ''}이다` });
  const month = pillar('월');
  if (month) out.push({ id: 'self.season', topics: ['self', 'balance'], text: `${SEASON[month.branchElement]}에 태어나 ${EL[month.branchElement]} 기운이 밴 바탕이다` });
  out.push({ id: 'self.body', topics: ['self', 'balance'], text: f.bodyStrength === 'strong' ? '내 힘이 센 편(신강)이라 쓰고 내보낼 때 풀린다' : f.bodyStrength === 'weak' ? '내 힘이 약한 편(신약)이라 채우고 도움받을 때 풀린다' : '내 힘이 어느 쪽으로도 크게 기울지 않았다(중화)' });

  // 다섯 기운
  const els = (Object.keys(f.elements) as Element[]);
  const most = els.reduce((a, b) => (f.elements[b] > f.elements[a] ? b : a));
  out.push({ id: 'el.most', topics: ['balance'], text: `겉으로 드러난 글자에 ${EL[most]} 기운이 가장 많다` });
  for (const e of els.filter(x => f.elements[x] === 0)) out.push({ id: `el.none.${e}`, topics: ['balance', 'lack'], text: `겉으로 드러난 글자에 ${EL[e]} 기운이 없다` });

  // 십신 — 가장 많은 것, 하나뿐인 것, 묶음째 없는 것
  const counted = (Object.keys(SIPSHIN_GLOSS) as Sipshin[]).map(s => ({ s, c: n(s) })).filter(x => x.c > 0).sort((a, b) => b.c - a.c);
  if (counted[0] && counted[0].c >= 2) out.push({ id: `tg.most.${counted[0].s}`, topics: ['strength', ...TOPIC_OF[counted[0].s]], text: `여덟 글자 가운데 가장 많은 힘: ${g(counted[0].s)}` });
  for (const x of counted.filter(x => x.c === 1)) out.push({ id: `tg.one.${x.s}`, topics: TOPIC_OF[x.s], text: `하나 있는 힘: ${g(x.s)}` });
  for (const grp of GROUPS) {
    if (grp.of.every(s => n(s) === 0)) out.push({ id: `tg.none.${grp.name}`, topics: ['lack', ...grp.topics], text: `겉에 없는 힘: ${grp.plain}(${grp.name})` });
  }

  // 자리 — 속마음 자리(일지), 일하는 자리(월지)
  const day = pillar('일');
  if (day) out.push({ id: 'seat.day', topics: ['partner', 'people', 'self'], text: `속마음 자리(일지)에 놓인 힘: ${g(day.sipshinBranch)}` });
  if (month) out.push({ id: 'seat.month', topics: ['work'], text: `일하는 자리(월지)에 놓인 힘: ${g(month.sipshinBranch)}` });
  const spouse = f.sex === 'female' ? n('정관') + n('편관') : n('정재') + n('편재');
  out.push({ id: 'partner.star', topics: ['partner'], text: spouse ? '짝을 뜻하는 글자가 겉에 있다' : '짝을 뜻하는 글자가 겉에 없어, 운에서 들어올 때 인연이 열린다' });

  // 신살 — 쉬운 한 줄이 있는 것만
  for (const sn of uniqueSinsal(f.sinsal).slice(0, 4)) {
    const plain = SINSAL_PLAIN[sn.name];
    if (plain) out.push({ id: `sinsal.${sn.name}`, topics: /도화|홍염/.test(sn.name) ? ['partner', 'people'] : /역마/.test(sn.name) ? ['work'] : /귀인/.test(sn.name) ? ['people'] : ['strength', 'self'], text: `${sn.name}: ${plain}` });
  }

  // 균형을 잡아 주는 기운
  const y = f.advanced.yongSin;
  if (y.yongsin) out.push({ id: 'yong', topics: ['remedy', 'balance'], text: `균형을 잡아 주는 기운(용신): ${EL[y.yongsin]}` });
  if (y.gisin) out.push({ id: 'gisin', topics: ['remedy', 'lack'], text: `넘치면 흐름을 막는 기운(기신): ${EL[y.gisin]}` });

  // 운 — 지금 10년, 다루는 해
  if (f.currentDaeun) out.push({ id: 'decade', topics: ['decade'], text: `지금 10년에 들어와 있는 힘: ${g(f.currentDaeun.sipshinStem)}` });
  if (f.yearAhead) out.push({ id: 'year', topics: ['year'], text: `${f.yearAhead.year}년에 들어오는 힘: ${g(f.yearAhead.sipshinStem)}${f.yearAhead.sipshinBranch !== f.yearAhead.sipshinStem ? `, ${g(f.yearAhead.sipshinBranch)}` : ''}` });
  return out;
}

/** 편이 근거로 삼고 싶은 주제 (앞에 적은 것을 먼저 찾는다). 여기 없는 편은 배정하지 않는다 */
export const EVIDENCE_WANT: Record<string, EvidenceTopic[]> = {
  // 종합
  총평: ['self', 'balance'], 기질: ['self', 'partner'], 오행: ['balance', 'remedy'], 강점: ['strength'], 약점: ['lack', 'balance'],
  관계: ['people', 'partner'], '일과 돈': ['money', 'work'], '한 해': ['year'], '인생 흐름': ['decade'], 처방: ['remedy'],
  // 연애
  민낯: ['partner', 'self'], 인연: ['partner', 'people'], '피할 유형': ['lack', 'remedy'], 무기: ['strength', 'people'],
  // 직업
  직업: ['work', 'strength'], '직장 vs 사업': ['work', 'money'], 재물: ['money'], 환경: ['remedy', 'balance'],
};
/** 시기를 다루는 편은 운 흐름 블록이 근거다 — 원국 사실을 따로 배정하지 않는다 */
const TIMING_LABELS = new Set(['타이밍']);

export const EVIDENCE_MAX_USE = 2;
const PER_SECTION = 2;

/**
 * 편마다 근거를 한두 개 배정한다. 한 사실은 풀이 하나에 EVIDENCE_MAX_USE 번까지.
 * 주제가 맞는 것 중 아직 덜 쓰인 것을 먼저 고른다 (같으면 후보 순서). 맞는 것이 없으면 그 편은 비워 둔다 — 억지로 채우지 않는다.
 */
export function assignEvidence(pool: Evidence[], labels: string[]): Record<string, Evidence[]> {
  const used = new Map<string, number>();
  const out: Record<string, Evidence[]> = {};
  for (const label of labels) {
    if (TIMING_LABELS.has(label)) continue;
    const want = EVIDENCE_WANT[label];
    if (!want) continue;
    const picked: Evidence[] = [];
    for (const topic of want) {
      const cands = pool
        .filter(e => e.topics.includes(topic) && !picked.includes(e) && (used.get(e.id) ?? 0) < EVIDENCE_MAX_USE)
        .sort((a, b) => (used.get(a.id) ?? 0) - (used.get(b.id) ?? 0));
      if (cands[0]) picked.push(cands[0]);
      if (picked.length >= PER_SECTION) break;
    }
    // 주제 하나에서만 찾았으면 같은 주제에서 하나 더
    if (picked.length < PER_SECTION) {
      const more = pool.find(e => want.some(t => e.topics.includes(t)) && !picked.includes(e) && (used.get(e.id) ?? 0) < EVIDENCE_MAX_USE);
      if (more) picked.push(more);
    }
    for (const e of picked) used.set(e.id, (used.get(e.id) ?? 0) + 1);
    if (picked.length) out[label] = picked;
  }
  return out;
}

/** 지시문에 넣는 한 덩어리 — 배정이 하나도 없으면 빈 문자열 */
export function evidenceBlock(pool: Evidence[], labels: string[]): string {
  const plan = assignEvidence(pool, labels);
  const lines = labels.filter(l => plan[l]).map(l => `  ${l}: ${plan[l].map(e => e.text).join(' / ')}`);
  if (!lines.length) return '';
  return [
    '[근거 배정 — 섹션의 근거 문단은 그 섹션에 배정된 사실로 써. 계산으로 미리 나눠 둔 것이다]',
    ...lines,
    '  배정된 사실을 쉬운 말로 풀고, 그 사실이 결론의 어느 대목으로 이어지는지를 붙여 써 (사실만 늘어놓지 마). 다른 섹션에 배정된 사실을 끌어와 근거로 삼지 마 — 같은 근거가 여러 섹션에 되풀이되면 읽는 사람이 근거를 안 펴 보게 된다.',
    '  여기 없는 섹션(시기를 다루는 섹션)은 [운 흐름]·[정해진 시기]가 근거다.',
  ].join('\n');
}
