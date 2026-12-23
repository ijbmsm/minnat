/**
 * 사주 공통 엔진 출력 — 모든 기능(종합·오늘·연애·직업·궁합)과 화면이 같은 값을 보게 하는 한 곳.
 *
 *   입력(출생정보) → engine.ts(4주·대운) → analyzeChart() → ChartFacts
 *                                                         ├─ factsheet.ts  (LLM 용 사실 정리 + 렌즈 신호)
 *                                                         ├─ compat.ts     (두 ChartFacts 비교)
 *                                                         └─ 화면(만세력·신살·대운 타임라인)
 *
 * 예전에는 신살·세운·daysFromJie·십신 집계가 factsheet.ts 와 saju-page.tsx, saju-compat-page.tsx 에
 * 따로 있었다. 화면의 신살 목록(5종)과 AI 가 읽는 신살(백호·원진·귀문·12신살 포함)이 달라
 * "화면엔 없는 살을 AI 가 말하는" 일이 생길 수 있었다. 이제 화면과 서버가 이 파일 하나를 쓴다.
 *
 * 순수 함수: IO 없음, fs 없음 → 클라이언트 번들에서도 안전.
 */
import { computeFourPillars, fromKST, type FourPillars, type Pillar } from './engine';
import type { SeolgiIndex } from './seolgi-loader';
import {
  STEMS, BRANCHES, STEM_DATA, BRANCH_DATA,
  type Element, type Stem, type Branch, type Sipshin,
} from './constants';
import { getSipshin, getBranchSipshin } from './sipshin';
import { analyzeAdvanced, type AdvancedAnalysis } from './advanced';

// ── 세운(년운) 간지 ──
export function seyunPillar(year: number): Pillar {
  const mod = (n: number, m: number) => ((n % m) + m) % m;
  const gz = mod(year - 4, 60);
  return { stem: STEMS[gz % 10], branch: BRANCHES[gz % 12], gz };
}

// ── 신살 테이블 ──

// 역마살: 연지 기준
export const YEOKMA_MAP: Partial<Record<Branch, Branch>> = {
  인:'신', 오:'신', 술:'신', 신:'인', 자:'인', 진:'인',
  사:'해', 유:'해', 축:'해', 해:'사', 묘:'사', 미:'사',
};
// 도화살: 연지 기준
export const DOHWA_MAP: Partial<Record<Branch, Branch>> = {
  인:'묘', 오:'묘', 술:'묘', 사:'오', 유:'오', 축:'오',
  신:'유', 자:'유', 진:'유', 해:'자', 묘:'자', 미:'자',
};
// 양인살: 일간 기준 (신살용 — 건록격 판정과 동일 테이블 활용)
const YANGIN_SINSAL_MAP: Partial<Record<Stem, Branch>> = {
  갑:'묘', 병:'오', 무:'오', 경:'유', 임:'자',
};
// 화개살: 연지 기준
const HWAGAE_MAP: Partial<Record<Branch, Branch>> = {
  인:'술', 오:'술', 술:'술', 사:'축', 유:'축', 축:'축',
  신:'진', 자:'진', 진:'진', 해:'미', 묘:'미', 미:'미',
};
// 천을귀인: 일간 기준
export const GUI_MAP: Partial<Record<Stem, Branch[]>> = {
  갑:['축','미'], 무:['축','미'], 경:['축','미'],
  을:['자','신'], 기:['자','신'],
  병:['해','유'], 정:['해','유'],
  신:['인','오'],
  임:['묘','사'], 계:['묘','사'],
};
// 백호대살: 일주(day pillar) 간지 조합 — 특정 간지 자체가 백호대살
const BAEKHO_PILLARS = new Set<string>([
  '갑진','을미','병술','정축','무진','임술','계축',
]);
// 괴강살: 일주가 庚辰·庚戌·壬辰·壬戌·戊戌
const GOEGANG_PILLARS = new Set<string>(['경진', '경술', '임진', '임술', '무술']);
// 문창귀인: 일간 기준 지지
const MUNCHANG_MAP: Record<Stem, Branch> = {
  갑:'사', 을:'오', 병:'신', 정:'유', 무:'신', 기:'유', 경:'해', 신:'자', 임:'인', 계:'묘',
};
// 홍염살: 일간 기준 지지 (focus.ts HONGYEOM_MAP 과 같은 표)
const HONGYEOM_SINSAL_MAP: Record<Stem, Branch> = {
  갑:'오', 을:'신', 병:'인', 정:'미', 무:'진', 기:'진', 경:'술', 신:'유', 임:'자', 계:'신',
};
/** 일주 공망(순중공망) — 일주가 속한 순(旬)에서 빠진 두 지지 */
export function gongmangOf(dayGz: number): [Branch, Branch] {
  const pairs: [Branch, Branch][] = [['술','해'],['신','유'],['오','미'],['진','사'],['인','묘'],['자','축']];
  return pairs[Math.floor(dayGz / 10) % 6];
}
// 원진살: 지지 쌍 (양방향)
const WONJIN_PAIRS: [Branch, Branch][] = [
  ['자','미'], ['축','오'], ['인','유'], ['묘','신'], ['진','해'], ['사','술'],
];
// 귀문관살: 지지 쌍 (양방향) — 자평진전 계열
const GWIMUN_PAIRS: [Branch, Branch][] = [
  ['자','유'], ['축','오'], ['인','미'], ['묘','신'], ['진','해'], ['사','술'],
];

