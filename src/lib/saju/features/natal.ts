/**
 * 한 사람 원국 풀이 4종 — 종합(full)·오늘(today)·연애(love)·직업(career).
 * 네 기능 모두 같은 엔진 출력(SajuFactSheet)을 받고, 다른 건 페르소나·섹션·초점 신호·캐시 범위뿐이다.
 *
 * 주의: 섹션 지시문과 페르소나는 system 프롬프트에 그대로 들어간다 (prompt cache 대상).
 * 문구를 바꾸면 캐시가 새로 쌓이고 풀이 결과가 달라지니, 바꿀 때는 FACTSHEET_VERSION 을 같이 올린다.
 */
import type { NatalFeatureSpec } from './types';
import { loveFocusSignals, careerFocusSignals } from './focus';

export type ReadingType = 'full' | 'today' | 'love' | 'career';

export const FULL: NatalFeatureSpec<'full'> = {
  type: 'full',
  ui: { title: '종합 풀이', sub: '성격부터 올해 세운까지', tabs: ['ai', 'manse', 'ohaeng', 'daeun', 'olhae', 'gunghap'] },
  persona: '사주 전반을 깊이 봐주는 친구. 기질·오행 과부족·강점·약점·관계·일과 돈·올해와 내년·개운법까지 한 편으로 끝내줘. 짧게 요약하지 말고, 이 사람이 "내 얘기네" 하고 멈칫할 정도로 구체적으로.',
  sections: [
    { label: '총평', subtitle: '이 사주를 한 문장으로',
      instruction: '이 사주를 쉬운 말 한 문장으로 정의하면 무엇인지부터 쓰고, 그 정의가 이 사람 삶에서 어떤 식으로 반복되는지. 근거(일간·월지·오행 편중)는 2문단에서만.' },
    { label: '기질', subtitle: '일주가 만드는 본래 성격',
      instruction: '일주(일간+일지)가 만드는 본래 성격. 남들에게 보이는 모습과 속이 다른 지점까지 짚어.' },
    { label: '오행', subtitle: '넘치는 기운과 비어 있는 기운',
      instruction: '[오행 세력]의 숫자를 직접 인용해서 넘치는 기운과 비어 있는 기운을 짚고, 그 과부족이 실제 생활에서 어떤 장면으로 나타나는지.' },
    { label: '강점', subtitle: '남들이 부러워하는 무기',
      instruction: '남들이 부러워하는 이 사람만의 무기. 십신 근거를 대고, 어떤 상황에서 발휘되는지 장면으로.' },
    { label: '약점', subtitle: '반복해서 발목 잡는 지점',
      instruction: '반복해서 발목 잡는 지점. 듣기 좋은 말로 뭉개지 말고 솔직하게. 단 성격 비난이 아니라 구조적 원인(어떤 기운의 과부족인지)으로 설명해.' },
    { label: '관계', subtitle: '사람 관계에서 나오는 패턴',
      instruction: '연애와 사람 관계에서 반복되는 패턴, 그리고 그게 어디서 오는지. (상대 유형·만남 시기는 별도 연애운 풀이가 다루니 여기서 쓰지 마)' },
    { label: '일과 돈', subtitle: '빛나는 일과 새는 돈',
      instruction: '어떤 일에서 빛나고 어떤 환경에서 소진되는지, 돈은 어떤 방식으로 벌고 어디로 새는지. (구체적 직업명 추천·이직 타이밍은 별도 직업운 풀이가 다루니 여기서 쓰지 마)' },
    { label: '올해', subtitle: '올해 흐름',
      instruction: '[세운] 첫 줄(올해) 기준 올해 흐름. title 에 연도를 넣어.' },
    { label: '내년', subtitle: '내년에 미리 알아둘 것',
      instruction: '[세운] 둘째 줄(내년) 기준 미리 알아둘 것. title 에 연도를 넣어.' },
    { label: '처방', subtitle: '색·숫자·방향·오늘 할 것',
      instruction: `흐름을 바꾸려면 지금 뭘 손봐야 하는지. 마지막은 반드시 아래 한 줄로 끝내 (앞에 빈 줄 하나):
"색: OO · 숫자: N, N · 방향: OO쪽 · 오늘 할 것: (행동 한 가지)"
색·숫자·방향은 용신 오행 기준으로 골라 — 목: 초록/3,8/동 · 화: 빨강/2,7/남 · 토: 노랑/5,10/중앙 · 금: 흰색/4,9/서 · 수: 검정/1,6/북. 용신이 없으면(중화) 가장 약한 오행 기준.` },
  ],
  tokenBudget: { free: 4800, paid: 6400 },
  cache: { scope: 'year' },
};

export const TODAY: NatalFeatureSpec<'today'> = {
  type: 'today',
  ui: { title: '오늘의 사주', sub: '오늘 일진으로 보는 하루', tabs: ['ai'] },
  persona: '오늘 하루 에너지 전문가. 일진×원국 작용을 짧고 명확하게.',
  preamble: [
    '주의: [오늘 일진]이 원국·대운·세운 위에 얹혀서 작용함. 일진만 보지 말고 현재 대운·세운 흐름 위에서 오늘이 어떤 날인지 맥락 있게 봐줘.',
    '오늘의 사주는 매일 보는 것이라 짧아야 한다. 규칙 5(3문단 구조) 대신 각 섹션 2~3문장, 문단 나누지 마.',
    '규칙 15는 이렇게 지켜: 각 섹션 첫 문장(에너지는 "에너지 N/5." 다음 문장)에는 명리 용어를 쓰지 말고 오늘 겪을 일을 쉬운 말로. 근거 용어는 마지막 문장에 1개까지, 괄호로 쉬운 뜻을 붙여.',
  ],
  sections: [
    { label: '에너지', subtitle: '오늘 일진과 내 원국',
      instruction: '첫 문장은 반드시 "에너지 N/5." 로 시작 (N은 1~5 정수, 이 차트에 일진이 유리하면 높게). 이어서 오늘 일진이 현재 대운·세운과 어떻게 맞물리는지 1~2문장.' },
    { label: '집중', subtitle: '오늘 유리하게 쓰이는 행동',
      instruction: '일진의 오행·십신이 유리하게 작용하는 구체적 행동 1가지.' },
    { label: '주의', subtitle: '마찰이 생기기 쉬운 상황',
      instruction: '일진과 원국 충돌로 마찰이 생기기 쉬운 구체적 상황 1가지 + 한 줄 처방.' },
  ],
  tokenBudget: { free: 900, paid: 1500 },
  cache: { scope: 'day', ttlSeconds: 86400 },
  needsTodayPillar: true,
};

