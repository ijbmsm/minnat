/**
 * 2027 정밀 풀이 — AI 에게 줄 프롬프트, 받은 글의 모양, 근거 검사기. 순수 함수 (호출은 서버 쪽에서).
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
import { findJargon, judgeReading } from './barnum';
import { findBannedCopy } from './copy-rules';
import { JARGON_LIST } from './voice';
import { FLOW_DOMAINS } from './flow';
import {
  REPORT_DOMAINS, REPORT_DOMAIN_LABEL, factIndex,
  type Report2027Data, type ReportDomain,
} from './report2027';

export const REPORT_PROMPT_VERSION = '1.1.0';

/** 결제 직전에 고르는 "지금 상황" — 할 것(todo)을 이 사람 생활에 맞춘다 (2026-12-22 토론: 직장인 말만 나온다는 지적) */
export const SITUATIONS = ['office', 'self', 'student', 'rest'] as const;
export type Situation = typeof SITUATIONS[number];
export const SITUATION_LABEL: Record<Situation, string> = {
  office: '회사 다니는 중', self: '자영업·프리랜서', student: '학생·취업 준비', rest: '쉬는 중',
};
const SITUATION_HINT: Record<Situation, string> = {
  office: '회사원이야. 할 것은 회의·보고·연봉·부서 이동·동료 관계 같은 장면으로 써.',
  self: '자영업자나 프리랜서야. 할 것은 손님·거래처·단가·새 상품·정산·쉬는 날 같은 장면으로 써.',
  student: '학생이거나 취업 준비 중이야. 할 것은 시험·지원서·면접·공부 계획·용돈·친구 관계 같은 장면으로 써. 연봉·단가 얘기는 쓰지 마.',
  rest: '지금 일을 쉬고 있어. 할 것은 다음 일 찾기·배우기·생활비·사람 만나기·몸 돌보기 같은 장면으로 써. 회사 일 전제로 쓰지 마.',
};

/** 한 문장 + 그 문장이 기댄 근거 id */
export interface Line { t: string; b: string[] }

export interface DomainText { title: string; lines: Line[]; todo: Line }
export interface MonthText { month: number; title: string; line: Line; todo: Line }

export interface Report2027Text {
  headline: Line;
  summary: Line[];
  domains: Record<ReportDomain, DomainText>;
  months: MonthText[];
  turns: Line[];
  decade: Line | null;
}

// ── 프롬프트 ──

