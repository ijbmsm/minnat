/**
 * 2027 정밀 풀이의 "계산으로만 나오는" 상세 — 원국 상세표·신강약·십신 묶음·대운 표·일별 달력.
 *
 * 2026-12-23 사용자: 대기업 무료 운세(원국 십신·지장간·12운성, 대운 표, 월별 표, 일별 달력)보다 빈약하면
 * 1,900원에 환불 요청만 들어온다. 그래서 계산으로 되는 건 전부 여기서 만든다. AI 호출 없음 (원가 그대로).
 *
 * 순수 함수: IO 없음.
 */
import { STEM_DATA, BRANCHES, type Branch, type Element, type Sipshin, type Stem } from './constants';
import { getSipshin } from './sipshin';
import { JIJANGGAN } from './advanced';
import { DOHWA_MAP, GUI_MAP, YEOKMA_MAP, gongmangOf, type ChartFacts } from './chart';
import { dayFlow, lifeFlow, monthPillarOf, type FlowDomain, type FlowInput } from './flow';
import { DAEUN_PLAIN, SINSAL_PLAIN, uniqueSinsal } from './plain-flow';
import { chartTraits } from './chart-traits';

// ── 12운성 ──
export const STAGE_NAMES = ['장생', '목욕', '관대', '건록', '제왕', '쇠', '병', '사', '묘', '절', '태', '양'] as const;
export type Stage = typeof STAGE_NAMES[number];
const STAGE_YANG_START: Record<Element, number> = { 목: 11, 화: 2, 토: 2, 금: 5, 수: 8 };
const STAGE_YIN_START: Record<Element, number> = { 목: 6, 화: 9, 토: 9, 금: 0, 수: 3 };

/** 천간 하나가 지지 위에서 어느 단계인지 (12운성). 양간은 순행, 음간은 역행 */
export function twelveStage(stem: Stem, branch: Branch): Stage {
  const { yang, element } = STEM_DATA[stem];
  const bi = BRANCHES.indexOf(branch);
  const start = yang ? STAGE_YANG_START[element] : STAGE_YIN_START[element];
  const off = yang ? (bi - start + 12) % 12 : (start - bi + 12) % 12;
  return STAGE_NAMES[off];
}

/** 12운성 한 낱말 풀이 — 사람의 일생에 빗댄 말 */
export const STAGE_PLAIN: Record<Stage, string> = {
  장생: '막 태어나 자라는 힘', 목욕: '들뜨고 꾸미는 힘', 관대: '자신감이 붙는 때', 건록: '제 몫을 하는 힘',
  제왕: '가장 센 때', 쇠: '힘을 아끼는 때', 병: '기운이 약해진 때', 사: '멈춰 돌아보는 때',
  묘: '안으로 모으는 때', 절: '끊고 새로 시작하는 때', 태: '새 싹이 생기는 때', 양: '조용히 기르는 때',
};

// ── 타입 ──

export type Palace = '시' | '일' | '월' | '년';

export interface PillarDetail {
  palace: Palace;
  stem: Stem;
  branch: Branch;
  /** 일주 천간은 null (나 자신) */
  sipshinStem: Sipshin | null;
  sipshinBranch: Sipshin;
  /** 지장간 — 지지 속에 숨은 천간과 그 십신 */
  hidden: { stem: Stem; sipshin: Sipshin }[];
  /** 12운성 — 일간 기준 */
  stage: Stage;
  /** 이 기둥 지지에 걸린 신살 이름 */
  sinsal: string[];
}

export type TenGodGroup = '비겁' | '식상' | '재성' | '관성' | '인성';
export const TEN_GOD_GROUP_PLAIN: Record<TenGodGroup, string> = {
  비겁: '나·동료', 식상: '표현·재주', 재성: '돈·결과', 관성: '일·책임', 인성: '배움·도움',
};

export interface DaeunRow {
  startAge: number;
  startYear: number;
  stem: Stem;
  branch: Branch;
  sipshinStem: Sipshin;
  sipshinBranch: Sipshin;
  stage: Stage;
  phrase: string;
  score: number;
  /** 2027 이 이 10년 안에 있음 */
  now: boolean;
}

export interface CalendarDay {
  day: number;
  /** 0=일 … 6=토 */
  weekday: number;
  stem: Stem;
  branch: Branch;
  sipshin: Sipshin;
  score: number;
  /** 그날 가장 높은 분야 */
  lead: Exclude<FlowDomain, 'total'>;
  leadScore: number;
  line: string;
  /** 귀인·도화·역마·공망·충·합 */
  tags: string[];
  mark: 'good' | 'bad' | null;
}

export interface CalendarMonth {
  month: number;
  stem: Stem;
  branch: Branch;
  days: CalendarDay[];
}

export interface Report2027Detail {
  pillars: PillarDetail[];
  body: {
    label: '신강' | '신약' | '중화';
    plain: string;
    /** 일간과 같은 오행 + 돕는 오행 세력 (%) */
    selfPct: number;
    yongsin: Element | null;
    gisin: Element | null;
    geok: string;
    trait: string;
    caution: string;
  };
  tenGods: { group: TenGodGroup; count: number }[];
  sinsal: { name: string; line: string }[];
  gongmang: [Branch, Branch];
  daeun: DaeunRow[];
  calendar: CalendarMonth[];
}