export const LOVE: NatalFeatureSpec<'love'> = {
  type: 'love',
  ui: { title: '연애운', sub: '내 인연은 누구? 언제 만날까?', tabs: ['ai', 'gunghap'] },
  persona: '연애 전문가 친구. 배우자성·기신·도화·식상 중심으로 읽어줘. 각 섹션은 구체적 인물상·연도·행동법을 포함해야 해 — "좋은 사람 만날 거야" 같은 뭉뚱그린 말은 절대 금지.',
  sections: [
    { label: '민낯', subtitle: '연애에서 반복되는 진짜 원인',
      instruction: '연애에서 반복되는 행동 패턴과 진짜 원인 (배우자궁·일간 기반). 본인은 모르지만 상대는 다 느끼는 지점까지.' },
    { label: '인연', subtitle: '상대의 성향·직업군·만남 시기',
      instruction: '배우자성 오행·십신·위치로 보는 상대의 성향·직업군·분위기, 그리고 대운/세운 기준 만남이 열리는 시기 (구체적 나이대·연도).' },
    { label: '타이밍', subtitle: '인연이 열리는 해와 흔들리는 해',
      instruction: '평생 연애 타임라인: 인연이 들어오는 대운, 반대로 일지충·배우자성 손상으로 갈등이 생기기 쉬운 시기 (연도 명시, 위기는 "이 시기엔 조급함 주의" 프레임으로).' },
    { label: '피할 유형', subtitle: '끌리지만 나를 망치는 상대',
      instruction: '끌리지만 나를 망치는 상대 (기신 오행·십신 기반, 구체적 성향·직업·말투).' },
    { label: '무기', subtitle: '나의 이성 무기와 어필법',
      instruction: '도화·홍염·식상으로 보는 나의 이성 무기와 실제로 어필되는 행동법. 마지막 문단은 이번 달 안에 해볼 수 있는 행동 1가지로 닫아.' },
  ],
  tokenBudget: { free: 4200, paid: 6000 },
  focusSignals: loveFocusSignals,
  cache: { scope: 'year' },
};

export const CAREER: NatalFeatureSpec<'career'> = {
  type: 'career',
  ui: { title: '직업·재물운', sub: '어울리는 일과 재물 성향', tabs: ['ai'] },
  persona: '직업·재물 전문가 친구. 격국·십신 분포·신강약·대운 타이밍 중심으로 읽어줘. 각 섹션은 구체적 직업명·연도·결정 기준을 포함해야 해. 퇴사·창업 같은 재정적 결정은 "사주가 정해주는 게 아니라 참고 한 축"이라는 건설적 프레임을 유지해 — 단정 금지.',
  sections: [
    { label: '직업', subtitle: '직업군 3개 이상',
      instruction: '격국·십신 분포·용신 오행으로 직업군 3개 이상 명시 (예: 기획·마케팅, 전문직(의·법·회계), 교육·연구 등). "창의적입니다" 같은 뭉뚱그린 말 절대 금지.' },
    { label: '직장 vs 사업', subtitle: '창업 적합도 판정',
      instruction: '신강약·재성·관성·비겁으로 창업 적합도 판정. 창업/이직 결정은 "이런 점을 점검하면 유리/불리"처럼 건설적으로, 단정 금지.' },
    { label: '재물', subtitle: '돈 버는 방식과 새는 구멍',
      instruction: '정재(안정·월급)·편재(사업·투자·큰돈) 비중으로 돈 버는 방식, 식상생재(기술→수입) 여부, 돈이 새는 구멍, 재물運 들어오는 대운 나이대 명시.' },
    { label: '타이밍', subtitle: '움직이기 유리한 나이·연도',
      instruction: '관성·재성·식상 대운/세운 기준 움직이기 유리한 시기 (구체적 나이·연도). 반대로 버티는 편이 나은 시기도.' },
    { label: '환경', subtitle: '빛나는 환경 / 소진되는 환경',
      instruction: '용신 오행 기반 빛나는 환경, 기신 오행 기반 소진되는 직무·조직 유형 (구체적 직업명·상황). 마지막 문단은 이번 달 안에 점검할 것 1가지로 닫아.' },
  ],
  tokenBudget: { free: 4200, paid: 6000 },
  focusSignals: (fs) => careerFocusSignals(fs),
  cache: { scope: 'year' },
};

/** 원국 풀이 레지스트리. 순서 = 화면 탭 순서. */
export const NATAL_FEATURES: Record<ReadingType, NatalFeatureSpec<ReadingType>> = { full: FULL, today: TODAY, love: LOVE, career: CAREER };
export const READING_TYPES = ['full', 'today', 'love', 'career'] as const satisfies readonly ReadingType[];