// ── 12신살(十二神煞) 삼합 기반 사이클 ──
// 삼합국 계열별 12살 순서 (겁살→재살→천살→지살→년살→월살→망신살→장성살→반안살→역마살→육해살→화개살)
// 인오술(火局): 겁=亥 재=子 천=丑 지=寅 년(도화)=卯 월=辰 망신=巳 장성=午 반안=未 역마=申 육해=酉 화개=戌
// 신자진(水局): 겁=巳 재=午 천=未 지=申 년=酉 월=戌 망신=亥 장성=子 반안=丑 역마=寅 육해=卯 화개=辰
// 사유축(金局): 겁=寅 재=卯 천=辰 지=巳 년=午 월=未 망신=申 장성=酉 반안=戌 역마=亥 육해=子 화개=丑
// 해묘미(木局): 겁=申 재=酉 천=戌 지=亥 년=子 월=丑 망신=寅 장성=卯 반안=辰 역마=巳 육해=午 화개=未

type ShinsalName12 =
  | '겁살' | '재살' | '천살' | '지살' | '망신살'
  | '장성살' | '반안살' | '육해살';

interface ShinsalDef12 {
  name: ShinsalName12;
  desc: string;
  idx: number;  // 12신살 순서 인덱스 (0=겁살..11=화개살)
}

const SINSAL12_DEFS: readonly ShinsalDef12[] = [
  { name: '겁살',   desc: '외부 충격·횡재·사고 변수',    idx: 0  },
  { name: '재살',   desc: '관재·구설·법적 분쟁 위험',     idx: 1  },
  { name: '천살',   desc: '예기치 않은 재난·하늘의 시련', idx: 2  },
  { name: '지살',   desc: '이동·출장·지방 이민 기질',      idx: 3  },
  // 년살(도화) = idx 4 → 기존 도화살과 통합
  // 월살(고초살) = idx 5 → 별도 추가하지 않음 (실용성 낮음)
  { name: '망신살', desc: '명예 손상·수치심 사건 경향',   idx: 6  },
  { name: '장성살', desc: '권위·강한 의지·리더 기질',     idx: 7  },
  { name: '반안살', desc: '안정 추구·현실 안주·보수 성향', idx: 8  },
  // 역마살 = idx 9 → 기존 역마살과 통합
  { name: '육해살', desc: '인간관계 갈등·배신·악연 경향', idx: 10 },
  // 화개살 = idx 11 → 기존 화개살과 통합
] as const;

