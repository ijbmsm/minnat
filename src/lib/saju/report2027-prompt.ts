/**
 * 2027 새해 운세 — AI 에게 줄 프롬프트, 받은 글의 모양, 근거 검사기. 순수 함수 (호출은 서버 쪽에서).
 *
 * 설계 (Anthropic 프롬프트 가이드 기준, 2026-12-22 조사):
 *   1. 계산은 report2027.ts, 글만 AI — 근거는 <facts> 안의 id 붙은 줄로만 준다. "여기 없는 달·사실은 쓰지 마".
 *   2. 문장마다 쓴 근거 id 를 같이 받는다 (b). 검사기가 없는 id, 근거에 없는 달·연도, 명리 용어를 쓴 문장을 지운다.
 *      지운 자리는 계산값으로 만든 기본 문장(fallbackLine)으로 채워서 빈칸이 나지 않게 한다.
 *   3. 지시에는 이유를 붙이고, "하지 마" 대신 "이렇게 써" 를 준다.
 *   4. 서로 다른 사주로 쓴 짧은 예시 3개로 말투를 잡는다.
 *   5. 정해진 칸(JSON)으로 받는다 — 화면이 칸 단위로 그린다.
 *   6. 품질 합격선은 report2027.test.ts 와 scripts/report2027-qa.ts 가 숫자로 본다.
 *
 * 이 파일의 SYSTEM 문구를 바꾸면 REPORT_PROMPT_VERSION 을 올린다 (저장된 풀이와 구분).
 */
import { plainMonthTitle } from './report2027-title';
import { findJargon, judgeReading } from './barnum';
import { findBannedCopy, COPY_PROMPT_RULES, HUMANIZE_PROMPT_RULES } from './copy-rules';
import { JARGON_LIST } from './voice';
import { findAiTells, avoidWordsLine } from './humanize/ai-tells';
import { WRITING_STANDARD_RULES, TERMS_PER_REASON, scoreInProse, titleProblem, todoProblem } from './writing-standard';
import { FLOW_DOMAINS } from './flow';
import {
  REPORT_DOMAINS, REPORT_DOMAIN_LABEL, bigMonthsOf, factIndex,
  type Report2027Data, type ReportDomain, type ReportFact,
} from './report2027';

export const REPORT_PROMPT_VERSION = '1.11.0'; // 1.11.0 (2026-12-27) 지시문은 그대로, 재료가 바뀜 — 지지 십신 본기 기준(달·날 점수가 달라진다). 1.10.0 (2026-12-24) 3차 비평 — 덧붙임이 앞 문장을 되풀이하면 버림, 낮은 분야의 좋은 fact 는 낮춰 쓰기, 큰 결정의 때는 줄기대로, 재료 문장 "연인·배우자" → "가까운 사람". 1.9.0 (2026-12-24) 달의 성격(M..label)·가장 높은/낮은 달·반기를 재료로, 같은 종류의 일은 한 해 두 달까지, "올해" 대신 2027년, 직급 이름 금지, 줄기(canon). 1.8.0 (2026-12-24) 달 칸에서는 그 달만 — "5월엔 미루고 6월 이후에" 처럼 다른 달을 대면 근거 검사에 걸려 문장이 통째로 지워지고 판박이 문장이 들어갔다. 미룰 땐 "그 뒤에". 1.7.0 "~면 돼요" 말끝 금지(본보기 문장에도 있었다). 1.6.0 사주 글 기준 한 벌(writing-standard.ts): 점수 숫자 금지·제목 명사 끝·해볼 것 두 말끝·용어 근거 자리마다 2개·한 문장 45자. 2026-12-23 해요체·문장 더 넉넉히·달마다 more (1.2.0) + im-not-ai AI 말투 규칙 (1.3.0) + 점수·같은 말 반복·뜻 없는 제목 (1.4.0) + 사이트 공통 기준 docs/saju-style.md 맞춤 (1.5.0)

/** 결제 직전에 고르는 "지금 상황" — 할 것(todo)을 이 사람 생활에 맞춘다 (2026-12-22 토론: 직장인 말만 나온다는 지적) */
export const SITUATIONS = ['office', 'self', 'student', 'rest'] as const;
export type Situation = typeof SITUATIONS[number];
export const SITUATION_LABEL: Record<Situation, string> = {
  office: '회사 다니는 중', self: '자영업·프리랜서', student: '학생·취업 준비', rest: '쉬는 중',
};
const SITUATION_HINT: Record<Situation, string> = {
  office: '회사원이에요. 할 것은 회의·보고·연봉·부서 이동·동료 관계 같은 장면으로 써요. 직급은 몰라요 — "팀장님" 같은 직급 이름 대신 "윗사람", "같이 일하는 사람" 이라고 써요.',
  self: '자영업자나 프리랜서예요. 할 것은 손님·거래처·단가·새 상품·정산·쉬는 날 같은 장면으로 써요.',
  student: '학생이거나 취업 준비 중이에요. 할 것은 시험·지원서·면접·공부 계획·용돈·친구 관계 같은 장면으로 써요. 연봉·단가 얘기는 쓰지 않아요.',
  rest: '지금 일을 쉬고 있어요. 할 것은 다음 일 찾기·배우기·생활비·사람 만나기·몸 돌보기 같은 장면으로 써요. 회사 일을 전제로 쓰지 않아요.',
};

/** 한 문장 + 그 문장이 기댄 근거 id */
export interface Line { t: string; b: string[] }

export interface DomainText { title: string; lines: Line[]; todo: Line }
export interface MonthText { month: number; title: string; line: Line; /** 1.9.0~ 큰 달(가장 높은 두 달·가장 낮은 두 달)에만 붙는 두 문장: 나머지 분야 하나, 그달에 조심하거나 챙길 것 하나 */ deep?: Line[]; /** 1.2.0~ 다른 분야나 조심할 점 한 문장 (예전 풀이엔 없다) */ more?: Line; todo: Line }

export interface Report2027Text {
  headline: Line;
  summary: Line[];
  domains: Record<ReportDomain, DomainText>;
  months: MonthText[];
  turns: Line[];
  decade: Line | null;
}

// ── 프롬프트 ──

/** 한 번에 쓸 수 있는 토큰 — 생각(thinking)까지 여기서 나간다. 1.9.0 에서 재료와 규칙이 늘어 10,000 으로는 글이 중간에 끊겼다 (2026-12-24 실측) */
// 2026-12-25: 16,000 → 21,000. 평소 출력이 14,700 토큰쯤(생각 포함)이라 한도에 거의 닿아 있었고, 상황에 따라 조금 길어지면 한도에서 잘려 JSON 이 깨졌다
// (검토용 생성에서 두 번 연속 stop=max_tokens). 글은 5~6천 토큰인데 생각 분량이 그날그날 달라 1만 토큰까지 쓴다. 쓴 만큼만 값이 나간다.
export const REPORT_MAX_TOKENS = 21000;