// ── 표 ──

const GROUP_OF: Record<Sipshin, TenGodGroup> = {
  비견: '비겁', 겁재: '비겁', 식신: '식상', 상관: '식상', 편재: '재성', 정재: '재성',
  편관: '관성', 정관: '관성', 편인: '인성', 정인: '인성',
};

const YUKHAP: readonly [Branch, Branch][] = [['자', '축'], ['인', '해'], ['묘', '술'], ['진', '유'], ['사', '신'], ['오', '미']];
const CHUNG: readonly [Branch, Branch][] = [['자', '오'], ['축', '미'], ['인', '신'], ['묘', '유'], ['진', '술'], ['사', '해']];
const pairIn = (t: readonly [Branch, Branch][], a: Branch, b: Branch) => t.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

/**
 * 일진 천간 십신 → 그날 한 줄. [좋은 날, 보통, 낮은 날] 세 가지로 나눠 같은 십신이라도 점수에 맞게 말한다.
 * 그날 화면에 보이는 일진 글자와 같은 근거라 "글자와 다른 얘기"가 나오지 않는다.
 */
const DAY_PHRASE: Record<Sipshin, [string, string, string]> = {
  비견: ['내 페이스대로 밀어붙이면 일이 풀리는 날', '내 할 일에만 집중하면 무난한 날', '고집을 조금 내려놓으면 편한 날'],
  겁재: ['같이 뛰는 사람 덕을 보는 날', '사람이 몰리고 견줄 일이 생기는 날', '돈 빌려주는 일은 미루는 게 좋은 날'],
  식신: ['하던 일이 손에 붙고 결과가 보이는 날', '맛있는 거 먹고 쉬어 가기 좋은 날', '일을 벌이기보다 하던 걸 마무리할 날'],
  상관: ['아이디어를 꺼내면 반응이 좋은 날', '말이 앞서기 쉬운 날', '윗사람 앞에서 말을 아끼는 게 좋은 날'],
  편재: ['밖으로 움직일수록 기회가 생기는 날', '약속과 만남이 늘어나는 날', '충동구매를 조심할 날'],
  정재: ['챙긴 만큼 돈이 남는 날', '살림·정리를 하기 좋은 날', '계산을 두 번 확인하면 좋은 날'],
  편관: ['큰일을 맡아도 버틸 힘이 있는 날', '해야 할 일이 몰리는 날', '무리한 약속은 피하는 게 좋은 날'],
  정관: ['약속을 지키면 인정받는 날', '규칙대로 하면 탈이 없는 날', '서류와 일정을 꼼꼼히 볼 날'],
  편인: ['혼자 파고들면 답이 보이는 날', '생각을 정리하기 좋은 날', '생각이 많아져 결정은 미루는 게 좋은 날'],
  정인: ['도와주는 사람이 나타나는 날', '배우거나 자료를 모으기 좋은 날', '남에게 기대기보다 쉬어 갈 날'],
};

/** 그날 지지에 걸린 표시 → 덧붙이는 한 마디 (앞에 온 것 하나만) */
const TAG_LINE: Record<string, string> = {
  귀인: '필요할 때 도와줄 사람이 가까이 있어요',
  충: '약속이 바뀌거나 자리가 흔들리기 쉬워요',
  합: '가까운 사람과 마음이 잘 맞아요',
  도화: '사람들 눈에 잘 띄어요',
  역마: '이동이나 외근이 생기기 쉬워요',
  공망: '기대한 만큼 결과가 남지 않기 쉬워요',
};
const TAG_ORDER = ['충', '귀인', '합', '공망', '역마', '도화'];

const BODY_PLAIN = { strong: '내 힘이 센 편이라 쓰고 내보낼 때 풀려요', weak: '기댈 힘이 필요한 편이라 채우고 도움받을 때 풀려요', neutral: '어느 쪽으로도 크게 기울지 않은 편이에요' } as const;

// ── 계산 ──