// 삼합 계열별 겁살 시작지지 (年支 기준)
const SAMHAP_GEOP_START: Partial<Record<Branch, Branch>> = {
  인: '해', 오: '해', 술: '해',   // 인오술 계열 → 겁살=亥
  신: '사', 자: '사', 진: '사',   // 신자진 계열 → 겁살=巳
  사: '인', 유: '인', 축: '인',   // 사유축 계열 → 겁살=寅
  해: '신', 묘: '신', 미: '신',   // 해묘미 계열 → 겁살=申
};

function compute12Sinsal(fp: FourPillars): SinsalResult[] {
  const result: SinsalResult[] = [];
  const allBranches = [
    fp.year.branch, fp.month.branch, fp.day.branch,
    ...(fp.hour ? [fp.hour.branch] : []),
  ] as Branch[];

  const yb = fp.year.branch;
  const geopStart = SAMHAP_GEOP_START[yb];
  if (!geopStart) return result;

  const startIdx = BRANCHES.indexOf(geopStart);
  if (startIdx === -1) return result;

  for (const def of SINSAL12_DEFS) {
    const targetBranch = BRANCHES[(startIdx + def.idx) % 12] as Branch;
    const found = allBranches.filter(b => b === targetBranch);
    if (found.length) {
      result.push({ name: def.name, desc: def.desc, branches: found });
    }
  }

  return result;
}

function computeSinsal(fp: FourPillars): SinsalResult[] {
  const result: SinsalResult[] = [];
  const allBranches = [
    fp.year.branch, fp.month.branch, fp.day.branch,
    ...(fp.hour ? [fp.hour.branch] : []),
  ] as Branch[];
  const yb = fp.year.branch;
  const dm = fp.day.stem;

  // 역마·도화·화개: 연지 기준(전통) + 일지 기준(요즘 통용) 둘 다 본다. 같은 지지가 두 번 잡히면 한 번만.
  const db = fp.day.branch;
  // 연지 기준은 네 자리 모두, 일지 기준은 일지 자기 자리를 뺀 나머지에서 찾는다 (allBranches[2] = 일지).
  const byBase = (map: Partial<Record<Branch, Branch>>) =>
    allBranches.filter((b, i) => b === map[yb] || (i !== 2 && b === map[db]));
  const ymF = byBase(YEOKMA_MAP);
  if (ymF.length) result.push({ name: '역마살', desc: '이동·변화·활동성', branches: ymF });
  const dhF = byBase(DOHWA_MAP);
  if (dhF.length) result.push({ name: '도화살', desc: '매력·인기·예술성', branches: dhF });

  // 천을귀인
  const gt = (GUI_MAP[dm] ?? []) as Branch[];
  const gf = allBranches.filter(b => gt.includes(b));
  if (gf.length) result.push({ name: '천을귀인', desc: '귀인 도움·위기 극복', branches: gf });

  // 양인살
  const yi = YANGIN_SINSAL_MAP[dm];
  if (yi) { const f = allBranches.filter(b => b === yi); if (f.length) result.push({ name: '양인살', desc: '강한 의지·공격성', branches: f }); }

  // 화개살
  const hgF = byBase(HWAGAE_MAP);
  if (hgF.length) result.push({ name: '화개살', desc: '예술·학문·종교 기질', branches: hgF });

  // 홍염살 (일간 기준)
  const hy = allBranches.filter(b => b === HONGYEOM_SINSAL_MAP[dm]);
  if (hy.length) result.push({ name: '홍염살', desc: '이성에게 끌리는 분위기·관능미', branches: hy });

  // 문창귀인 (일간 기준)
  const mc = allBranches.filter(b => b === MUNCHANG_MAP[dm]);
  if (mc.length) result.push({ name: '문창귀인', desc: '글·공부·시험 머리', branches: mc });

  // 괴강살 (일주)
  if (GOEGANG_PILLARS.has(`${fp.day.stem}${fp.day.branch}`)) {
    result.push({ name: '괴강살', desc: '강한 기세·리더십·고집 (일주 기준)', branches: [fp.day.branch] });
  }

  // 공망 (일주 기준) — 연·월·시지 중 공망에 든 자리
  const gm = gongmangOf(fp.day.gz);
  const gmF = [fp.year.branch, fp.month.branch, ...(fp.hour ? [fp.hour.branch] : [])].filter(b => gm.includes(b));
  if (gmF.length) result.push({ name: '공망', desc: '애써도 손에 덜 잡히는 자리', branches: gmF });

  // 백호대살: 일주 간지 조합 체크
  const dayKey = `${fp.day.stem}${fp.day.branch}` as string;
  if (BAEKHO_PILLARS.has(dayKey)) {
    result.push({ name: '백호대살', desc: '강렬한 에너지·돌발 변수 (일주 기준)', branches: [fp.day.branch] });
  }

  // 원진살: 모든 지지 쌍 조합 검사
  for (const [a, b] of WONJIN_PAIRS) {
    if (allBranches.includes(a) && allBranches.includes(b)) {
      result.push({ name: '원진살', desc: '갈등·반목·소원 관계', branches: [a, b] });
    }
  }

  // 귀문관살: 모든 지지 쌍 조합 검사
  for (const [a, b] of GWIMUN_PAIRS) {
    if (allBranches.includes(a) && allBranches.includes(b)) {
      result.push({ name: '귀문관살', desc: '직관·예민함·집착 성향', branches: [a, b] });
    }
  }

  // 12신살 사이클 (겁살·재살·천살·지살·망신살·장성살·반안살·육해살)
  result.push(...compute12Sinsal(fp));

  return result;
}