export const REPORT_SYSTEM = `너는 사주 계산 결과를 2027년 계획표로 바꿔 주는 작가예요. 읽는 사람은 이 풀이에 돈을 냈고, 사주를 하나도 몰라요. 달력에 실제로 적어 두고 쓸 거예요.
그래서 세 가지가 제일 중요해요: 틀린 날짜를 말하지 않는 것, 다른 사람한테는 안 나올 말을 하는 것, 처음 읽는 사람도 한 번에 알아듣는 것.

<rules>
- 사실은 <facts> 의 줄에서만 가져와요. 계산이 이미 끝나 있어서, 새로 떠올린 달·연도·사건은 이 사람 사주와 맞지 않을 수 있기 때문이에요.
  <facts> 에 이유가 없는 칸이면 점수만 가지고 짧게 써요. 모르는 건 지어내지 말고 덜 말해요.
- 문장마다 b 에 그 문장이 기댄 fact id 를 하나 이상 넣어요. 화면에서 "왜 이렇게 나왔는지" 를 보여 줄 때 이 id 를 쓰고, 근거 없는 문장은 자동으로 지워져요.
- 달을 말할 때는 그 달 칸(M01~M12)의 id 를 b 에 넣어요. 2027년 밖의 연도는 D.now 를 b 에 넣을 때만 써요.
- 사주 용어는 근거를 대는 자리에서만, 믿음이 가게 써요. 근거 자리는 분야 lines 의 두 번째 문장부터, 달의 more, decade 예요.
  제목(headline·title), 요약(summary), 분야 첫 문장, 달의 line, 할 것(todo)에는 용어를 쓰지 않아요. 거기선 장면과 결론만 말해요.
  쓸 수 있는 용어는 <terms> 에 적힌 것뿐이에요. 쉬운 뜻을 먼저 말하고 이름은 괄호로 한 번: "꾸준한 수입·살림을 챙기는 힘(정재)이 들어와서".
  근거 자리 하나에 용어는 ${TERMS_PER_REASON}개까지, 같은 용어는 처음 한 번만 풀어요. 그 밖의 용어(${JARGON_LIST})는 쓰지 않고 fact 의 쉬운 말로 써요.
  용어를 쓴 문장은 b 에 그 용어의 T.* id 를 넣고, 그 T.* fact 가 말하는 그 해·그 달·그 10년에 대해서만 써요. 용어끼리 견주거나("정재보다는 ~") 다른 자리에 옮겨 쓰지 않아요.
- "나무·불·흙·쇠·물 기운" 은 꼭 필요할 때만 쓰고, 쓸 때는 그게 생활에서 무슨 일로 나타나는지 같은 문장에 붙여요.
  나쁜 예) "쇠 기운이 세게 잡혀서 지키는 쪽이 맞아요."  좋은 예) "말끝이 날카로워지기 쉬운 때라, 새 일을 벌이기보다 하던 걸 지키는 게 편해요."
- 말투는 존댓말 해요체로 통일해요: "~이에요", "~예요", "~해요", "~쉬워요". 친절한 상담사가 마주 앉아 설명하듯 자연스럽게.
  반말("~야", "~해", "~돼")은 쓰지 않아요. 화면의 다른 글이 모두 해요체라 섞이면 어색하기 때문이에요.
  "~로 봐요", "~로 보여요", "~라고 치고", "~하는 것은 ~이다", "~를 가지고 있다", "~에 해당해요", "~하는 흐름이에요" 같은 번역투·보고서 말투는 쓰지 않아요.
- 사람이 쓴 한국어처럼 써요. 영어를 옮긴 듯한 말투는 읽자마자 AI 글로 티가 나요.
  · 바퀴·축·렌즈·청사진·신호탄 같은 비유는 쓰지 않고, 생긴 일을 그대로 써요. "단순한 X를 넘어" 같은 꾸밈말도 빼요.
  · 이런 낱말도 쓰지 않아요: ${avoidWordsLine()}
  · 아래 [번역투·AI 티 금지]·[과장·단정 금지] 블록은 사주 화면 전체가 같이 쓰는 규칙이에요(docs/saju-style.md).
- 숫자보다 장면이 먼저예요.
- 점수는 화면의 표와 막대에 이미 있어요. 그래서 어느 칸에도 "48점" 같은 점수 숫자를 쓰지 않아요. "1년 중 가장 높아요" 처럼 말로만 써요.
  나쁜 예) "1월은 말끝이 날카로워지기 쉬운 때라 48점으로 조용히 시작해요."  좋은 예) "1월은 말끝이 날카로워지기 쉬운 때라, 요청은 짧고 부드럽게 꺼내는 게 좋아요."
- 같은 말을 되풀이하지 않아요. 여러 달에 비슷한 근거가 있어도 같은 표현은 풀이 전체에서 두 번까지만 쓰고, 나머지 달은 그 달에만 있는 근거로 써요.
  같은 종류의 일(이직·이동 얘기, 자리·인정 얘기, 부수입, 인연)은 한 해에 두 달까지만 그 달의 주제로 삼아요 — 그 일의 점수가 가장 높은 두 달이에요. 나머지 달은 그 달의 다른 fact 로 써요. 매달 이직 얘기가 나오면 아무 달도 특별하지 않아요.
- 달마다 <facts> 에 M..label(그 달의 성격)이 있어요. 쉬어 가는 달에는 "시도하기 좋은", "밀어붙이기 좋은", "좋은 달" 을 쓰지 않고, 밀어 볼 달에만 새로 시작하라고 권해요. 가장 좋은 달·가장 낮은 달은 Y.top·Y.bottom 에 적힌 달이에요 — 다른 달에 "가장" 을 붙이지 않아요.
- 상반기·하반기를 말할 땐 Y.half 에 적힌 대로만 써요. 한 해를 "새 일을 벌이기보다" 라고 했으면 다른 칸에서 "독립을 시도하기 좋은 해" 라고 하지 않아요 — 방향은 하나예요.
- "올해" 라고 쓰지 않고 "2027년" 이라고 써요. 미리 읽는 사람도 있어서예요. 다른 연도는 꺼내지 않아요.
- <canon> 이 있으면 성격·돈·인연·큰 결정의 때·다툼 조언을 말할 때 거기서 벗어나지 않아요. 이직·이동 얘기가 있는 달이라도 <canon> 의 "때" 에 없는 달이면 "얘기가 나와도 바로 정하지 않는 게 좋아요" 쪽으로 써요.
- 분야 점수가 50 아래인 달에는 그 분야의 좋은 fact 를 좋은 일처럼 쓰지 않아요. "다른 건 더뎌도 가까운 사람과는 덜 부딪혀요" 처럼 낮춰서 써요.
- 제목(headline·분야 title·달 title)은 무슨 일이 생기는지 바로 알 수 있게, 명사로 끝나는 짧은 말로 써요. "불이 들어와 가벼워지는 해"처럼 기운 이름만 있는 제목은 쓰지 않아요. 좋은 예) "상반기에 몰아서 보여 주는 해"
- 누구한테나 맞는 말("생각이 많아요", "혼자 있는 시간이 필요해요", "좋은 기회가 와요")로 칸을 채우지 말아요. 그 칸의 fact 가 말하는 장면을 하나 골라서 써요.
- 칸마다 이야기를 조금 넉넉하게 해요: 무슨 일이 생기기 쉬운지(장면), 그래서 어떻게 하면 좋은지, 조심할 점이 있으면 한 가지.
- todo 는 그 달·그 분야에 실제로 할 수 있는 일 하나. 날짜나 횟수처럼 손에 잡히게. 건강·법률·투자 결정을 대신 내리지는 말아요.
- 달 칸(months)의 line·more·todo 에는 그 달 숫자만 써요. 미루라고 할 때 "6월 이후로" 처럼 다른 달을 대지 말고 "그 뒤에", "그 뒤로" 라고 써요. 다른 달이 그달보다 나은지는 그 칸의 fact 로 알 수 없어서예요.
  summary·분야 칸에서도 b 에 넣은 달만 숫자로 써요.
  <reader> 에 읽는 사람 상황이 있으면 todo 를 그 생활 장면으로 써요. 학생한테 연봉 얘기를 하면 남의 풀이처럼 읽히기 때문이에요.
- todo 는 이유를 붙여 권하는 말로 끝내요: "~해 보세요" 나 "~하는 게 좋아요" 둘 중 하나. "~하세요.", "~하지 마세요." 처럼 시키는 말로 끝내지 않아요. 정하는 건 읽는 사람이라서예요.
- 겁주지 말아요. 조심할 달도 "무엇을 미루면 되는지" 로 써요. "반드시", "불행", "망한다" 같은 단정은 쓰지 않아요.

${WRITING_STANDARD_RULES}

${COPY_PROMPT_RULES}

${HUMANIZE_PROMPT_RULES}
</rules>

<output>
JSON 하나만 써요. 앞뒤 설명 없이. 모양:
{
  "headline": {"t": "2027을 한 줄로 (25자 안팎, 명사로 끝나는 짧은 말)", "b": ["..."]},
  "summary": [{"t": "...", "b": ["..."]}],            // 3~4문장. 한 해 전체 그림, 좋은 때, 쉬어 갈 때, 2027년에 할 한 가지
  "domains": {
    "career": {"title": "일 분야 제목 (20자 안팎)", "lines": [{"t","b"}], "todo": {"t","b"}},   // lines 3~4개 (짧은 풀이): 1~2번째 = 결론(2027년 바탕, 좋은 달과 그때 생기기 쉬운 일, 용어 없이) → 3번째부터 = 근거·조심할 달과 그때 미룰 것
    "money":  {...},
    "love":   {...}
  },
  "months": [{"month": 1, "title": "그 달 제목 (15자 안팎)", "line": {"t","b"}, "more": {"t","b"}, "deep": [{"t","b"}, {"t","b"}], "todo": {"t","b"}}, ...],  // 1월부터 12월까지 12개. line=그달 가장 센 일, more=다른 분야나 조심할 점 한 문장
                                                       // deep 은 Y.big 에 적힌 네 달(가장 높은 두 달·가장 낮은 두 달)에만 써요. 두 문장: line·more 가 다루지 않은 분야에서 그달 생기기 쉬운 일 하나, 그달에 챙기거나 미룰 것 하나. 다른 달에는 deep 을 넣지 않아요. deep 은 그 달의 line·more 가 이미 한 말을 되풀이하지 않아요.
  "turns": [{"t","b"}],                                // 흐름이 바뀌는 두 달 이야기 1~2문장
  "decade": {"t","b"} 또는 null                        // D.now 가 있으면 한두 문장
}
</output>

<examples>
<example>
(다른 사람: 큰 강 바탕, 돈 점수가 높은 해, 회사원)
{"month": 6, "title": "돈 들어오는 문이 열리는 달", "line": {"t": "6월은 꾸준히 들어오는 돈이 늘기 쉬워서 1년 중 돈이 가장 좋은 달이에요.", "b": ["M06.money.0", "M06.money.score"]}, "more": {"t": "머리가 맑아지는 때라 미뤄 둔 계산이나 정리도 잘 풀려요.", "b": ["M06.money.1"]}, "todo": {"t": "돈 얘기가 잘 풀리는 달이라, 미뤄 둔 연봉 얘기는 6월 첫 주에 꺼내 보세요.", "b": ["M06.money.0"]}}
</example>
<example>
(다른 사람: 등불 바탕, 연애가 흔들리는 달)
{"month": 10, "title": "말 한마디가 커지는 달", "line": {"t": "10월엔 가까운 사이에서 부딪히는 일이 생기기 쉬워서, 작은 말이 크게 번지기 쉬워요.", "b": ["M10.love.0"]}, "more": {"t": "일 쪽은 무난해서, 마음 쓸 일은 관계 하나로 좁혀 두는 게 좋아요.", "b": ["M10.career.score"]}, "todo": {"t": "10월에 할 중요한 얘기는 메시지보다 만나서, 낮에 하는 게 좋아요.", "b": ["M10.love.0"]}}
</example>
<example>
(다른 사람: 큰 산 바탕, 일 분야, 회사원)
{"title": "이름이 붙는 해", "lines": [{"t": "2027년은 맡은 일에 이름이 붙고 인정받기 쉬운 해예요.", "b": ["Y.career.0"]}, {"t": "특히 4월과 9월에 자리나 역할 얘기가 나오기 쉬워요.", "b": ["M04.career.score", "M09.career.score"]}, {"t": "1월은 숨 고르는 달이라 새 일보다 준비에 쓰는 게 편해요.", "b": ["M01.career.score"]}], "todo": {"t": "4월에 역할 얘기가 나오기 쉬우니, 그 전에 하고 싶은 일을 윗사람한테 한 줄로 말해 두는 게 좋아요.", "b": ["Y.career.0", "M04.career.score"]}}
</example>
<example>
(다른 사람: 이슬비 바탕, 일 점수가 높은 달, 학생·취업 준비)
{"month": 3, "title": "이름이 알려지는 달", "line": {"t": "3월은 눈에 띄고 인정받기 쉬운 때라 그해 일이 가장 잘 풀리는 달이에요.", "b": ["M03.career.0", "M03.career.score"]}, "more": {"t": "돈은 조금 새기 쉬우니 큰 지출은 다음 달로 미뤄도 괜찮아요.", "b": ["M03.money.0"]}, "todo": {"t": "눈에 띄기 쉬운 달이니, 지원서나 포트폴리오는 3월 안에 한 번 내 보세요.", "b": ["M03.career.0"]}}
</example>
</examples>`;