export function report2027Detail(c: ChartFacts, inp: FlowInput, year = 2027): Report2027Detail {
  const fp = c.fp;
  const dm = fp.day.stem;
  const dmEl = STEM_DATA[dm].element;
  const sinsalAll = c.sinsal;

  const order: Palace[] = ['시', '일', '월', '년'];
  const pillars: PillarDetail[] = order.flatMap(palace => {
    const p = c.pillars.find(x => x.palace === palace);
    if (!p) return [];
    return [{
      palace, stem: p.stem, branch: p.branch,
      sipshinStem: p.sipshinStem, sipshinBranch: p.sipshinBranch,
      hidden: (JIJANGGAN[p.branch] ?? []).map(h => ({ stem: h.stem, sipshin: getSipshin(dm, h.stem) })),
      stage: twelveStage(dm, p.branch),
      sinsal: [...new Set(sinsalAll.filter(s => s.branches.includes(p.branch)).map(s => s.name))],
    }];
  });

  const r = c.advanced.strengths.ratios;
  const helper = (Object.keys(r) as Element[]).find(e => GENERATES_TO[e] === dmEl);
  const selfPct = Math.round(((r[dmEl] ?? 0) + (helper ? r[helper] ?? 0 : 0)) * 100);
  const bs = c.advanced.bodyStrength;
  const traits = chartTraits(dm, r, bs, STEM_DATA[dm].image);

  const tenGods = (['비겁', '식상', '재성', '관성', '인성'] as TenGodGroup[]).map(group => ({
    group,
    count: Object.entries(c.tenGodCounts).reduce((n, [k, v]) => n + (GROUP_OF[k as Sipshin] === group ? v ?? 0 : 0), 0)
      + (group === '비겁' ? 1 : 0), // 일간 본인도 나 자신의 기운으로 센다
  }));

  const life = lifeFlow(inp);
  const daeun: DaeunRow[] = c.daeun.map((d, i) => ({
    startAge: d.startAge, startYear: d.startYear, stem: d.stem, branch: d.branch,
    sipshinStem: d.sipshinStem, sipshinBranch: d.sipshinBranch,
    stage: twelveStage(dm, d.branch),
    phrase: DAEUN_PLAIN[d.sipshinStem],
    score: life[i]?.scores.total ?? 50,
    now: d.startYear <= year && year < d.startYear + 10,
  }));

  return {
    pillars,
    body: {
      label: bs === 'strong' ? '신강' : bs === 'weak' ? '신약' : '중화',
      plain: BODY_PLAIN[bs],
      selfPct,
      yongsin: c.advanced.yongSin.yongsin,
      gisin: c.advanced.yongSin.gisin,
      geok: c.advanced.geokGuk.name,
      trait: traits.line,
      caution: traits.caution,
    },
    tenGods,
    sinsal: uniqueSinsal(sinsalAll).filter(s => SINSAL_PLAIN[s.name]).map(s => ({ name: s.name, line: SINSAL_PLAIN[s.name] })),
    gongmang: gongmangOf(fp.day.gz),
    daeun,
    calendar: calendar2027(inp, { dayStem: dm, dayBranch: fp.day.branch, yearBranch: fp.year.branch, dayGz: fp.day.gz }, year),
  };
}

const GENERATES_TO: Record<Element, Element> = { 목: '화', 화: '토', 토: '금', 금: '수', 수: '목' };

/** 그날 한 줄 — 일진 천간 십신 문장(점수 구간별) + 지지 표시 한 마디 */
export function dayLine(sipshin: Sipshin, score: number, tags: string[]): string {
  const band = score >= 58 ? 0 : score >= 47 ? 1 : 2;
  const head = `${DAY_PHRASE[sipshin][band]}이에요.`;
  const t = TAG_ORDER.find(x => tags.includes(x));
  return t ? `${head} ${TAG_LINE[t]}.` : head;
}

export function calendar2027(
  inp: FlowInput,
  me: { dayStem: Stem; dayBranch: Branch; yearBranch: Branch; dayGz: number },
  year = 2027,
): CalendarMonth[] {
  const gui = new Set(GUI_MAP[me.dayStem] ?? []);
  const dohwa = DOHWA_MAP[me.yearBranch];
  const yeokma = YEOKMA_MAP[me.yearBranch];
  const gm = gongmangOf(me.dayGz);
  return Array.from({ length: 12 }, (_, i) => {
    const month = i + 1;
    const points = dayFlow(inp, year, month);
    const days: CalendarDay[] = points.map(p => {
      const sipshin = getSipshin(me.dayStem, p.stem);
      const lead = (['career', 'money', 'love'] as const).reduce((a, d) => (p.scores[d] > p.scores[a] ? d : a), 'career' as const);
      const tags: string[] = [];
      if (gui.has(p.branch)) tags.push('귀인');
      if (p.branch === dohwa) tags.push('도화');
      if (p.branch === yeokma) tags.push('역마');
      if (gm.includes(p.branch)) tags.push('공망');
      if (pairIn(CHUNG, p.branch, me.dayBranch)) tags.push('충');
      else if (pairIn(YUKHAP, p.branch, me.dayBranch)) tags.push('합');
      return {
        day: p.day!, weekday: new Date(Date.UTC(year, month - 1, p.day!)).getUTCDay(),
        stem: p.stem, branch: p.branch, sipshin,
        score: p.scores.total, lead, leadScore: p.scores[lead],
        line: dayLine(sipshin, p.scores.total, tags), tags, mark: null,
      };
    });
    // 달마다 가장 좋은 날 셋, 조심할 날 둘 (같은 점수면 이른 날)
    const rank = [...days].sort((a, b) => b.score - a.score || a.day - b.day);
    for (const d of rank.slice(0, 3)) d.mark = 'good';
    for (const d of rank.slice(-2)) if (d.mark === null) d.mark = 'bad';
    const mp = monthPillarOf(year, month);
    return { month, stem: mp.stem, branch: mp.branch, days };
  });
}