// ── 타입 ──

export interface SinsalResult {
  name:     string;
  desc:     string;
  branches: Branch[];
}

export interface PillarFact {
  palace:        '년' | '월' | '일' | '시';
  stem:          Stem;
  branch:        Branch;
  stemElement:   Element;
  branchElement: Element;
  /** null = 일간 본인 (일주 천간) */
  sipshinStem:   Sipshin | null;
  sipshinBranch: Sipshin;
}


export interface DaeunFact {
  /** 그해 만 나이 (시작 연도 − 달력 출생 연도). 연도와 같이 쓰는 구간 표기용 */
  startAge:      number;
  /** 대운수 — 절기까지 일수 ÷ 3 반올림. 다른 만세력 앱이 '8대운'처럼 보여 주는 숫자 */
  daeunSu:       number;
  startYear:     number;
  stem:          Stem;
  branch:        Branch;
  sipshinStem:   Sipshin;
  sipshinBranch: Sipshin;
}

export interface SeyunFact {
  year:          number;
  stem:          Stem;
  branch:        Branch;
  stemElement:   Element;
  branchElement: Element;
  sipshinStem:   Sipshin;
  sipshinBranch: Sipshin;
}

/** 한 사람의 원국에서 나오는 모든 계산값 — 기능별 어댑터는 여기서 필요한 것만 골라 쓴다. */
export interface ChartFacts {
  fp:           FourPillars;
  /** 절입 후 경과일 (사령 판단). trace.birthUTC 기준, 완성된 일수 */
  daysFromJie:  number;
  advanced:     AdvancedAnalysis;
  pillars:      PillarFact[];
  /** 글자 수 기준 오행 개수 (8자 또는 시주 미상 6자) */
  elements:     Record<Element, number>;
  elementTotal: number;
  /** 십신별 등장 횟수 (일간 천간 본인 제외) */
  tenGodCounts: Partial<Record<Sipshin, number>>;
  sinsal:       SinsalResult[];
  daeun:        DaeunFact[];
}

// ── 계산 ──

/** 절입 후 경과일 — trace 의 canonical birthUTC 사용 (KST 재조립 금지: 9시간 오차). Math.floor = 완성된 일수 */
export function daysFromJieOf(fp: FourPillars): number {
  return Math.max(
    0,
    Math.floor(
      (new Date(fp.trace.birthUTC).getTime() - new Date(fp.trace.jieUTC).getTime()) / 86_400_000
    ),
  );
}

