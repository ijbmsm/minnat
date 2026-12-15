/**
 * 사주 풀이 프롬프트 — 렌즈별 초점 신호 + system/user 조립. 순수 함수 (IO 없음).
 * reading/route.ts 와 scripts/collect-qa-samples.ts 가 공유한다.
 *
 * 기능별 차이(페르소나·섹션·초점 신호·분량)는 features/ 의 스펙에서 온다. 이 파일은 공통 틀만 가진다.
 * system 은 타입별 4종으로 고정(사용자 데이터 없음) → prompt cache 대상.
 * 이름·현재 대운·모순 규칙·주의·고민·오늘 일진은 전부 user 메시지.
 */
import type { SajuFactSheet } from './factsheet';
import { NATAL_FEATURES, sectionsPromptBlock, type ReadingType } from './features';
import { currentDaeun } from './chart';
import { kstYear } from './time';

// 렌즈(기능)별 정의는 features/ 로 옮겼다. 기존 import 경로를 위해 같은 이름으로 다시 내보낸다.
export { loveFocusSignals, careerFocusSignals, HONGYEOM_MAP } from './features';
export type { ReadingType } from './features';

export const TOKEN_BUDGET: Record<ReadingType, { free: number; paid: number }> = {
  full:   NATAL_FEATURES.full.tokenBudget,
  love:   NATAL_FEATURES.love.tokenBudget,
  career: NATAL_FEATURES.career.tokenBudget,
  today:  NATAL_FEATURES.today.tokenBudget,
};

// ── 프롬프트 생성 ──

