/**
 * 한 사람 원국 풀이 4종 — 종합(full)·오늘(today)·연애(love)·직업(career).
 * 네 기능 모두 같은 엔진 출력(SajuFactSheet)을 받고, 다른 건 페르소나·섹션·초점 신호·캐시 범위뿐이다.
 *
 * 주의: 섹션 지시문과 페르소나는 system 프롬프트에 그대로 들어간다 (prompt cache 대상).
 * 문구를 바꾸면 캐시가 새로 쌓이고 풀이 결과가 달라지니, 바꿀 때는 FACTSHEET_VERSION 을 같이 올린다.
 * 말투·문단 구조는 섹션마다 따로 쓰지 말고 voice.ts 한 곳에서 고친다 (모든 풀이가 같이 쓴다).
 */
import type { NatalFeatureSpec } from './types';
import { RICH_BODY_RULE, closingInstruction } from '../voice';
import { CLOSING_LABEL } from '../writing-standard';
import { loveFocusSignals, careerFocusSignals } from './focus';

export type ReadingType = 'full' | 'today' | 'love' | 'career';

export const FULL: NatalFeatureSpec<'full'> = {
  type: 'full',
  ui: { title: '종합 풀이', sub: '성격부터 올해 세운까지', tabs: ['ai', 'flow', 'manse', 'ohaeng', 'daeun', 'olhae', 'gunghap'] },
  persona: '사주 전반을 깊이 봐 주는 상담사. 기질·오행 과부족·강점·약점·관계·일과 돈·올해와 내년·인생의 큰 흐름·개운법까지 한 편으로 끝내줘. 짧게 요약하지 말고, 이 사람이 "내 얘기네" 하고 멈칫할 정도로 구체적으로.',
  sections: [
    { label: '총평', subtitle: '이 사주를 한 문장으로',
      instruction: '이 사람을 쉬운 말 한 문장으로 정의하고, 그게 삶에서 어떤 장면으로 반복되는지. 근거(타고난 기운·태어난 계절·넘치거나 빈 기운)는 2문단에서 쉬운 말로.' },
    { label: '기질', subtitle: '일주가 만드는 본래 성격',
      instruction: '타고난 본래 성격(일주 기준). 남들에게 보이는 모습과 속마음이 다른 지점을 일상 장면으로 짚어.' },
    { label: '오행', subtitle: '넘치는 쪽과 비어 있는 쪽',
      instruction: '[오행 세력]을 보고 넘치는 기운과 비어 있는 기운이 실제 생활에서 어떤 장면으로 나타나는지. 1문단에는 오행 이름 대신 "불처럼 달아오르는 쪽", "차분히 식혀 주는 쪽" 같은 쉬운 말로. 숫자는 쓰지 마.' },
    { label: '강점', subtitle: '남들이 부러워하는 무기',
      instruction: '남들이 부러워하는 이 사람만의 무기. 어떤 상황에서 발휘되는지 장면으로. (십신 근거는 2문단에서 쉬운 말로)' },
    { label: '약점', subtitle: '반복해서 발목 잡는 지점',
      instruction: '반복해서 발목 잡는 지점. 듣기 좋은 말로 뭉개지 말고 솔직하게. 단 성격 비난이 아니라 "어떤 기운이 넘치거나 모자라서 그런 것" 으로 설명해.' },
    { label: '관계', subtitle: '사람 관계에서 나오는 패턴',
      instruction: '연애와 사람 관계에서 반복되는 패턴, 그리고 그게 어디서 오는지. (상대 유형·만남 시기는 별도 연애운 풀이가 다루니 여기서 쓰지 마)' },
    { label: '일과 돈', subtitle: '빛나는 일과 새는 돈',
      instruction: '어떤 일에서 빛나고 어떤 환경에서 소진되는지, 돈은 어떤 방식으로 벌고 어디로 새는지. (구체적 직업명 추천·이직 타이밍은 별도 직업운 풀이가 다루니 여기서 쓰지 마)' },
    // 2026-12-24 (플랜 P3, 사용자 결정): "올해"·"내년" 두 편을 한 편으로. 12월 24일에 산 사람의 "올해" 편이 "남은 일주일" 이었고,
    // "내년" 편은 2027 새해 운세와 결론(조심할 달·좋은 달)이 같았다. 이 편은 해 하나를 해 단위로만 말한다 — 달은 새해 운세의 몫.
    // 어느 해인지는 [한 해] 블록이 정한다 (11·12월이면 다음 해, flow.yearAheadPromptBlock).
    { label: '한 해', subtitle: '다가오는 한 해의 흐름',
      instruction: '[한 해] 블록에 적힌 해를 다뤄. title 에 그 연도를 넣어. 1문단 첫 문장은 그해가 어떤 해인지 판정(블록의 등급 그대로)이고, 이어서 상반기와 하반기 중 어느 쪽이 나은지를 블록대로 말해. 2문단은 그해 들어오는 기운이 이 사람에게 어떻게 작용하는지와, 그다음 해로 넘어가며 달라지는 점 한 문장. 달 이름(3월·11월 같은 것)은 쓰지 마 — 상반기·하반기까지만 말해.' },
    { label: '인생 흐름', subtitle: '지금 10년과 다음 10년',
      instruction: '[대운 흐름]을 보고 지금 지나고 있는 10년이 어떤 시기인지, 다음 10년으로 넘어가며 무엇이 달라지는지. 나이대와 연도를 숫자로 써 (간지 이름 말고). 1문단은 지금 10년, 2문단은 다음 10년. title 에 나이대를 넣어. 사용자 메시지에 [평생 가장 좋은 때]가 있고 그 나이가 [대운 흐름] 범위 안이면 그 나이와 무엇이 좋아지는지를 꼭 한 문장 넣어 — 화면 위쪽에 그 나이가 크게 걸려 있다.' },
    { label: '처방', subtitle: '색·숫자·방향·오늘 할 것',
      instruction: `흐름을 바꾸려면 지금 뭘 손봐야 하는지. 이 섹션만 3문단 뒤에 한 줄을 더 붙여 — "1문단 본문 / 2문단 더 들여다보기 / 3문단 근거 / 아래 한 줄" 로 써 (줄마다 앞에 빈 줄 하나):
"색: OO · 숫자: N, N · 방향: OO쪽 · 오늘 할 것: (행동 한 가지 — 오늘 밤 안에 할 수 있는 것으로)"
색·숫자·방향은 용신 오행 기준으로 골라 — 목: 초록/3,8/동 · 화: 빨강/2,7/남 · 토: 노랑/5,10/중앙 · 금: 흰색/4,9/서 · 수: 검정/1,6/북. 용신이 없으면(중화) 가장 약한 오행 기준.` },
  ],
  // 11섹션 × (본문 + 더 들여다보기 + 근거 + 해볼 것). 2026-12-16 "풀이가 너무 적다" — 예전 4800/6400 의 약 1.6배
  bodyRule: RICH_BODY_RULE,
  tokenBudget: { free: 8000, paid: 9000 },
  cache: { scope: 'year' },
};

