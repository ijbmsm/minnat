/**
 * compat-plain.ts — 궁합 엔진 결과를 사주를 모르는 사람이 읽을 말로 옮긴다.
 * 엔진 label(명리 용어)은 풀이 프롬프트에 그대로 쓰이므로 건드리지 않고, 화면용 문장만 여기서 만든다.
 */
import { STEM_DATA, BRANCH_DATA, GENERATES, CONTROLS, type Sipshin } from './constants';
import type { CompatAnalysis } from './compat';

export type PlainTone = 'good' | 'mid' | 'care';
export interface PlainRow { key: string; label: string; text: string; tone: PlainTone; term: string }

/** 마지막 글자에 받침이 있으면 a, 없으면 b (한글이 아니면 b) */
export function josa(word: string, withBatchim: string, without: string): string {
  const c = word.charCodeAt(word.length - 1);
  if (c >= 0xac00 && c <= 0xd7a3) return (c - 0xac00) % 28 ? withBatchim : without;
  return without;
}
const ga = (w: string) => (w === '나' ? '내가' : `${w}${josa(w, '이', '가')}`);
const eunNeun = (w: string) => `${w}${josa(w, '은', '는')}`;
const ege = (w: string) => `${w}에게`;
const eul = (w: string) => `${w}${josa(w, '을', '를')}`;

/** 상대 일간이 나에게 어떤 사람으로 느껴지는지 (십신 → 쉬운 말) */
const SIPSHIN_PLAIN: Record<Sipshin, string> = {
  비견: '친구처럼 대등한 사람',
  겁재: '경쟁심을 건드리는 사람',
  식신: '편하게 챙겨 주고 싶은 사람',
  상관: '말은 잘 통하지만 자꾸 지적하고 싶어지는 사람',
  편재: '같이 일을 벌이고 싶은 사람',
  정재: '아끼고 책임지고 싶은 사람',
  편관: '긴장되지만 끌리는 사람',
  정관: '믿고 따르게 되는 사람',
  편인: '생각을 넓혀 주는 사람',
  정인: '기대고 싶은 사람',
};

export function compatPlainRows(an: CompatAnalysis, nameA = 'A', nameB = 'B'): PlainRow[] {
  const rows: PlainRow[] = [];
  const elA = STEM_DATA[an.stems.a].element, elB = STEM_DATA[an.stems.b].element;

  // 1) 첫인상 — 일간 관계
  const st = an.stemRelation;
  let stemText: string;
  if (st.type === 'combine') stemText = '처음부터 서로 끌리는 조합이에요. 만나면 같이 있고 싶어지는 힘이 커요.';
  else if (st.type === 'same') stemText = '기질이 비슷해서 말이 잘 통해요. 대신 둘 다 같은 데서 고집을 부리기 쉬워요.';
  else if (st.type === 'controls') {
    const [lead, follow] = CONTROLS[elA] === elB ? [nameA, nameB] : [nameB, nameA];
    stemText = `${ga(lead)} 이끌고 ${ga(follow)} 맞춰 주는 쪽이에요. ${ga(follow)} 눌린다고 느끼지 않게 마음을 써야 해요.`;
  } else if (st.type === 'generates') {
    const [giver, taker] = GENERATES[elA] === elB ? [nameA, nameB] : [nameB, nameA];
    stemText = `${ga(giver)} ${eul(taker)} 자연스럽게 챙겨 주는 사이예요. 같이 있으면 ${ga(taker)} 힘을 얻어요.`;
  } else stemText = '첫인상에서 특별히 끌리거나 부딪히는 점은 없어요.';
  rows.push({ key: 'stem', label: '첫인상', text: stemText, tone: st.score > 0 ? 'good' : st.score < 0 ? 'care' : 'mid', term: `일간 ${an.stems.a}·${an.stems.b} · ${st.label}` });

  // 2) 같이 지낼 때 — 일지 관계
  const br = an.dayBranchRelation;
  const brA = BRANCH_DATA[an.dayBranches.a].element, brB = BRANCH_DATA[an.dayBranches.b].element;
  const brText =
    br.type === 'yukhap' ? '같이 지내면 편해요. 생활 리듬이 잘 맞는 조합이에요.' :
    br.type === 'samhap' ? '목표가 같을 때 손발이 잘 맞아요. 같이 무언가를 해 보면 좋아요.' :
    br.type === 'chung'  ? '생활 습관과 리듬이 자주 부딪혀요. 각자 쉬는 시간과 공간을 정해 두면 훨씬 나아요.' :
    brA === brB           ? '생활 방식이 비슷해서 크게 부딪히지 않아요.' :
                            '생활 리듬은 크게 맞지도, 부딪히지도 않아요.';
  rows.push({ key: 'branch', label: '같이 지낼 때', text: brText, tone: br.type === 'chung' ? 'care' : br.score >= 3 ? 'good' : 'mid', term: `일지 ${an.dayBranches.a}·${an.dayBranches.b} · ${br.label}` });

  // 3) 서로에게 — 십신 역학
  const sd = an.sipshinDynamic;
  rows.push({
    key: 'sipshin', label: '서로에게',
    text: `${eunNeun(ege(nameA))} ${ga(nameB)} ${SIPSHIN_PLAIN[sd.theyToMe]}, ${eunNeun(ege(nameB))} ${ga(nameA)} ${SIPSHIN_PLAIN[sd.meToThem]}이에요.`,
    tone: sd.score >= 2 ? 'good' : sd.score < 0 ? 'care' : 'mid',
    term: `십신 ${sd.label}`,
  });

  // 4) 서로 채워 주는 것 — 오행 보완
  const m = an.elementComplement.mutual;
  rows.push({
    key: 'element', label: '채워 주는 것',
    text: m >= 0.6 ? '서로 부족한 면을 잘 채워 줘요. 같이 있으면 둘 다 균형이 잡혀요.'
        : m >= 0.3 ? '어느 정도 서로 부족한 면을 채워 줘요.'
        : '성향이 비슷한 편이라, 채워 주기보다는 공감해 주는 사이예요.',
    tone: m >= 0.6 ? 'good' : m >= 0.3 ? 'mid' : 'mid',
    term: `오행 보완 · ${an.elementComplement.label}`,
  });

  // 5) 연인일 때만 — 배우자성
  const sp = an.spouseStar;
  if (sp && (sp.aSeesSpouse || sp.bSeesSpouse || sp.aSpouseInPartnerBranch || sp.bSpouseInPartnerBranch)) {
    const both = (sp.aSeesSpouse || sp.aSpouseInPartnerBranch) && (sp.bSeesSpouse || sp.bSpouseInPartnerBranch);
    const who = both ? '서로가 서로를' : (sp.aSeesSpouse || sp.aSpouseInPartnerBranch) ? `${ga(nameA)} ${eul(nameB)}` : `${ga(nameB)} ${eul(nameA)}`;
    rows.push({ key: 'spouse', label: '연인으로', text: `${who} 오래 함께할 사람으로 느끼기 쉬운 조합이에요.`, tone: 'good', term: sp.label });
  }
  return rows;
}