export const REPORT_SYSTEM = `너는 사주 계산 결과를 2027년 계획표로 바꿔 주는 작가야. 읽는 사람은 이 풀이에 돈을 냈고, 달력에 실제로 적어 두고 쓸 거야.
그래서 두 가지가 제일 중요해: 틀린 날짜를 말하지 않는 것, 그리고 다른 사람한테는 안 나올 말을 하는 것.

<rules>
- 사실은 <facts> 의 줄에서만 가져와. 계산이 이미 끝나 있어서, 네가 새로 떠올린 달·연도·사건은 이 사람 사주와 맞지 않을 수 있기 때문이야.
  <facts> 에 이유가 없는 칸이면 점수만 가지고 짧게 써. 모르는 건 지어내지 말고 덜 말해.
- 문장마다 b 에 그 문장이 기댄 fact id 를 하나 이상 넣어. 화면에서 "왜 이렇게 봤는지" 를 보여 줄 때 이 id 를 쓰고, 근거 없는 문장은 자동으로 지워져.
- 달을 말할 때는 그 달 칸(M01~M12)의 id 를 b 에 넣어. 2027년 밖의 연도는 D.now 를 b 에 넣을 때만 써.
- 읽는 사람은 사주를 모른다. 사주 용어(${JARGON_LIST})는 하나도 쓰지 말고, fact 에 적힌 쉬운 말 그대로 써. 괄호로 용어를 달지도 마.
- 친한 친구한테 카톡 보내듯 반말로 써. 한 문장은 45자 안팎, 생각 하나. 보고서 말투("~하는 경향이 있어", "~에 해당해") 대신 말하듯이.
- 번역투를 쓰지 마. "~라고 치고", "~하는 것은 ~이다", "~를 가지고 있다" 대신 "~면", "~야", "~있어".
- 누구한테나 맞는 말("생각이 많아", "혼자 있는 시간이 필요해", "좋은 기회가 와")로 칸을 채우지 마. 그 칸의 fact 가 말하는 장면을 하나 골라서 써.
- todo 는 그 달·그 분야에 실제로 할 수 있는 일 하나. 날짜나 횟수처럼 손에 잡히게. 건강·법률·투자 결정을 대신 내리지는 마.
  <reader> 에 읽는 사람 상황이 있으면 todo 를 그 생활 장면으로 써. 학생한테 연봉 얘기를 하면 남의 풀이처럼 읽혀서야.
- todo 는 권하는 말로 끝내: "~해 봐", "~하는 게 좋아", "~해 두면 편해". "~해.", "~하지 마." 처럼 시키는 말로 끝내지 마. 정하는 건 읽는 사람이라서야.
- 겁주지 마. 조심할 달도 "무엇을 미루면 되는지" 로 써. "반드시", "불행", "망한다" 같은 단정은 쓰지 마.
</rules>

<output>
JSON 하나만 써. 앞뒤 설명 없이. 모양:
{
  "headline": {"t": "2027을 한 줄로 (25자 안팎)", "b": ["..."]},
  "summary": [{"t": "...", "b": ["..."]}],            // 2~3문장
  "domains": {
    "career": {"title": "일 분야 제목 (20자 안팎)", "lines": [{"t","b"}], "todo": {"t","b"}},   // lines 2~3개
    "money":  {...},
    "love":   {...}
  },
  "months": [{"month": 1, "title": "그 달 제목 (15자 안팎)", "line": {"t","b"}, "todo": {"t","b"}}, ...],  // 1월부터 12월까지 12개
  "turns": [{"t","b"}],                                // 흐름이 바뀌는 두 달 이야기 1~2문장
  "decade": {"t","b"} 또는 null                        // D.now 가 있으면 한 문장
}
</output>

<examples>
<example>
(다른 사람 — 큰 강 바탕, 돈 점수가 높은 해, 회사원)
{"month": 6, "title": "돈 들어오는 문이 열려", "line": {"t": "6월은 꾸준히 들어오는 돈 기운에 필요한 쇠 기운까지 겹쳐서 돈 점수가 1년 중 제일 높아.", "b": ["M06.money.0", "M06.money.1", "M06.money.score"]}, "todo": {"t": "미뤄 둔 연봉 얘기나 단가 인상은 6월 첫 주에 꺼내 봐.", "b": ["M06.money.0"]}}
</example>
<example>
(다른 사람 — 등불 바탕, 연애가 흔들리는 달)
{"month": 10, "title": "말끝이 날카로워지는 달", "line": {"t": "10월엔 가까운 사이 자리와 부딪히는 기운이 들어와서 말 한마디가 크게 번지기 쉬워.", "b": ["M10.love.0"]}, "todo": {"t": "10월에 할 중요한 얘기는 카톡 말고 만나서, 낮에 하는 게 좋아.", "b": ["M10.love.0"]}}
</example>
<example>
(다른 사람 — 큰 산 바탕, 일 분야, 회사원)
{"title": "자리가 생기는 해", "lines": [{"t": "올해는 자리와 인정을 뜻하는 기운이 들어와서 맡는 일에 이름이 붙기 쉬워.", "b": ["Y.career.0"]}, {"t": "4월·9월이 일 점수가 가장 높고, 1월은 숨 고르는 달이야.", "b": ["M04.career.score", "M09.career.score", "M01.career.score"]}], "todo": {"t": "4월 전에 하고 싶은 역할을 윗사람한테 한 줄로 먼저 말해 두면 편해.", "b": ["Y.career.0", "M04.career.score"]}}
</example>
<example>
(다른 사람 — 이슬비 바탕, 일 점수가 높은 달, 학생·취업 준비)
{"month": 3, "title": "이름이 알려지는 달", "line": {"t": "3월은 자리와 인정을 뜻하는 기운이 들어와서 일 점수가 그해 가장 높아.", "b": ["M03.career.0", "M03.career.score"]}, "todo": {"t": "지원서나 포트폴리오는 3월 안에 한 번 내 보는 게 좋아.", "b": ["M03.career.0"]}}
</example>
</examples>`;

