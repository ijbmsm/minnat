/**
 * 사주 풀이 프롬프트 — 렌즈별 초점 신호 + system/user 조립. 순수 함수 (IO 없음).
 * reading/route.ts 와 scripts/collect-qa-samples.ts 가 공유한다.
 *
 * 기능별 차이(페르소나·섹션·초점 신호·분량)는 features/ 의 스펙에서 온다. 이 파일은 공통 틀만 가진다.
 * system 은 타입별 4종으로 고정(사용자 데이터 없음) → prompt cache 대상.
 * 이름·현재 대운·모순 규칙·주의·고민·오늘 일진은 전부 user 메시지.
 */
import type { LoveStatus } from './features/love-status';
import type { SajuFactSheet } from './factsheet';
import { NATAL_FEATURES, sectionsPromptBlock, type ReadingType } from './features';
import { currentDaeun } from './chart';
import { flowInputFromFacts, flowPromptBlock, thisYearPromptBlock } from './flow';
import { SINSAL_PLAIN, uniqueSinsal } from './plain-flow';
import { TERM_GLOSS } from './writing-standard';
import type { Sipshin } from './constants';
import { nearDaeun } from './features/focus';
import { kstYear, kstDate } from './time';
import { VOICE_RULES, NATAL_BODY_RULE, TITLE_RULE } from './voice';
import { chartTraits } from './chart-traits';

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

  // 앞으로 10년 운 흐름 — 엔진 계산값. 시기는 여기서만 고른다 (다시 풀어도 같은 연도)
  const flowIn = flowInputFromFacts(fs, sex);
  const flowBlock = flowPromptBlock(flowIn, kstYear(), kstDate().month);
  // "올해" 섹션이 있는 풀이만 — 올해 들어온 기운과 남은 달 (연말엔 [정해진 달] 이 내년 것이라 따로 준다)
  const thisYearBlock = spec.sections.some(s => s.label === '올해')
    ? `\n\n${thisYearPromptBlock(flowIn, kstYear(), kstDate().month)}`
    : '';

  // 쉬운 말 사전 — 이 차트에 있는 신살·십신을 본문에 쓸 뜻으로. 용어 자체는 글에 나오면 안 된다 (voice.ts).
  const plainBlock = (() => {
    const lines: string[] = [];
    for (const sn of uniqueSinsal(fs.sinsal)) {
      const plain = SINSAL_PLAIN[sn.name];
      if (plain) lines.push(`  ${sn.name} → ${plain}`);
    }
    for (const [tg, cnt] of Object.entries(tenGodCounts)) {
      if ((cnt ?? 0) > 0 && tg in TERM_GLOSS) lines.push(`  ${tg} → ${TERM_GLOSS[tg as Sipshin]}`);
    }
    return lines.length
      ? `\n\n[쉬운 말 — 오른쪽이 그 용어의 쉬운 이름이다. 근거 칸에서 용어를 쓸 땐 "쉬운 이름(용어)" 그대로, 다른 칸에서는 쉬운 이름만]\n${lines.join('\n')}`
      : '';
  })();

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

  // 대운 흐름 — "인생 흐름" 섹션이 있는 풀이(종합)만. 지금 10년과 앞으로 20년 안에 시작하는 대운.
  // 먼 노년 대운까지 넣으면 엉뚱한 나이 얘기가 섞인다 (focus.nearDaeun 과 같은 이유).
  const daeunFlowInfo = (() => {
    if (!spec.sections.some(s => s.label === '인생 흐름')) return '';
    const now = kstYear();
    const near = nearDaeun(fs.daeun, now);
    if (near.length === 0) return '';
    const lines = near.map(d => {
      const tag = d.startYear <= now && now < d.startYear + 10 ? ' ← 지금' : '';
      return `  ${d.startAge}~${d.startAge + 9}세 (${d.startYear}~${d.startYear + 9}년): ${d.stem}${d.branch} — 천간 ${d.sipshinStem} · 지지 ${d.sipshinBranch}${tag}`;
    }).join('\n');
    return `\n[대운 흐름 — 지금부터 20년 안]\n${lines}`;
  })();

  const nameNote = name
    ? `\n[참고] "${name}"이라는 이름을 가진 사람. 이름은 직접 호칭하지 말고(이름 금지), 사주 해석에만 참고.`
    : '';

  const concernRef = concern
    ? `\n\n[사용자 고민/질문]\n"${concern}"\n→ 이 고민을 풀이 전반에 녹여. 첫 번째 섹션 포함 최소 2개 섹션은 이 고민에 직접 대답하듯 시작해 (고민의 말을 받아서). 사주 근거는 2문단에서만, 쉬운 말로.`
    : '';

  // 신강약 기반 모순 방지 규칙 — 차트마다 다르므로 user 쪽
  const contradictionRule =
    bodyStrength === 'strong'
      ? '[신강 모순 금지] 이 차트는 신강이다. 인성(정인/편인) 강화·인성 오행 보완 권장 금지 — 신강에게 인성 추가는 더 강하게 만들어 불균형 심화. 식상·재성·관살로 설기·극제하는 방향만 권장.'
    : bodyStrength === 'weak'
      ? '[신약 모순 금지] 이 차트는 신약이다. 식상(식신/상관) 활성·재성 강화 권장 금지 — 신약에게 식상은 일간을 더 약하게 만듦. 인성·비겁으로 보강하는 방향만 권장.'
      : '[중화 모순 금지] 이 차트는 중화다. 특정 오행 편향적 강화 권장 금지. 통관·균형 방향으로만.';

  // 연말(11·12월)에 "올해는 만남이 열리는 해" 라고 하면 몇 주 남은 해를 약속하게 된다 — 무게를 내년으로
  const lateYearNote = (() => {
    const { year: y, month: mo, day: d } = kstDate();
    return mo >= 11
      ? `\n[오늘] ${y}년 ${mo}월 ${d}일. 올해는 몇 주 안 남았어. ${y}년 얘기는 "남은 몇 주" 정도로 짧게, 시기 무게는 ${y + 1}년에 둬.`
      : '';
  })();

  const tp = opts.todayPillar;
  const todayLine = type === 'today'
    ? `\n[오늘 일진]\n${tp ? `${tp.stem}${tp.branch} (천간 ${tp.sipshinStem} · 지지 ${tp.sipshinBranch})` : '(정보 없음 — 오늘 날짜 기준 추론)'}`
    : '';

  // ── 불변부(system) — 기능 스펙의 페르소나 + 공통 규칙 + 섹션 정의. 사용자 데이터 삽입 금지 (prompt cache).
  const sections = sectionsPromptBlock(spec.sections, spec.preamble);

  const system = `너는 한국 전통 사주명리 전문가인데, 사주를 모르는 사람에게 믿을 만한 상담사가 차분히 설명하듯 쉽게 써. ${spec.persona}

${VOICE_RULES}

규칙:
1. 읽는 사람을 따로 부르지 마. '너'·'당신'·이름·3인칭('그', '이 사람') 모두 금지. 주어 없이 써.
2. [초점 신호]에 나온 팩트만 근거로 써. 없는 사실 지어내지 마.
3. "~할 것이다" 단정 금지. [글 기준]의 확신 세 단계대로 써. 단, 열어 두라는 건 말끝 얘기다 — 내용까지 아무에게나 맞는 말로 흐리라는 뜻이 아니다.
4. 점집 말투·보고서 말투 금지.
5. ${spec.bodyRule ?? NATAL_BODY_RULE}
6. 구체적으로 — "좋다/나쁘다" 뭉뚱그리기 금지. 어떤 상황에서 어떻게 나타나는지 장면으로.
7. 타이밍이 있는 섹션은 "2028년", "30대 초반" 처럼 연도·나이대를 1개 이상 써 (간지 이름 말고 숫자로).
   "좋은 해"·"조심할 해"는 사용자 메시지의 [정해진 시기]에 적힌 연도만, 달은 [정해진 달]에 적힌 달만 써. 다른 해·달을 지어내지 마. 점수 숫자는 본문에 쓰지 마.
   내년·연애·돈·일 섹션은 [정해진 달]에서 달 하나 이상을 골라 "그 달에 무슨 일이 생기기 쉬운지" 장면으로 써.
   올해 섹션은 [올해] 블록의 "올해 들어온 기운"(쉬운 말 그대로)과 "올해 남은 달" 중 하나 이상을 문장에 꼭 넣어. 근거 없는 "마무리 잘 해" 류로만 채우지 마.
8. 신살·격국은 팩트시트에 없으면 근거로 삼지 마.
9. 사용자 메시지의 [모순 금지 규칙]을 반드시 지켜. 신강약에 반하는 오행 보완 권장은 오답이다.
10. [궁위 교차 금지] 연주=조상·초년(~20대), 월주=부모·직업환경·청년(20~40대), 일주=배우자·자아·중년(40~60대), 시주=자식·노년(60대~). 궁을 섞어서 해석하거나 뛰어넘어 적용 금지.
11. [generic 표현 금지] "좋은 기회가 온다", "힘든 시기가 지나간다", "운이 좋다/나쁘다", "분명 잘 될 거예요", "걱정 마세요" 같은 근거 없는 위로·단정 금지.
12. 팩트시트에 없는 합충·신살 추론 금지.
13. [주의사항]에 적힌 항목은 단정 해석 금지.
14. 같은 비유를 다른 섹션에서 다시 쓰지 마. 섹션마다 첫 문장 모양도 바꿔 — "~한 사람이에요" 로 매번 시작하지 마.

출력 형식: JSON 배열만. 앞뒤에 다른 말 붙이지 마.
[{"label":"...", "title":"...", "body":"..."}, ...]
- label: 아래 섹션 구성의 대괄호 라벨을 대괄호 없이 그대로 복사. 순서·개수도 그대로.
- ${TITLE_RULE} 예) "좋아하면 직진, 식으면 순식간"
- body: 규칙 5의 3문단 구조. 문단 사이 줄바꿈은 JSON 문자열 안에서 반드시 \\n 으로 이스케이프해 —
  날 줄바꿈을 그대로 넣으면 응답이 깨진다.

섹션 구성:
${sections}`;

  // 성향은 여덟 글자 전체에서 (화면 대표 카드와 같은 chart-traits.ts). 2026-12-22 — 예전엔 일간 이미지 한 줄만 있어
  // 병화면 누구든 "분위기 메이커" 로 쓰였다.
  const traits = chartTraits(dm.stem, adv.strengths.ratios, bodyStrength, dm.image);
  const user = `[차트 데이터]
일간: ${dm.stem}(${dm.hanja}) · ${dm.element} · ${dm.yang ? '양' : '음'}
이미지: ${dm.image} (타고난 한 글자의 이미지일 뿐 — 성격은 아래 [성향 근거]부터)

[성향 근거 — 여덟 글자 전체]
가장 센 쪽: ${traits.plain}
한 줄: ${traits.line}
키워드: ${traits.keywords.join(', ')}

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
${seyunLines}${currentDaeunInfo}${daeunFlowInfo}${lateYearNote}${todayLine}

${flowBlock}${thisYearBlock}${plainBlock}

[초점 신호 — 이 렌즈(${type})에서 가장 중요한 팩트]
${focusSignals.map(s => `- ${s}`).join('\n')}

[모순 금지 규칙]
${contradictionRule}${cautionNote}${nameNote}${concernRef}${type === 'love' ? loveStatusNote(fs.loveStatus) : ''}

위 system 의 섹션 구성대로, 라벨과 순서를 그대로 지켜서 작성해줘. (총 ${tokenBudget}토큰 이내) JSON 배열만 출력.`;

  return { system, user };
}