export const TODAY: NatalFeatureSpec<'today'> = {
  type: 'today',
  ui: { title: '오늘의 사주', sub: '오늘 일진으로 보는 하루', tabs: ['ai', 'flow'] },
  persona: '오늘 하루 에너지 전문가. 일진×원국 작용을 짧고 명확하게.',
  preamble: [
    '주의: [오늘 일진]이 원국·대운·세운 위에 얹혀서 작용함. 일진만 보지 말고 현재 대운·세운 흐름 위에서 오늘이 어떤 날인지 맥락 있게 봐줘.',
    '오늘의 사주는 매일 보는 것이라 한 장 카드 크기다 (writing-standard.ts SLOTS.card). 규칙 5(3문단 구조) 대신 각 섹션은 한 문단: 한 줄(1~2문장) + 해볼 것(1문장), 합쳐 공백 포함 120자 안팎. 문단 나누지 마.',
    '오늘의 사주에는 근거 문단이 없다. 명리 용어를 하나도 쓰지 말고, 오늘 실제로 겪을 만한 장면과 할 일만 쉬운 말로 써.',
    // 2026-12-22 외부 검토: "밖으로 뻗는 기운이 붙어서 미뤄 둔 일을 쳐내기 좋아" 처럼 기운 틀이 반복되고, 행동 조언에 "왜" 가 없었다.
    '집중·주의 섹션은 행동 하나에 이유 반 문장을 붙여 — 오늘 무엇이 달라지는지(말이 빨라짐, 마음이 앞섬, 정리가 잘 됨 같은 쉬운 말)와 행동을 한 문장으로 이어. "기운" 이라는 말은 세 섹션 통틀어 두 번까지.',
  ],
  sections: [
    { label: '에너지', subtitle: '오늘 일진과 내 원국',
      instruction: '맨 앞에 "에너지 N/5." 머리표를 붙여 (N은 사용자 메시지 [오늘 점수]에 적힌 값 그대로. 없으면 1~5 정수로, 이 차트에 일진이 유리하면 높게). 화면이 이 머리표를 떼어 점으로 그리니 본문에는 숫자를 다시 쓰지 마. 이어서 오늘 하루가 어떤 느낌일지 1~2문장, 쉬운 말로.' },
    { label: '집중', subtitle: '오늘 유리하게 쓰이는 행동',
      instruction: '오늘 기운이 잘 받쳐 주는 구체적 행동 1가지.' },
    { label: '주의', subtitle: '마찰이 생기기 쉬운 상황',
      instruction: '오늘 마찰이 생기기 쉬운 구체적 상황 1가지 + 그때 미루거나 줄일 것 하나 (해볼 것 모양으로).' },
  ],
  tokenBudget: { free: 900, paid: 1500 },
  cache: { scope: 'day', ttlSeconds: 86400 },
  needsTodayPillar: true,
};