/** 신살 전체 (역마·도화·천을귀인·양인·화개·백호·원진·귀문 + 12신살). 화면과 AI 가 같은 목록을 본다. */
export function sinsalOf(fp: FourPillars): SinsalResult[] {
  return computeSinsal(fp);
}

export function seyunFacts(dm: Stem, years: number[]): SeyunFact[] {
  return years.map(y => {
    const p = seyunPillar(y);
    return {
      year:          y,
      stem:          p.stem,
      branch:        p.branch,
      stemElement:   STEM_DATA[p.stem].element,
      branchElement: BRANCH_DATA[p.branch].element,
      sipshinStem:   getSipshin(dm, p.stem),
      sipshinBranch: getBranchSipshin(dm, p.branch),
    };
  });
}

/** year 가 걸쳐 있는 대운 (startYear ≤ year < startYear+10). 없으면 undefined */
export function currentDaeun<T extends { startYear: number }>(daeun: T[], year: number): T | undefined {
  return daeun.find(d => d.startYear <= year && year < d.startYear + 10);
}

/** 그날(KST 달력)의 일진. 정오 기준이라 경도·자시 규칙과 무관하다. */
export function dayPillarOn(index: SeolgiIndex, year: number, month: number, day: number): Pillar {
  return computeFourPillars(index, fromKST(year, month, day, 12, 0, 127.0), 'male').day;
}

/**
 * 공통 엔진 출력. 기능이 무엇이든(종합·연애·궁합…) 한 사람의 원국은 여기서 한 번만 계산한다.
 * @param applyHapHwa 합화 적용 여부 (사용자 옵션, 기본 false)
 */
export function analyzeChart(fp: FourPillars, opts: { applyHapHwa?: boolean } = {}): ChartFacts {
  const dm = fp.day.stem;
  const daysFromJie = daysFromJieOf(fp);
  const advanced = analyzeAdvanced(fp, daysFromJie, undefined, opts.applyHapHwa ?? false);

  const rawPillars: Array<[typeof fp.year, '년' | '월' | '일' | '시']> = [
    [fp.year,  '년'],
    [fp.month, '월'],
    [fp.day,   '일'],
    ...(fp.hour ? [[fp.hour, '시'] as [typeof fp.hour, '시']] : []),
  ];

  const pillars: PillarFact[] = rawPillars.map(([p, palace]) => ({
    palace,
    stem:          p.stem,
    branch:        p.branch,
    stemElement:   STEM_DATA[p.stem].element,
    branchElement: BRANCH_DATA[p.branch].element,
    sipshinStem:   palace === '일' ? null : getSipshin(dm, p.stem),
    sipshinBranch: getBranchSipshin(dm, p.branch),
  }));

  const elements: Record<Element, number> = { 목:0, 화:0, 토:0, 금:0, 수:0 };
  for (const p of pillars) {
    elements[p.stemElement]++;
    elements[p.branchElement]++;
  }
  const elementTotal = pillars.length * 2;

  const tenGodCounts: Partial<Record<Sipshin, number>> = {};
  for (const p of pillars) {
    if (p.sipshinStem) {
      tenGodCounts[p.sipshinStem] = (tenGodCounts[p.sipshinStem] ?? 0) + 1;
    }
    tenGodCounts[p.sipshinBranch] = (tenGodCounts[p.sipshinBranch] ?? 0) + 1;
  }

  const daeun: DaeunFact[] = fp.daeun.map(d => ({
    // 나이는 화면과 같은 기준: 그해 만 나이 (시작 연도 − 달력 출생 연도)
    startAge:      d.startYear - (fp.trace.birthYear ?? fp.trace.sajuYear),
    daeunSu:       d.startAge,
    startYear:     d.startYear,
    stem:          d.pillar.stem,
    branch:        d.pillar.branch,
    sipshinStem:   getSipshin(dm, d.pillar.stem),
    sipshinBranch: getBranchSipshin(dm, d.pillar.branch),
  }));

  return {
    fp, daysFromJie, advanced, pillars, elements, elementTotal, tenGodCounts,
    sinsal: computeSinsal(fp),
    daeun,
  };
}