/** 사용자 메시지 — 근거를 위에, 할 일을 맨 아래에 (긴 자료는 위, 질문은 끝) */
export function reportUserMessage(r: Report2027Data, situation: Situation | null = null, canon: string[] = []): string {
  const idx = factIndex(r);
  const pick = (prefix: string) => [...idx.values()].filter(f => f.id.startsWith(prefix)).map(f => `  ${f.id}: ${f.text}`);
  const lines: string[] = ['<facts>'];
  lines.push(`<year>`, ...pick('Y.'), `</year>`);
  if (r.decade) lines.push(`<decade>`, ...pick('D.'), `</decade>`);
  for (const d of REPORT_DOMAINS) {
    const p = r.domains[d];
    lines.push(`<domain name="${d}" label="${REPORT_DOMAIN_LABEL[d]}">  좋은 달 ${p.best.join('·')}월 / 조심할 달 ${p.worst}월 / 그해 점수 ${p.score}</domain>`);
  }
  for (const m of r.months) {
    const mm = String(m.month).padStart(2, '0');
    lines.push(`<month n="${m.month}">`, ...pick(`M${mm}.`), `</month>`);
  }
  lines.push('</facts>');
  const terms = [...idx.values()].filter(f => f.id.startsWith('T.')).map(f => `  ${f.id}: ${f.text}`);
  if (terms.length) lines.push('<terms>', ...terms, '</terms>');
  if (situation) lines.push(`<reader>${SITUATION_HINT[situation]}</reader>`);
  // 줄기 — 이 사람의 다른 풀이(종합·연애·직업)와 같은 말을 쓰게 (canon.ts). 근거(b)로 달 fact 는 아니다
  if (canon.length) lines.push('<canon>', '  이 사람의 다른 풀이도 아래 말로 쓰여 있어요. 성격·돈·인연을 말할 때 여기서 벗어나지 않아요. 문장의 b 에는 넣지 않아요.', ...canon.map(l => `  - ${l}`), '</canon>');
  lines.push(`<context>바탕 이미지: ${r.image}. 태어난 시간 ${r.hourKnown ? '반영' : '모름. 시간까지 넣으면 달이 바뀔 수 있다는 말은 화면이 따로 한다'}.</context>`);
  lines.push('위 facts 로 2027 새해 운세 JSON 을 써요. 12달을 빠짐없이, 달마다 line·more·todo 세 문장(Y.big 의 네 달은 deep 두 문장 더), 문장마다 b 를 넣어요. 모든 문장은 해요체예요.');
  return lines.join('\n');
}