export function buildPrompt(
  fs: SajuFactSheet,
  opts: {
    tier: 'free' | 'paid';
    type: ReadingType;
    sex: 'male' | 'female';
    todayPillar?: { stem: string; branch: string; sipshinStem: string; sipshinBranch: string };
  },
): { system: string; user: string } {
  const { dayMaster: dm, elements, elementTotal, tenGodCounts, bodyStrength, cautions, seyun, name, concern } = fs;
  const adv = fs.advanced;
  const { type, tier, sex } = opts;

  // 렌즈별 초점 신호
  const spec = NATAL_FEATURES[type];
  const focusSignals = spec.focusSignals ? spec.focusSignals(fs, sex) : fs.notableSignals;

  const elementLines = Object.entries(elements)
    .map(([el, cnt]) => `  ${el}: ${cnt}/${elementTotal} (${Math.round(cnt/elementTotal*100)}%)`)
    .join('\n');

  const tenGodLines = Object.entries(tenGodCounts)
    .filter(([,cnt]) => (cnt ?? 0) > 0)
    .sort(([,a],[,b]) => (b??0)-(a??0))
    .map(([tg, cnt]) => `  ${tg}: ${cnt}회`)
    .join('\n');

  const pillarLines = fs.pillars
    .map(p => {
      const ss = p.sipshinStem ? `(${p.sipshinStem})` : '(일간)';
      return `  ${p.palace}주: ${p.stem}${ss} ${p.branch}(${p.sipshinBranch})`;
    })
    .join('\n');

  const seyunLines = seyun
    .map(s => `  ${s.year}년: ${s.stem}${s.branch} — 천간 ${s.sipshinStem} · 지지 ${s.sipshinBranch}`)
    .join('\n');

  const tokenBudget = spec.tokenBudget[tier];

  // ── 사용자별(동적) 메모 — 전부 user 메시지로. system 은 캐시되므로 여기 넣지 않는다.
  const cautionNote = cautions.length > 0
    ? `\n[주의사항 — 이 항목은 단정 해석 금지]\n${cautions.map(c => `- ${c}`).join('\n')}`
    : '';

  // 현재 대운 — 세운과 같은 KST 연도 기준 (예전엔 서버 UTC 연도라 1/1 00~09시 KST 에 한 해 어긋났다)
  const currentDaeunInfo = (() => {
    const cur = currentDaeun(fs.daeun, kstYear());
    if (!cur) return '';
    return `\n[현재 대운]\n${cur.stem}${cur.branch} (천간 ${cur.sipshinStem}·지지 ${cur.sipshinBranch}) — ${cur.startYear}~${cur.startYear + 9}년 / ${cur.startAge}~${cur.startAge + 9}세`;
  })();

  const nameNote = name
    ? `\n[참고] "${name}"이라는 이름을 가진 사람. 이름은 직접 호칭하지 말고(이름 금지), 사주 해석에만 참고.`
    : '';

  const concernRef = concern
    ? `\n\n[사용자 고민/질문]\n"${concern}"\n→ 이 고민을 풀이 전반에 녹여. 첫 번째 섹션 포함 최소 2개 섹션에서 직접 이 고민의 사주적 원인과 방향을 짚어줘.`
    : '';

  // 신강약 기반 모순 방지 규칙 — 차트마다 다르므로 user 쪽
  const contradictionRule =
    bodyStrength === 'strong'
      ? '[신강 모순 금지] 이 차트는 신강이다. 인성(정인/편인) 강화·인성 오행 보완 권장 금지 — 신강에게 인성 추가는 더 강하게 만들어 불균형 심화. 식상·재성·관살로 설기·극제하는 방향만 권장.'
    : bodyStrength === 'weak'
      ? '[신약 모순 금지] 이 차트는 신약이다. 식상(식신/상관) 활성·재성 강화 권장 금지 — 신약에게 식상은 일간을 더 약하게 만듦. 인성·비겁으로 보강하는 방향만 권장.'
      : '[중화 모순 금지] 이 차트는 중화다. 특정 오행 편향적 강화 권장 금지. 통관·균형 방향으로만.';

  const tp = opts.todayPillar;
  const todayLine = type === 'today'
    ? `\n[오늘 일진]\n${tp ? `${tp.stem}${tp.branch} (천간 ${tp.sipshinStem} · 지지 ${tp.sipshinBranch})` : '(정보 없음 — 오늘 날짜 기준 추론)'}`
    : '';

  // ── 불변부(system) — 기능 스펙의 페르소나 + 공통 규칙 + 섹션 정의. 사용자 데이터 삽입 금지 (prompt cache).
  const sections = sectionsPromptBlock(spec.sections, spec.preamble);

  const system = `너는 한국 전통 사주명리 전문가야. ${spec.persona}
규칙:
1. 상대방은 반드시 '너'로만 불러. 이름·3인칭('그', '이 사람') 절대 금지.
2. [초점 신호]에 나온 팩트만 근거로 써. 없는 사실 지어내지 마.
3. "~할 것이다" 단정 금지. "~하는 경향", "~를 경계할 만하다" 식으로.
4. 반말, 친근하게. 점집 말투 금지.
5. [본문 구조] 각 섹션 body 는 빈 줄로 나뉜 3문단, 공백 포함 240~320자.
   1문단(2~3문장): 결론부터. 그게 일상에서 어떤 장면으로 나타나는지. 비유는 섹션당 최대 1개.
   2문단(2~3문장): 왜 그런지 원국 근거. 실제 글자를 이름으로 짚어 — 일간, 지지, 십신, 합충, 신살, 대운/세운.
   3문단(1~2문장): 그래서 뭘 하면 되는지. 오늘·이번 주에 실제로 할 수 있는 행동 1가지로 닫아.
   분량을 넘기지 마. 길게 쓰는 것보다 매 문장이 이 차트에서만 나올 수 있는 말인지가 중요하다.
6. 구체적으로 써 — "좋다/나쁘다" 뭉뚱그리기 금지. 어떤 상황에서 어떻게 나타나는지.
7. 연도·나이대를 반드시 쓸 것 — 대운/세운 타이밍이 있는 섹션은 "20XX년", "XX세 이후" 식으로 1개 이상 명시.
8. 신살·격국은 팩트시트에 없으면 언급 금지.
9. 사용자 메시지의 [모순 금지 규칙]을 반드시 지켜. 신강약에 반하는 오행 보완 권장은 오답이다.
10. [궁위 교차 금지] 연주=조상·초년(~20대), 월주=부모·직업환경·청년(20~40대), 일주=배우자·자아·중년(40~60대), 시주=자식·노년(60대~). 궁을 섞어서 해석하거나 뛰어넘어 적용 금지.
11. [generic 표현 금지] "좋은 기회가 온다", "힘든 시기가 지나간다", "운이 좋다/나쁘다", "분명 잘 될 거야", "걱정 마" 같은 근거 없는 위로·단정 금지. 반드시 대운/세운 팩트 근거 명시.
12. [오행 용어 남발 금지] 팩트시트에 없는 합충·신살 추론 금지. 있는 것만 해석.
13. [주의사항]에 적힌 항목은 단정 해석 금지.

14. [비유 남용 금지] 한 섹션에 비유는 하나까지. 같은 비유를 다른 섹션에서 다시 쓰지 마.
15. [쉬운 말] 읽는 사람은 사주를 모른다. 1문단·3문단과 title 에는 명리 용어를 하나도 쓰지 마.
   여기서 명리 용어 = 일간·일주·월지 같은 자리 이름, 경금·갑목·묘월·병오 같은 간지 글자 이름, 한자, 십신 이름, 신강/신약, 격국, 용신, 합/충, 신살, 사령·당령·통근·지장간, 대운·세운.
   1문단은 사주를 모르는 친구에게 말하듯 — 예) "경금 일간이 묘월에 태어나…"(X) → "너는 한번 정하면 잘 안 굽히는 사람이야. 그런데 요즘처럼 바쁠 땐…"(O).
   용어는 2문단에서만, 한 문단에 2개까지. 처음 나올 때 괄호로 쉬운 뜻을 붙여 — 예) 편재(직접 굴리는 돈), 신약(내 기운이 약한 편).
   퍼센트·분수 같은 수치는 섹션당 1개까지. "~구조야", "~신호야" 로 끝나는 문장을 되풀이하지 말고 말하듯이 써.

출력 형식: JSON 배열만. 앞뒤에 다른 말 붙이지 마.
[{"label":"...", "title":"...", "body":"..."}, ...]
- label: 아래 섹션 구성의 대괄호 라벨을 대괄호 없이 그대로 복사. 순서·개수도 그대로.
- title: 그 섹션을 한 줄로 찌르는 후킹 문장 (10~24자, 마침표 없이). 라벨을 그대로 반복하지 말고,
  이 사람 원국에서만 나올 수 있는 표현으로 써. 예) "브레이크 없이 달리는 8톤 트럭"
- body: 규칙 5의 3문단 구조. 문단 사이 줄바꿈은 JSON 문자열 안에서 반드시 \\n 으로 이스케이프해 —
  날 줄바꿈을 그대로 넣으면 응답이 깨진다.

섹션 구성:
${sections}`;

  const user = `[차트 데이터]
일간: ${dm.stem}(${dm.hanja}) · ${dm.element} · ${dm.yang ? '양' : '음'}
이미지: ${dm.image}

[격국 · 용신]
격국: ${adv.geokGuk.name}${adv.geokGuk.projected ? ' (투간 확인)' : ' (추정)'}
신강약: ${bodyStrength === 'strong' ? '신강' : bodyStrength === 'weak' ? '신약' : '중화'}
용신: ${adv.yongSin.yongsin}(${adv.yongSin.label}) · 기신: ${adv.yongSin.gisin}
사령신: ${adv.strengths.salyeong.stem}(${adv.strengths.salyeong.element})

[사주 8자]
${pillarLines}

[오행 세력]
${elementLines}

[십신 분포]
${tenGodLines}

[세운]
${seyunLines}${currentDaeunInfo}${todayLine}

[초점 신호 — 이 렌즈(${type})에서 가장 중요한 팩트]
${focusSignals.map(s => `- ${s}`).join('\n')}

[모순 금지 규칙]
${contradictionRule}${cautionNote}${nameNote}${concernRef}

위 system 의 섹션 구성대로, 라벨과 순서를 그대로 지켜서 작성해줘. (총 ${tokenBudget}토큰 이내) JSON 배열만 출력.`;

  return { system, user };
}

