/**
 * compat-plain.ts — 궁합 엔진 결과를 사주를 모르는 사람이 읽을 말로 옮긴다.
 * 엔진 label(명리 용어)은 풀이 프롬프트에 그대로 쓰이므로 건드리지 않고, 화면용 문장만 여기서 만든다.
 * 작은 회색 근거 줄(term)도 엔진 label 을 그대로 쓰지 않는다. "甲己합 → 토" 같은 규칙 문자열 대신
 * 쉬운 뜻 → (용어) 순서의 해요체 한 줄로 만든다 (docs/saju-style.md 2장).
 */
import { STEM_DATA, BRANCH_DATA, GENERATES, CONTROLS, type Sipshin, type Element } from './constants';
import type { CompatAnalysis } from './compat';

export type PlainTone = 'good' | 'mid' | 'care';
export interface PlainRow {
  key: string; label: string; text: string; tone: PlainTone; term: string;
  /** 이 항목이 총점에 보탠 점수와 만점. '연인으로' 는 따로 점수가 없고 '서로에게' 에 더해진다 */
  points?: { got: number; max: number };
  /** 점수 자리에 숫자 대신 쓰는 말 */
  pointsNote?: string;
}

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
const ui = (w: string) => (w === '나' ? '내' : `${w}의`);

/** 오행을 처음 보는 사람도 알 이름으로 */
const EL_PLAIN: Record<Element, string> = { 목: '나무', 화: '불', 토: '흙', 금: '쇠', 수: '물' };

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
  const rows = rawPlainRows(an, nameA, nameB);
  // 등급은 받은 점수에 맞춘다 — "20점 중 10점" 옆에 "잘 맞아요" 가 붙어 반타작이 왜 잘 맞느냐는 말을 들었다 (2026-12-24 사용자 비평 3차).
  // 만점의 70% 이상이면 잘 맞아요, 40% 아래면 신경 쓸 점, 그 사이는 무난해요. 부딪히는 짝(충)처럼 원래 신경 쓸 점인 줄은 그대로 둔다
  for (const r of rows) {
    if (!r.points || r.tone === 'care') continue;
    const ratio = r.points.got / r.points.max;
    r.tone = ratio >= 0.7 ? 'good' : ratio < 0.4 ? 'care' : 'mid';
  }
  return rows;
}