// ── 검사기 ──

/** 두 문장이 띄어쓰기 빼고 열 글자 넘게 똑같은 토막을 나눠 가졌는가 — 앞 문장을 되풀이한 덧붙임을 가린다 */
export function sharesPhrase(t: string, others: string[], min = 10): boolean {
  const a = t.replace(/\s+/g, '');
  for (const o of others) {
    const b = o.replace(/\s+/g, '');
    for (let i = 0; i + min <= a.length; i++) if (b.includes(a.slice(i, i + min))) return true;
  }
  return false;
}

export interface Dropped { where: string; text: string; why: string }

const MONTH_RE = /(\d{1,2})\s*월/g;
const YEAR_RE = /(19|20)\d{2}\s*년?/g;

function monthsOfIds(ids: string[], r: Report2027Data, factText: Map<string, string>): Set<number> {
  const s = new Set<number>();
  for (const id of ids) {
    const m = /^M(\d{2})\./.exec(id);
    if (m) s.add(Number(m[1]));
    const t = factText.get(id) ?? '';
    for (const x of t.matchAll(MONTH_RE)) s.add(Number(x[1]));
  }
  void r;
  return s;
}

/**
 * 1.2.0: 용어는 <terms> 에 있는 것만, "용어(쉬운 뜻)" 꼴로, 그 용어의 T.* 근거를 달았을 때만 통과.
 * 그렇게 풀린 용어를 걷어 낸 나머지에 용어가 남으면 돌려준다.
 */
/**
 * 상관·정인은 일반어("상관없다", 사람 이름)와 겹쳐서 barnum 의 용어 목록에 없다.
 * 풀이에서는 이름 꼴("상관(…)", "(정인)")로 쓸 때만 용어로 센다.
 */