// 연애운의 지금 상황 — 지시문이라 여기 둔다 (화면 말투 검사 밖). 값과 화면 이름은 features/love-status.ts
const LOVE_NOTE: Record<LoveStatus, string> = {
  single: '지금 만나는 사람이 없어(솔로). 풀이 전체를 "새 인연을 어디서·언제·어떻게 만날지"에 맞춰. 사귀는 사람이 있는 것처럼 쓰지 마.',
  some: '지금 마음 가는 사람이 있고 사귀기 전이야(썸). 풀이 전체를 "이 마음을 어떻게 확인하고 언제 표현할지"에 맞춰. 인연 편은 그 사람이 나와 맞는지 알아볼 기준으로, 타이밍 편은 표현하기 좋은 때와 서두르면 안 되는 때로.',
  dating: '지금 사귀는 사람이 있어(연애 중). 풀이 전체를 "지금 관계를 어떻게 오래 가져갈지"에 맞춰. 인연 편은 새 사람이 아니라 나와 잘 맞는 상대의 모습과 지금 상대에게서 확인할 점으로, 타이밍 편은 관계가 깊어지는 때와 다투기 쉬운 때로. 헤어지고 새 사람을 만나라는 식으로 쓰지 마.',
};

/** AI 에 넘기는 한 덩어리 — 연애운에서만 */
export function loveStatusNote(status?: LoveStatus | null): string {
  if (!status) return '';
  return `\n\n[지금 연애 상황]\n${LOVE_NOTE[status]}\n→ 몇 년 뒤 얘기만 하고 끝내지 마. 편마다 해볼 것은 이 상황의 사람이 석 달 안에 할 수 있는 행동으로 써. 상황을 본문에 그대로 되풀이해 적지는 마 ("솔로인 지금" 같은 말 금지).`;
}