/** 사용자 메시지 — 근거를 위에, 할 일을 맨 아래에 (긴 자료는 위, 질문은 끝) */
export function reportUserMessage(r: Report2027Data, situation: Situation | null = null): string {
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
  if (situation) lines.push(`<reader>${SITUATION_HINT[situation]}</reader>`);
  lines.push(`<context>바탕 이미지: ${r.image}. 태어난 시간 ${r.hourKnown ? '반영' : '모름 — 시간까지 넣으면 달이 바뀔 수 있다는 말은 화면이 따로 한다'}.</context>`);
  lines.push('위 facts 로 2027 정밀 풀이 JSON 을 써. 12달을 빠짐없이, 문장마다 b 를 넣어.');
  return lines.join('\n');
}

// ── 검사기 ──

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

/** 한 문장 검사 — 통과하면 null, 아니면 이유 */
export function lineProblem(line: Line, r: Report2027Data, ctxMonths: number[]): string | null {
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
  const jargon = findJargon(line.t);
  if (jargon.length) return `용어 ${jargon.join(',')}`;
  if (/[다라]고\s*치(고|면)/.test(line.t)) return '번역투';
  // 2026-12-22: 과장·투자 비유·밈 (copy-rules.ts) — 프롬프트(REPORT_SYSTEM)는 그대로 두고 검사로만 막는다.
  // 프롬프트를 바꾸면 REPORT_PROMPT_VERSION 이 올라가 이미 산 풀이가 다시 써지기 때문이다.
  const banned = findBannedCopy(line.t);
  if (banned.length) return `과장·어색 ${banned.map(x => x.label).join(',')}`;
  return null;
}

/** 지운 자리를 채우는 기본 문장 — 계산값만으로 만든다 */
export function fallbackMonth(r: Report2027Data, month: number): MonthText {
  const m = r.months.find(x => x.month === month)!;
  const mm = String(month).padStart(2, '0');
  const best = (['career', 'money', 'love'] as const).reduce((a, d) => (m.scores[d] > m.scores[a] ? d : a), 'career' as ReportDomain);
  const reason = m.facts[best][0] ?? m.facts.total[0];
  const t = reason
    ? `${month}월엔 ${reason.text.replace(/요$/, '').replace(/[.]$/, '')}.`.replace(/어\.$/, '어.')
    : `${month}월은 ${REPORT_DOMAIN_LABEL[best]} 점수가 ${m.scores[best]}점으로 그달에 제일 높아.`;
  const b = reason ? [reason.id] : [`M${mm}.${best}.score`];
  return {
    month,
    title: `${REPORT_DOMAIN_LABEL[best]} 쪽이 나은 달`,
    line: { t, b },
    todo: { t: `${month}월 일정은 ${REPORT_DOMAIN_LABEL[best]} 쪽 일을 먼저 잡아 봐.`, b: [`M${mm}.${best}.score`] },
  };
}