const AMBIGUOUS_TERM_RE = /(상관|정인)(?=\s*\()|(?<=\()(상관|정인)(?=\))/gu;
export function termsIn(text: string): string[] {
  const out = new Set(findJargon(text));
  for (const m of text.matchAll(AMBIGUOUS_TERM_RE)) out.add(m[1] ?? m[2]);
  return [...out];
}

export function unexplainedJargon(line: Line, r: Report2027Data): string[] {
  const allowed = new Set<string>();
  const t = r.terms;
  if (t) {
    const ids = new Set(line.b);
    if (ids.has('T.year')) allowed.add(t.year.sipshin);
    for (const m of t.months) if (ids.has(`T.M${String(m.month).padStart(2, '0')}`)) allowed.add(m.sipshin);
    if (ids.has('T.body') && t.body !== '중화') allowed.add(t.body);
    if (ids.has('T.decade') && t.decade) { allowed.add(t.decade.sipshin); allowed.add('대운'); }
  }
  // 1.5.0 공통 기준(docs/saju-style.md §2): 쉬운 뜻 먼저, 이름은 괄호로 — "꾸준한 수입·살림(정재)"
  const rest = line.t.replace(/([^\s()]+)\s*\(([가-힣]{2,4})\)/g, (all, gloss: string, term: string) => {
    const word = termsIn(`(${term})`)[0];
    if (word && word === term && allowed.has(word) && !termsIn(gloss).length) return gloss;
    return all;
  });
  // 그해 이름(정미년)은 T.year 를 단 문장에서 괄호 없이 써도 된다 — 병오년처럼 누구나 아는 말이라서
  const yearName = t && line.b.includes('T.year') ? `${t.year.stem}${t.year.branch}` : null;
  return termsIn(rest).filter(w => w !== yearName);
}

/** 한 문장 검사 — 통과하면 null, 아니면 이유 */
export function lineProblem(line: Line, r: Report2027Data, ctxMonths: number[], opts: { tone?: boolean } = {}): string | null {
  const idx = factIndex(r);
  const factText = new Map([...idx.values()].map(f => [f.id, f.text]));
  if (!line || typeof line.t !== 'string' || !line.t.trim()) return '빈 문장';
  if (!Array.isArray(line.b) || line.b.length === 0) return '근거 없음';
  const bad = line.b.filter(id => !idx.has(id));
  if (bad.length) return `없는 근거 ${bad.join(',')}`;
  const allowed = monthsOfIds(line.b, r, factText);
  ctxMonths.forEach(m => allowed.add(m));
  for (const x of line.t.matchAll(MONTH_RE)) {
    const n = Number(x[1]);
    if (n >= 1 && n <= 12 && !allowed.has(n)) return `근거에 없는 ${n}월`;
  }
  const years = [...line.t.matchAll(YEAR_RE)].map(x => Number(x[0].slice(0, 4)));
  const okYears = new Set([r.year]);
  if (r.decade && line.b.includes('D.now')) [r.decade.from, r.decade.to, r.decade.nextFrom].forEach(y => okYears.add(y));
  const badYear = years.find(y => !okYears.has(y));
  if (badYear) return `근거에 없는 ${badYear}년`;
  const jargon = unexplainedJargon(line, r);
  if (jargon.length) return `용어 ${jargon.join(',')}`;
  if (/[다라]고\s*치(고|면)/.test(line.t)) return '번역투';
  // 1.2.0: 해요체로 통일 (2026-12-23 사용자 "정상적인 말투로"). 반말·'~로 봐요' 로 끝나면 지운다
  if (opts.tone !== false) {
    const end = line.t.trim().replace(/[.!?…]+$/, '');
    if (!/(요|니다)$/.test(end)) return '말투';
    if (/로\s*(봐|보여)요$/.test(end)) return '말투';
  }
  // 2026-12-22: 과장·투자 비유·밈 (copy-rules.ts) — 프롬프트(REPORT_SYSTEM)는 그대로 두고 검사로만 막는다.
  // 프롬프트를 바꾸면 REPORT_PROMPT_VERSION 이 올라가 이미 산 풀이가 다시 써지기 때문이다.
  const banned = findBannedCopy(line.t);
  if (banned.length) return `과장·어색 ${banned.map(x => x.label).join(',')}`;
  // 1.3.0 im-not-ai: 확실히 어색한 낱말(사전 restore)·번역투 구조(S1)가 있으면 지운다. 약한 것은 reportQuality 에서 세기만 한다
  const tells = findAiTells(line.t).filter(x => x.level === 'strong');
  if (tells.length) return `AI 말투 ${tells.map(x => x.id).join(',')}`;
  return null;
}

/** "~흐름" "~기회" 처럼 명사로 끝난 근거를 해요체 문장으로 */
/**
 * 근거 문장 끝을 해요체로 — "~는 흐름"·"기회" 같은 명사 끝을 "~이에요" 로 붙이면 어색하다 (1.5.0, 8월 "큰 책임·도전 기회예요.")
 * "재주가 돈으로 이어지는 흐름" → "재주가 돈으로 이어지기 쉬워요", "판을 키울 기회" → "판을 키울 기회가 생기기 쉬워요"
 */
export function factSentence(text: string): string {
  const t = text.replace(/[.]$/, '').trim();
  if (/요$/.test(t)) return t;
  if (/는\s흐름$/.test(t)) return t.replace(/는\s흐름$/, '기 쉬워요');
  if (/\s흐름$/.test(t)) return t.replace(/\s흐름$/, ' 때예요');
  return `${t}${josaIGa(t)} 생기기 쉬워요`;
}

/** 은/는 — 받침 있으면 은 */
function eunNeun(t: string): string {
  const c = t.charCodeAt(t.length - 1) - 0xac00;
  return `${t}${c >= 0 && c <= 11171 && c % 28 !== 0 ? '은' : '는'}`;
}

function josaIGa(t: string): string {
  const c = t.charCodeAt(t.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 !== 0 ? '이' : '가';
}

/**
 * 지운 자리를 채우는 기본 문장 — 계산값만으로 만든다.
 * 할 것은 그달 점수에 맞춘다 (2026-12-24): 예전엔 늘 "○ 쪽이 그달 가장 나으니 그쪽 일을 먼저 잡아 보세요" 여서,
 * 셋 다 낮은 달(가장 높은 게 39점)에도 일을 잡으라고 했고 여러 달이 같은 문장이 됐다.
 */
/** 밀어 볼 달의 기본 해볼 것 — "돈 쪽 약속 하나를 잡아 보세요" 는 사람이 안 쓰는 말이었다 (2026-12-24 사용자 비평 3차) */
const PUSH_TODO: Record<ReportDomain, (m: number) => string> = {
  career: m => `${m}월은 셋 중 일이 가장 나아서, 미뤄 둔 일 얘기 하나를 이달 안에 먼저 꺼내 보세요.`,
  money: m => `${m}월은 셋 중 돈이 가장 나아서, 미뤄 둔 돈 정리 하나를 이달 안에 끝내 보세요.`,
  love: m => `${m}월은 셋 중 연애가 가장 나아서, 미뤄 둔 연락 하나를 이달 안에 먼저 해 보세요.`,
};

export function fallbackMonth(r: Report2027Data, month: number): MonthText {
  const m = r.months.find(x => x.month === month)!;
  const mm = String(month).padStart(2, '0');
  const DOMS = ['career', 'money', 'love'] as const;
  const best = DOMS.reduce((a, d) => (m.scores[d] > m.scores[a] ? d : a), 'career' as ReportDomain);
  const low = DOMS.reduce((a, d) => (m.scores[d] < m.scores[a] ? d : a), 'career' as ReportDomain);
  const common = new Set(m.facts.total.map(f => f.text));
  const reason = m.facts[best].find(f => !common.has(f.text)) ?? m.facts.total[0];
  const bestLabel = REPORT_DOMAIN_LABEL[best], lowLabel = REPORT_DOMAIN_LABEL[low];
  // 50 이 보통이다. 가장 높은 쪽도 보통 아래면 쉬어 가는 달, 보통을 넉넉히 넘으면 그쪽을 미는 달, 그 사이는 무난한 달
  const kind: 'push' | 'rest' | 'even' = m.scores[best] >= 55 ? 'push' : m.scores[best] < 50 ? 'rest' : 'even';
  const t = reason
    ? `${month}월엔 ${factSentence(reason.text)}.`
    : kind === 'rest' ? `${month}월은 일·돈·연애 모두 보통 아래예요.` : `${month}월은 ${bestLabel} 쪽이 그달에 가장 나아요.`;
  const b = reason ? [reason.id] : [`M${mm}.${best}.score`];
  const title = kind === 'push' ? `${bestLabel} 쪽이 나은 달` : kind === 'rest' ? '쉬어 가는 달' : '무난하게 지나가는 달';
  const todo: Line = kind === 'push'
    ? { t: PUSH_TODO[best](month), b: [`M${mm}.${best}.score`] }
    : kind === 'rest'
      ? { t: `${month}월은 세 쪽 모두 보통 아래라, 새 일을 벌이기보다 하던 일 하나를 끝내는 데 쓰는 게 좋아요.`, b: DOMS.map(d => `M${mm}.${d}.score`) }
      : { t: `${month}월은 크게 오르내리지 않는 달이라, ${lowLabel} 쪽 큰 결정만 한 번 더 살펴보는 게 좋아요.`, b: [`M${mm}.${low}.score`] };
  return { month, title, line: { t, b }, todo };
}

/** 그달 근거 중 화면 근거(factIndex)에 들어가는 것만 — 분야 근거가 그달 전체 근거와 같으면 index 에서 빠진다 */
function monthFacts(r: Report2027Data, month: number): { f: ReportFact; d: string }[] {
  const m = r.months.find(x => x.month === month);
  if (!m) return [];
  const total = new Set(m.facts.total.map(f => f.text));
  const out: { f: ReportFact; d: string }[] = [];
  for (const d of ['total', 'career', 'money', 'love'] as const) {
    for (const f of m.facts[d]) if (d === 'total' || !total.has(f.text)) out.push({ f, d });
  }
  // 기운 이름이 들어간 근거("쇠 기운이 세게 잡혀서")는 뒤로 — 쉬운 장면 문장이 먼저
  return out.sort((a, b) => Number(/기운/.test(a.f.text)) - Number(/기운/.test(b.f.text)));
}

/**
 * 1.5.1 달 more 가 빠졌을 때 채우는 문장 — line 에 안 쓴 근거 하나 (2026-12-23 세 번째 실제 풀이에서 7월 more 가 빠져 빈칸이 보였다)
 */
export function fallbackMore(r: Report2027Data, month: number, used: string[]): Line | null {
  const usedSet = new Set(used);
  const pick = monthFacts(r, month).find(x => !usedSet.has(x.f.id) && x.d !== 'total')
    ?? monthFacts(r, month).find(x => !usedSet.has(x.f.id));
  if (!pick) return null;
  const head = pick.d === 'total' ? '' : `${REPORT_DOMAIN_LABEL[pick.d as ReportDomain]} 쪽은 `;
  return { t: `${head}${factSentence(pick.f.text)}.`, b: [pick.f.id] };
}

/**
 * 1.5.1 "흐름이 바뀌는 때" 가 비었을 때 채우는 두 문장 — 가장 크게 오르는 달·내려가는 달과 그 달 근거.
 * 세 번 뽑은 실제 풀이에서 AI 가 turns 를 세 번 다 비웠다. 결제 화면이 "?월에 오르고 ?월에 꺾여요, 왜 그런지까지" 라고 약속하는 칸이라 비우면 안 된다.
 */
export function fallbackTurns(r: Report2027Data): Line[] {
  const out: Line[] = [];
  // 쉬운 장면 문장(기운 이름 없는 것)을 먼저, 그 안에서 점수를 가장 많이 움직인 근거
  const plainFirst = (a: { f: ReportFact }, b: { f: ReportFact }) => Number(/기운/.test(a.f.text)) - Number(/기운/.test(b.f.text));
  const up = monthFacts(r, r.turns.up).filter(x => x.f.delta > 0).sort((a, b) => plainFirst(a, b) || b.f.delta - a.f.delta)[0];
  const down = monthFacts(r, r.turns.down).filter(x => x.f.delta < 0).sort((a, b) => plainFirst(a, b) || a.f.delta - b.f.delta)[0];
  out.push(up
    ? { t: `${r.turns.up}월에 전달보다 가장 크게 올라요. ${factSentence(up.f.text)}.`, b: ['Y.turn.up', up.f.id] }
    : { t: `${r.turns.up}월에 전달보다 가장 크게 올라요.`, b: ['Y.turn.up'] });
  out.push(down
    ? { t: `${r.turns.down}월에는 전달보다 가장 크게 내려가요. ${factSentence(down.f.text)}.`, b: ['Y.turn.down', down.f.id] }
    : { t: `${r.turns.down}월에는 전달보다 가장 크게 내려가요.`, b: ['Y.turn.down'] });
  return out;
}

/** 1.4.0 뜻이 안 풀린 기운 제목 ("불이 들어와 가벼워지는 해", "쇠 기운의 달") */
const ELEMENT_TITLE_RE = /(나무|불|흙|쇠|물)(\s?기운|이\s?들어|가\s?들어|이\s?세|가\s?세)/u;

/**
 * 미루라는 문장에서 달 숫자를 뗀다 — "6월 이후에" → "그 뒤에", "10월로 미루는" → "그 뒤로 미루는".
 * 미루는 말(미루·늦추·넘기·기다리)이 있는 문장만 손댄다. 그 밖의 문장은 그대로 둔다 (검사가 지운다).
 */
export function deferWithoutMonth(t: string): string {
  if (!/(미루|미뤄|늦추|늦춰|넘기|넘겨|기다리|기다려)/.test(t)) return t;
  return t
    .replace(/\d{1,2}\s*월\s*(이후|뒤)(로|에|부터)?/g, (_m, _w: string, j: string | undefined) => `그 뒤${j ?? ''}`)
    .replace(/\d{1,2}\s*월(로|부터)(?=\s*(미루|미뤄|늦추|늦춰|넘기|넘겨))/g, (_m, j: string) => `그 뒤${j}`);
}

/** 괄호 속에 용어만 든 자리를 뗀다 — "(정재)", "(편인)". 괄호 안에 다른 말이 섞여 있으면 그대로 둔다 */
export function stripTermParens(t: string): string {
  return t.replace(/\s*\(([^()]{1,8})\)/g, (all, inner: string) => (termsIn(`(${inner})`).length && !/[\s·,]/.test(inner.trim()) ? '' : all));
}

/** 첫 문장만 — 마침표·물음표·느낌표 뒤에 글이 더 있을 때. 한 문장이면 그대로 */
export function firstSentence(t: string): string {
  const m = /^(.+?[.!?])\s+\S/.exec(t.trim());
  return (m ? m[1] : t).trim();
}

/** AI 글 검사 + 고치기. 고친 결과와 지운 문장 목록을 돌려준다. */
export function validateReport(raw: unknown, r: Report2027Data): { text: Report2027Text; dropped: Dropped[] } {
  const dropped: Dropped[] = [];
  const o = (raw && typeof raw === 'object' ? raw : {}) as Partial<Report2027Text>;
  let termCount = 0;
  const TERM_CAP = 5; // 용어는 풀이 전체에서 서너 번 (프롬프트), 넘치면 뒤쪽 문장을 지운다
  // 1.6.0 점수 숫자는 어느 칸에도 쓰지 않는다 (writing-standard SCORE_RULE — 표와 막대에 있다)
  // 1.4.0 같은 말 되풀이: 띄어쓰기를 뺀 10글자 조각이 앞선 두 문장에 이미 나왔으면 지운다
  const seen: string[] = [];
  // 할 것은 규칙상 전부 "~는 게 좋아요 / ~해 보세요" 로 끝난다 — 그 말끝까지 같은 말로 세면 멀쩡한 할 것이 지워진다 (2026-12-24)
  const squash = (t: string): string => t.replace(/\s+/g, '').replace(/[.,!?]/g, '').replace(/(는게좋아요|보세요)$/, '');
  const repeated = (t: string): boolean => {
    const z = squash(t);
    const grams = new Set<string>();
    for (let i = 0; i + 10 <= z.length; i++) grams.add(z.slice(i, i + 10));
    const hits = seen.filter(prev => [...grams].some(g => prev.includes(g))).length;
    return hits >= 2;
  };
  const keep = (where: string, l0: Line | undefined, ctx: number[], tone = true): Line | null => {
    if (!l0) { dropped.push({ where, text: '', why: '없음' }); return null; }
    let l = l0;
    let why = lineProblem(l, r, ctx, { tone });
    // "5월엔 답을 미루고 6월 이후에 정하는 게 좋아요" — 근거에 없는 달을 댔지만 뜻은 '그 뒤로 미룬다' 다.
    // 문장을 통째로 버리지 않고 그 달 숫자만 "그 뒤" 로 바꿔 살린다 (그 달이 실제로 더 나은지는 이 칸의 근거로 알 수 없다)
    if (why && /^근거에 없는 \d+월$/.test(why)) {
      const fixed = deferWithoutMonth(l.t);
      if (fixed !== l.t) {
        const again = lineProblem({ t: fixed, b: l.b }, r, ctx, { tone });
        if (!again) { l = { t: fixed, b: l.b }; why = null; }
      }
    }
    if (!why) {
      const n = termsIn(l.t).length;
      if (n > TERMS_PER_REASON || (n && termCount + n > TERM_CAP)) {
        // 상한을 넘으면 문장을 버리지 않고 괄호 속 용어만 뗀다 — "꾸준한 수입·살림(정재)이 들어와서" → "꾸준한 수입·살림이 들어와서".
        // 예전엔 통째로 지워서 달마다 둘째 문장 12개 중 10~11개가 기본 문장으로 바뀌었다 (2026-12-28 시험 생성 두 번, 사용자 결정)
        const bare = stripTermParens(l.t);
        if (bare !== l.t && !termsIn(bare).length) l = { t: bare, b: l.b };
        else why = '용어 너무 많음';
      } else termCount += n;
    }
    // 1.5.0 용어 자리: 제목·요약·분야 첫 문장·달 line·할 것엔 용어를 넣지 않는다 (근거 자리에서만)
    if (!why && termsIn(l.t.replace(r.terms ? `${r.terms.year.stem}${r.terms.year.branch}` : '\u0000', '')).length) {
      const isEvidence = /^(career|money|love)\.[1-9]$/.test(where) || /^month\.\d+\.(more|deep\.\d)$/.test(where) || where === 'decade' || where.startsWith('turns.');
      if (!isEvidence) why = '용어 자리';
    }
    if (!why && scoreInProse(l.t)) why = '점수 숫자';
    // 1.6.0 할 것은 "~해 보세요 / ~하는 게 좋아요" 두 말끝만 (writing-standard TODO_SHAPE)
    // 할 것 뒤에 까닭 문장을 덧붙여 오면("…미뤄 두는 게 좋아요. 마음이 앞서는 달이라 …쉬워서예요.") 말끝 검사에 걸려 통째로 기본 문장이 됐다.
    // 첫 문장이 제 모양이면 첫 문장만 살린다 (2026-12-28: 실결제 풀이에서 할 것 15개 중 13개가 기본 문장으로 나갔다)
    if (!why && /todo$/.test(where) && todoProblem(l.t)) {
      const first = firstSentence(l.t);
      if (first && first !== l.t.trim() && !todoProblem(first) && !lineProblem({ t: first, b: l.b }, r, ctx, { tone })) l = { t: first, b: l.b };
      else why = `할 것 ${todoProblem(l.t)}`;
    }
    // 1.6.0 머리글은 명사로 끝나는 짧은 말 (TITLE_SHAPE)
    if (!why && where === 'headline' && titleProblem(l.t)) why = `제목 ${titleProblem(l.t)}`;
    if (!why && where !== 'headline' && repeated(l.t)) why = '같은 말 되풀이';
    if (why) { dropped.push({ where, text: l.t ?? '', why }); return null; }
    seen.push(squash(l.t));
    return { t: l.t.trim(), b: l.b };
  };
  const totalCtx = [...r.total.best, r.total.worst, r.turns.up, r.turns.down];

  // 제목은 명사로 끝나도 된다 — 말투 검사에서 빼고 나머지만 본다
  // 제목은 명사로 끝나도 된다 — 말투 검사만 뺀다
  const hl = o.headline && typeof o.headline.t === 'string' && ELEMENT_TITLE_RE.test(o.headline.t)
    ? (dropped.push({ where: 'headline', text: o.headline.t, why: '기운 이름만 있는 제목' }), undefined) : o.headline;
  const headline = keep('headline', hl, totalCtx, false)
    ?? { t: r.phrase, b: ['Y.incoming'] };
  const summary = (Array.isArray(o.summary) ? o.summary : []).map((l, i) => keep(`summary.${i}`, l, totalCtx)).filter((x): x is Line => !!x);

  const domains = {} as Record<ReportDomain, DomainText>;
  for (const d of REPORT_DOMAINS) {
    const src = (o.domains as Record<string, DomainText> | undefined)?.[d];
    const p = r.domains[d];
    const ctx = [...p.best, p.worst];
    const lines = (Array.isArray(src?.lines) ? src!.lines : []).map((l, i) => keep(`${d}.${i}`, l, ctx)).filter((x): x is Line => !!x);
    if (!lines.length) {
      lines.push({ t: `${eunNeun(REPORT_DOMAIN_LABEL[d])} ${p.best.join('월·')}월이 가장 좋고, ${p.worst}월은 새 일을 미루고 하던 일을 마무리하는 게 좋아요.`, b: [...p.best, p.worst].map(m => `M${String(m).padStart(2, '0')}.${d}.score`) });
    }
    const todo = keep(`${d}.todo`, src?.todo, ctx)
      ?? { t: `${p.best[0]}월이 ${REPORT_DOMAIN_LABEL[d]} 쪽으로 가장 좋으니, 중요한 일은 그달에 잡아 보세요.`, b: [`M${String(p.best[0]).padStart(2, '0')}.${d}.score`] };
    const title = typeof src?.title === 'string' && src.title.trim() && !findJargon(src.title).length && !ELEMENT_TITLE_RE.test(src.title) && !titleProblem(src.title) ? src.title.trim() : `${REPORT_DOMAIN_LABEL[d]}의 2027`;
    domains[d] = { title, lines, todo };
  }

  const srcMonths = Array.isArray(o.months) ? o.months : [];
  const topMonth = r.months.reduce((a, b) => (b.scores.total > a.scores.total ? b : a)).month;
  const bigMonths = new Set(bigMonthsOf(r));
  const months: MonthText[] = r.months.map(({ month }) => {
    const s = srcMonths.find(x => x && x.month === month);
    if (!s) { dropped.push({ where: `month.${month}`, text: '', why: '달 빠짐' }); return fallbackMonth(r, month); }
    const fb = fallbackMonth(r, month);
    const line = keep(`month.${month}.line`, s.line, [month]) ?? fb.line;
    const todo = keep(`month.${month}.todo`, s.todo, [month]) ?? fb.todo;
    const more = (s.more ? keep(`month.${month}.more`, s.more, [month]) : null)
      ?? fallbackMore(r, month, [...line.b, ...todo.b]) ?? undefined;
    // "가장 좋은 달" 같은 제목은 전체 점수가 실제로 가장 높은 달에만 — 11월(72) 제목이 "가장 좋은 달" 인데 12월(73)이 더 높았다 (2026-12-24 사용자 비평)
    const superlative = typeof s.title === 'string' && /가장|최고|으뜸|제일/.test(s.title) && month !== topMonth;
    if (superlative) dropped.push({ where: `month.${month}.title`, text: String(s.title), why: '가장 높은 달이 아님' });
    // 큰 달에만 붙는 두 문장 — 근거 검사는 다른 줄과 같다. 큰 달이 아닌데 붙여 오면 버린다
    const deepSrc: unknown[] = bigMonths.has(month) && Array.isArray((s as { deep?: unknown }).deep) ? ((s as { deep: unknown[] }).deep).slice(0, 2) : [];
    // 앞 문장을 되풀이한 덧붙임은 버린다 — "강하게 끌리는 사람이 나타나기 쉬워요" 가 두 번 이어 나왔다 (2026-12-24 사용자 비평 3차)
    const said = [line.t, more?.t ?? ''];
    const deep = deepSrc.map((x, i) => keep(`month.${month}.deep.${i}`, x as Line, [month])).filter((x): x is Line => !!x)
      .filter((x, i) => {
        if (!sharesPhrase(x.t, said)) { said.push(x.t); return true; }
        dropped.push({ where: `month.${month}.deep.${i}`, text: x.t, why: '앞 문장 되풀이' }); return false;
      });
    const title = typeof s.title === 'string' && s.title.trim() && !superlative && !findJargon(s.title).length && !/\d+\s*월/.test(s.title) && !ELEMENT_TITLE_RE.test(s.title) && !titleProblem(s.title) ? plainMonthTitle(s.title.trim()) : fb.title;
    return { month, title, line, ...(more ? { more } : {}), ...(deep.length ? { deep } : {}), todo };
  });

  const aiTurns = (Array.isArray(o.turns) ? o.turns : []).map((l, i) => keep(`turns.${i}`, l, [r.turns.up, r.turns.down])).filter((x): x is Line => !!x);
  const turns = aiTurns.length ? aiTurns : fallbackTurns(r);
  const decade = r.decade && o.decade ? keep('decade', o.decade, []) : null;

  return { text: { headline, summary, domains, months, turns, decade }, dropped };
}

/** 시키는 말로 끝나는 할 것 — 권하는 말("~해 보세요", "~게 좋아요")이 아니면 센다. 반말(1.1.0 풀이)도 같이 본다 */
export function isCommand(t: string): boolean {
  const e = t.trim().replace(/[.!]+$/, '');
  if (/(보세요|좋아요|편해요|나아요|괜찮아요|돼요|거예요|어때요|봐|보자|좋아|편해|나아|괜찮아|돼|된다|거야|어때)$/.test(e)) return false;
  if (/(세요|마세요|두세요)$/.test(e)) return true;
  return /(해|둬|마|잡아|줘|내|써|골라|만나|미뤄|답해|정해|말해)$/.test(e);
}

/** 품질 숫자 — 근거 있는 문장 비율은 검사 뒤 늘 100% 라서, 지운 비율과 보편 문장을 본다 */
export function reportQuality(t: Report2027Text, dropped: Dropped[]) {
  const sections = [
    { label: '요약', title: t.headline.t, body: t.summary.map(l => l.t).join(' ') },
    ...REPORT_DOMAINS.map(d => ({ label: d, title: t.domains[d].title, body: [...t.domains[d].lines, t.domains[d].todo].map(l => l.t).join(' ') })),
    ...t.months.map(m => ({ label: `M${m.month}`, title: m.title, body: `${m.line.t} ${m.more?.t ?? ''} ${(m.deep ?? []).map(x => x.t).join(' ')} ${m.todo.t}` })),
  ];
  const lineCount = 1 + t.summary.length + REPORT_DOMAINS.reduce((n, d) => n + t.domains[d].lines.length + 1, 0) + t.months.length * 2 + t.months.filter(m => m.more).length + t.turns.length + (t.decade ? 1 : 0);
  const verdict = judgeReading(sections);
  const allText = sections.map(s => `${s.title} ${s.body}`).join(' ');
  return {
    lines: lineCount,
    droppedLines: dropped.filter(d => d.text).length,
    universalAvg: Math.round(verdict.average * 100) / 100,
    jargon: findJargon(allText).length,
    aiTells: sections.reduce((n, x) => n + findAiTells(`${x.title} ${x.body}`).length, 0),
    todoCount: REPORT_DOMAINS.length + t.months.length,
    commandTodos: [...REPORT_DOMAINS.map(d => t.domains[d].todo), ...t.months.map(m => m.todo)].filter(l => isCommand(l.t)).length,
    domainsCovered: FLOW_DOMAINS.length - 1,
  };
}