export const LOVE: NatalFeatureSpec<'love'> = {
  type: 'love',
  ui: { title: '연애운', sub: '내 인연은 누구? 언제 만날까?', tabs: ['ai', 'flow', 'gunghap'] },
  persona: '연애를 깊이 봐 주는 상담사. 배우자성·기신·도화·식상 중심으로 읽어줘. 각 섹션은 구체적 인물상·연도·행동법을 포함해야 해 — "좋은 사람 만날 거야" 같은 뭉뚱그린 말은 절대 금지.',
  sections: [
    { label: '민낯', subtitle: '연애에서 반복되는 진짜 원인',
      instruction: '연애에서 반복되는 행동 패턴. 본인은 잘 모르는데 상대는 다 느끼는 지점까지 장면으로. (원인은 2문단에서 쉬운 말로)' },
    { label: '인연', subtitle: '상대의 성향·직업군·만남 시기',
      instruction: '잘 맞는 상대의 성향·분위기·하는 일 쪽(배우자성 기준), 그리고 만남이 열리는 시기(연도·나이대). 직업은 "~쪽 일" 정도로 부드럽게.' },
    { label: '타이밍', subtitle: '인연이 열리는 해와 흔들리는 해',
      instruction: '연애 타임라인: 인연이 들어오는 시기와 갈등이 생기기 쉬운 시기 (연도·나이대로, 위기는 "이 시기엔 서두르지 않기" 프레임으로).' },
    { label: '피할 유형', subtitle: '끌리지만 나를 망치는 상대',
      instruction: '끌리는데 나를 지치게 하는 상대 (기신 기준). 성향·말투를 장면으로.' },
    { label: '무기', subtitle: '나의 이성 무기와 어필법',
      instruction: '이성에게 통하는 나만의 매력(도화·홍염·식상 기준)과 실제로 통하는 행동.' },
    { label: CLOSING_LABEL, subtitle: '이것만 해 보세요', instruction: closingInstruction('one') },
  ],
  // 2026-12-24: 편마다 "더 들여다보기" 문단을 넣어 종합과 같은 긴 풀이로 — "설명 3~4줄 + 해볼 것 1줄이라 얕다" (사용자 비평, agy 회의).
  // 편 수는 그대로 두고 편을 깊게 한다. 편당 230~350자 → 450~550자
  bodyRule: RICH_BODY_RULE,
  tokenBudget: { free: 6800, paid: 8000 },
  focusSignals: loveFocusSignals,
  cache: { scope: 'year' },
};