/** AI 글 검사 + 고치기. 고친 결과와 지운 문장 목록을 돌려준다. */
export function validateReport(raw: unknown, r: Report2027Data): { text: Report2027Text; dropped: Dropped[] } {
  const dropped: Dropped[] = [];
  const o = (raw && typeof raw === 'object' ? raw : {}) as Partial<Report2027Text>;
  const keep = (where: string, l: Line | undefined, ctx: number[]): Line | null => {
    if (!l) { dropped.push({ where, text: '', why: '없음' }); return null; }
    const why = lineProblem(l, r, ctx);
    if (why) { dropped.push({ where, text: l.t ?? '', why }); return null; }
    return { t: l.t.trim(), b: l.b };
  };
  const totalCtx = [...r.total.best, r.total.worst, r.turns.up, r.turns.down];

  const headline = keep('headline', o.headline, totalCtx)
    ?? { t: `${r.year}, ${r.phrase}`, b: ['Y.incoming'] };
  const summary = (Array.isArray(o.summary) ? o.summary : []).map((l, i) => keep(`summary.${i}`, l, totalCtx)).filter((x): x is Line => !!x);

  const domains = {} as Record<ReportDomain, DomainText>;
  for (const d of REPORT_DOMAINS) {
    const src = (o.domains as Record<string, DomainText> | undefined)?.[d];
    const p = r.domains[d];
    const ctx = [...p.best, p.worst];
    const lines = (Array.isArray(src?.lines) ? src!.lines : []).map((l, i) => keep(`${d}.${i}`, l, ctx)).filter((x): x is Line => !!x);
    if (!lines.length) {
      lines.push({ t: `${REPORT_DOMAIN_LABEL[d]}은 ${p.best.join('월·')}월이 가장 좋고, ${p.worst}월은 한 템포 늦추면 돼.`, b: [...p.best, p.worst].map(m => `M${String(m).padStart(2, '0')}.${d}.score`) });
    }
    const todo = keep(`${d}.todo`, src?.todo, ctx)
      ?? { t: `${p.best[0]}월에 ${REPORT_DOMAIN_LABEL[d]} 쪽 중요한 일을 잡아 봐.`, b: [`M${String(p.best[0]).padStart(2, '0')}.${d}.score`] };
    const title = typeof src?.title === 'string' && src.title.trim() && !findJargon(src.title).length ? src.title.trim() : `${REPORT_DOMAIN_LABEL[d]}의 2027`;
    domains[d] = { title, lines, todo };
  }

  const srcMonths = Array.isArray(o.months) ? o.months : [];
  const months: MonthText[] = r.months.map(({ month }) => {
    const s = srcMonths.find(x => x && x.month === month);
    if (!s) { dropped.push({ where: `month.${month}`, text: '', why: '달 빠짐' }); return fallbackMonth(r, month); }
    const fb = fallbackMonth(r, month);
    const line = keep(`month.${month}.line`, s.line, [month]) ?? fb.line;
    const todo = keep(`month.${month}.todo`, s.todo, [month]) ?? fb.todo;
    const title = typeof s.title === 'string' && s.title.trim() && !findJargon(s.title).length && !/\d+\s*월/.test(s.title) ? s.title.trim() : fb.title;
    return { month, title, line, todo };
  });

  const turns = (Array.isArray(o.turns) ? o.turns : []).map((l, i) => keep(`turns.${i}`, l, [r.turns.up, r.turns.down])).filter((x): x is Line => !!x);
  const decade = r.decade && o.decade ? keep('decade', o.decade, []) : null;

  return { text: { headline, summary, domains, months, turns, decade }, dropped };
}

/** "~해." "~하지 마." 처럼 시키는 말로 끝나는 할 것 — 권하는 말("~해 봐", "~게 좋아")이 아니면 센다 */
export function isCommand(t: string): boolean {
  const e = t.trim().replace(/[.!]+$/, '');
  if (/(봐|보자|좋아|편해|나아|괜찮아|돼|된다|거야|어때)$/.test(e)) return false;
  return /(해|둬|마|잡아|줘|내|써|골라|만나|미뤄|답해|정해|말해)$/.test(e);
}

/** 품질 숫자 — 근거 있는 문장 비율은 검사 뒤 늘 100% 라서, 지운 비율과 보편 문장을 본다 */
export function reportQuality(t: Report2027Text, dropped: Dropped[]) {
  const sections = [
    { label: '요약', title: t.headline.t, body: t.summary.map(l => l.t).join(' ') },
    ...REPORT_DOMAINS.map(d => ({ label: d, title: t.domains[d].title, body: [...t.domains[d].lines, t.domains[d].todo].map(l => l.t).join(' ') })),
    ...t.months.map(m => ({ label: `M${m.month}`, title: m.title, body: `${m.line.t} ${m.todo.t}` })),
  ];
  const lineCount = 1 + t.summary.length + REPORT_DOMAINS.reduce((n, d) => n + t.domains[d].lines.length + 1, 0) + t.months.length * 2 + t.turns.length + (t.decade ? 1 : 0);
  const verdict = judgeReading(sections);
  const allText = sections.map(s => `${s.title} ${s.body}`).join(' ');
  return {
    lines: lineCount,
    droppedLines: dropped.filter(d => d.text).length,
    universalAvg: Math.round(verdict.average * 100) / 100,
    jargon: findJargon(allText).length,
    todoCount: REPORT_DOMAINS.length + t.months.length,
    commandTodos: [...REPORT_DOMAINS.map(d => t.domains[d].todo), ...t.months.map(m => m.todo)].filter(l => isCommand(l.t)).length,
    domainsCovered: FLOW_DOMAINS.length - 1,
  };
}