function rawPlainRows(an: CompatAnalysis, nameA: string, nameB: string): PlainRow[] {
  const rows: PlainRow[] = [];
  const elA = STEM_DATA[an.stems.a].element, elB = STEM_DATA[an.stems.b].element;

  // 1) 첫인상 — 일간 관계
  const st = an.stemRelation;
  let stemText: string;
  let stemTerm: string;
  const stemHead = `타고난 바탕(일간) ${an.stems.a}·${an.stems.b}`;
  if (st.type === 'combine') stemTerm = `${stemHead} · 서로 끌어당기는 짝(천간합)이에요`;
  else if (st.type === 'same') stemTerm = `${stemHead} · 둘 다 ${EL_PLAIN[elA]} 기운이에요`;
  else if (st.type === 'controls') {
    const [up, down] = CONTROLS[elA] === elB ? [elA, elB] : [elB, elA];
    stemTerm = `${stemHead} · ${ga(EL_PLAIN[up])} ${eul(EL_PLAIN[down])} 누르는 사이(상극)예요`;
  } else if (st.type === 'generates') {
    const [up, down] = GENERATES[elA] === elB ? [elA, elB] : [elB, elA];
    stemTerm = `${stemHead} · ${ga(EL_PLAIN[up])} ${eul(EL_PLAIN[down])} 키워 주는 사이(상생)예요`;
  } else stemTerm = `${stemHead} · 서로 끌지도 누르지도 않아요`;
  if (st.type === 'combine') stemText = '처음부터 서로 끌리는 조합이에요. 만나면 같이 있고 싶어지는 힘이 커요.';
  else if (st.type === 'same') stemText = '기질이 비슷해서 말이 잘 통해요. 대신 둘 다 같은 데서 고집을 부리기 쉬워요.';
  else if (st.type === 'controls') {
    const [lead, follow] = CONTROLS[elA] === elB ? [nameA, nameB] : [nameB, nameA];
    stemText = `${ga(lead)} 이끌고 ${ga(follow)} 맞춰 주는 쪽이에요. ${ga(follow)} 눌린다고 느끼지 않게 마음을 써야 해요.`;
  } else if (st.type === 'generates') {
    const [giver, taker] = GENERATES[elA] === elB ? [nameA, nameB] : [nameB, nameA];
    stemText = `${ga(giver)} ${eul(taker)} 자연스럽게 챙겨 주는 사이예요. 같이 있으면 ${ga(taker)} 힘을 얻어요.`;
  } else stemText = '첫인상에서 특별히 끌리거나 부딪히는 점은 없어요.';
  rows.push({ key: 'stem', label: '첫인상', text: stemText, tone: st.score > 0 ? 'good' : st.score < 0 ? 'care' : 'mid', term: stemTerm, points: an.parts?.stem });

  // 2) 같이 지낼 때 — 일지 관계
  const br = an.dayBranchRelation;
  const brA = BRANCH_DATA[an.dayBranches.a].element, brB = BRANCH_DATA[an.dayBranches.b].element;
  const brText =
    br.type === 'yukhap' ? '같이 지내면 편해요. 생활 리듬이 잘 맞는 조합이에요.' :
    br.type === 'samhap' ? '목표가 같을 때 손발이 잘 맞아요. 같이 무언가를 해 보면 좋아요.' :
    br.type === 'chung'  ? '생활 습관과 리듬이 자주 부딪혀요. 각자 쉬는 시간과 공간을 정해 두면 훨씬 나아요.' :
    brA === brB           ? '생활 방식이 비슷해서 크게 부딪히지 않아요.' :
                            '생활 리듬은 크게 맞지도, 부딪히지도 않아요.';
  const brHead = `속마음 자리(일지) ${an.dayBranches.a}·${an.dayBranches.b}`;
  const brTerm =
    br.type === 'yukhap' ? `${brHead} · 둘이 꼭 맞물리는 짝(육합)이에요` :
    br.type === 'samhap' ? `${brHead} · 같은 방향으로 힘을 모으는 짝(삼합)이에요` :
    br.type === 'chung'  ? `${brHead} · 정면으로 부딪히는 짝(충)이에요` :
    brA === brB           ? `${brHead} · 둘 다 ${EL_PLAIN[brA]} 기운이에요` :
                            `${brHead} · 맞물리지도 부딪히지도 않아요`;
  rows.push({ key: 'branch', label: '같이 지낼 때', text: brText, tone: br.type === 'chung' ? 'care' : br.score >= 3 ? 'good' : 'mid', term: brTerm, points: an.parts?.branch });

  // 3) 서로에게 — 십신 역학
  const sd = an.sipshinDynamic;
  rows.push({
    key: 'sipshin', label: '서로에게', points: an.parts?.sipshin,
    text: `${eunNeun(ege(nameA))} ${ga(nameB)} ${SIPSHIN_PLAIN[sd.theyToMe]}, ${eunNeun(ege(nameB))} ${ga(nameA)} ${SIPSHIN_PLAIN[sd.meToThem]}이에요.`,
    tone: sd.score >= 2 ? 'good' : sd.score < 0 ? 'care' : 'mid',
    term: `서로에게 어떤 사람인지(십신) · ${eunNeun(ege(nameA))} ${sd.theyToMe}, ${eunNeun(ege(nameB))} ${sd.meToThem}${josa(sd.meToThem, '이에요', '예요')}`,
  });

  // 4) 서로 채워 주는 것 — 오행 보완
  const m = an.elementComplement.mutual;
  rows.push({
    key: 'element', label: '채워 주는 것', points: an.parts?.element,
    text: m >= 0.6 ? '서로 부족한 면을 잘 채워 줘요. 같이 있으면 둘 다 균형이 잡혀요.'
        : m >= 0.3 ? '어느 정도 서로 부족한 면을 채워 줘요.'
        : '성향이 비슷한 편이라, 채워 주기보다는 공감해 주는 사이예요.',
    tone: m >= 0.6 ? 'good' : m >= 0.3 ? 'mid' : 'mid',
    term: m >= 0.6 ? '나무·불·흙·쇠·물 다섯 기운(오행)에서 모자란 쪽을 서로 많이 채워요'
        : m >= 0.3 ? '나무·불·흙·쇠·물 다섯 기운(오행)에서 모자란 쪽을 조금 채워요'
        : '나무·불·흙·쇠·물 다섯 기운(오행)이 서로 비슷하게 있어요',
  });

  // 5) 연인일 때만 — 배우자성
  const sp = an.spouseStar;
  if (sp && (sp.aSeesSpouse || sp.bSeesSpouse || sp.aSpouseInPartnerBranch || sp.bSpouseInPartnerBranch)) {
    const both = (sp.aSeesSpouse || sp.aSpouseInPartnerBranch) && (sp.bSeesSpouse || sp.bSpouseInPartnerBranch);
    const who = both ? '서로가 서로를' : (sp.aSeesSpouse || sp.aSpouseInPartnerBranch) ? `${ga(nameA)} ${eul(nameB)}` : `${ga(nameB)} ${eul(nameA)}`;
    const parts: string[] = [];
    if (sp.aSeesSpouse && sp.bSeesSpouse) parts.push('서로가 서로에게 짝을 뜻하는 기운(배우자성)이에요');
    else if (sp.aSeesSpouse) parts.push(`${ga(nameB)} ${ege(nameA)} 짝을 뜻하는 기운(배우자성)이에요`);
    else if (sp.bSeesSpouse) parts.push(`${ga(nameA)} ${ege(nameB)} 짝을 뜻하는 기운(배우자성)이에요`);
    if (sp.aSpouseInPartnerBranch || sp.bSpouseInPartnerBranch) {
      const whose = sp.aSpouseInPartnerBranch && sp.bSpouseInPartnerBranch ? '서로의' : sp.aSpouseInPartnerBranch ? ui(nameB) : ui(nameA);
      parts.push(parts.length ? `${whose} 일지에도 그 기운이 있어요` : `${whose} 일지에 상대의 짝을 뜻하는 기운(배우자성)이 있어요`);
    }
    rows.push({ key: 'spouse', label: '연인으로', text: `${who} 오래 함께할 사람으로 느끼기 쉬운 조합이에요.`, tone: 'good', term: parts.join(' · '), ...(an.parts ? { pointsNote: '서로에게 점수에 더했어요' } : {}) });
  }
  return rows;
}