export const CAREER: NatalFeatureSpec<'career'> = {
  type: 'career',
  ui: { title: '직업·재물운', sub: '어울리는 일과 재물 성향', tabs: ['ai', 'flow'] },
  persona: '직업·재물을 깊이 봐 주는 상담사. 격국·십신 분포·신강약·대운 타이밍 중심으로 읽어줘. 각 섹션은 구체적 직업명·연도·결정 기준을 포함해야 해. 퇴사·창업 같은 재정적 결정은 "사주가 정해주는 게 아니라 참고 한 축"이라는 건설적 프레임을 유지해 — 단정 금지.',
  sections: [
    { label: '직업', subtitle: '직업군 3개 이상',
      instruction: '잘 맞는 일을 딱 세 가지, 구체적 이름으로 (예: 기획·마케팅 / 회계·법무 / 교육·연구). 여러 분야를 줄줄이 늘어놓지 마 — 셋을 고르고 왜 그 셋인지 말해. "창의적이다" 같은 뭉뚱그린 말 금지. 근거(격국·십신·용신)는 2문단에서 쉬운 말로.' },
    { label: '직장 vs 사업', subtitle: '창업 적합도 판정',
      instruction: '첫 문장에 판정을 한 줄로 말해 — "회사 쪽이 더 맞아요", "내 일을 하는 쪽이 더 맞아요", "회사에 다니면서 작게 시작하는 쪽이 맞아요" 셋 중 하나를 골라 (신강약·재성·관성·비겁 기준). 양쪽 다 조건부로 흐리지 마. 이어서 그 판정이 뒤집히는 조건 하나와 점검할 것. 판정과 근거가 같은 방향이어야 한다 (근거가 "혼자 끌고 가는 힘이 세다" 면 판정이 "혼자 시작하지 마라" 일 수 없다). 사주는 참고 한 축이라는 말은 한 번만.' },
    { label: '재물', subtitle: '돈 버는 방식과 새는 구멍',
      instruction: '돈을 버는 방식(꾸준한 월급형인지, 크게 굴리는 형인지, 기술로 버는 형인지), 돈이 새는 구멍, 돈이 들어오는 나이대. 근거(정재·편재·식상)는 2문단에서 쉬운 말로.' },
    { label: '타이밍', subtitle: '움직이기 유리한 나이·연도',
      instruction: '움직이기 좋은 시기와 버티는 게 나은 시기 (연도·나이대로). [줄기]의 "때" 에 적힌 해·달이 이 풀이의 답이다 — 직장 vs 사업·재물 섹션이 다른 해나 달을 "결정할 때" 로 말하면 안 된다.' },
    { label: '환경', subtitle: '빛나는 환경 / 소진되는 환경',
      instruction: '빛나는 환경과 금방 지치는 일·조직 (용신·기신 기준, 구체적 상황으로).' },
    { label: CLOSING_LABEL, subtitle: '이것만 해 보세요', instruction: closingInstruction('one') },
  ],
  bodyRule: RICH_BODY_RULE, // 연애운과 같은 이유로 긴 풀이 (2026-12-24)
  tokenBudget: { free: 6800, paid: 8000 },
  focusSignals: (fs) => careerFocusSignals(fs),
  cache: { scope: 'year' },
};

/** 원국 풀이 레지스트리. 순서 = 화면 탭 순서. */
export const NATAL_FEATURES: Record<ReadingType, NatalFeatureSpec<ReadingType>> = { full: FULL, today: TODAY, love: LOVE, career: CAREER };
export const READING_TYPES = ['full', 'today', 'love', 'career'] as const satisfies readonly ReadingType[];
