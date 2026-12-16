/**
 * 렌즈별 [초점 신호] — 팩트시트에서 이 풀이에 중요한 팩트만 골라 문장으로 만든다. 순수 함수.
 * (prompt.ts 에서 옮겨 왔고, prompt.ts 가 같은 이름으로 다시 내보낸다.)
 */
import type { SajuFactSheet } from '../factsheet';
import type { Sipshin } from '../constants';
import { kstYear } from '../time';

/**
 * 타이밍 신호에 넣을 대운 — 이미 끝난 칸과 20년 넘게 남은 칸은 뺀다.
 * 연애 고민에 "60대에 인연" 같은 먼 얘기가 섞이면 엉뚱하게 읽힌다 (2026-12-15 사용자 피드백).
 */
export function nearDaeun<T extends { startYear: number }>(daeun: readonly T[], now = kstYear()): T[] {
  return daeun.filter(d => d.startYear + 10 > now && d.startYear <= now + 20);
}

// 홍염살: 일간 기준 지지 (이성 매력·관능). 통용 표 — 甲午 乙申 丙寅 丁未 戊辰 己辰 庚戌 辛酉 壬子 癸申
// (예전 표는 戊寅·己未·辛午 로 세 칸이 달랐다)
export const HONGYEOM_MAP: Partial<Record<string, string>> = {
  갑:'오', 을:'신', 병:'인', 정:'미', 무:'진', 기:'진',
  경:'술', 신:'유', 임:'자', 계:'신',
};

export function loveFocusSignals(fs: SajuFactSheet, sex: 'male' | 'female'): string[] {
  const signals: string[] = [];
  // 배우자성: 여=정관/편관, 남=정재/편재
  const spouseStars: readonly Sipshin[] = sex === 'female'
    ? ['정관', '편관']
    : ['정재', '편재'];

  // 배우자성 위치 · 오행 — 어느 기둥 어느 위치에 있는지
  let hasSpouse = false;
  for (const p of fs.pillars) {
    if (p.sipshinStem && spouseStars.includes(p.sipshinStem as typeof spouseStars[number])) {
      signals.push(`배우자성 ${p.sipshinStem}(${p.stemElement}) — ${p.palace}주 천간`);
      hasSpouse = true;
    }
    if (spouseStars.includes(p.sipshinBranch as typeof spouseStars[number])) {
      signals.push(`배우자성 ${p.sipshinBranch}(${p.branchElement}) — ${p.palace}주 지지`);
      hasSpouse = true;
    }
  }
  if (!hasSpouse) {
    signals.push(`배우자성(${spouseStars.join('/')}) 없음 — 만남 늦거나 독립적 삶 선호 경향`);
  }

  // 배우자궁(일지) — 인연의 성격
  const dayPillar = fs.pillars.find(p => p.palace === '일');
  if (dayPillar) {
    signals.push(`배우자궁(일지): ${dayPillar.branch}(${dayPillar.sipshinBranch}·${dayPillar.branchElement})`);
  }

  // 일지 충 — 배우자궁 불안정
  for (const [a, b] of fs.advanced.hapChung.branchChungs) {
    if (dayPillar && (a === dayPillar.branch || b === dayPillar.branch)) {
      signals.push(`일지 충(${a}${b}충): 배우자궁 불안정 — 연애 변동·이별 반복 경향`);
    }
  }

  // 기신 — 피해야 할 상대 오행
  if (fs.advanced.yongSin.gisin) {
    signals.push(`기신: ${fs.advanced.yongSin.gisin} — 이 오행 강한 상대가 갈등 유발원`);
  }

  // 도화살
  for (const s of fs.sinsal) {
    if (s.name === '도화살') signals.push(`도화살(${s.branches.join('')}): 이성 접촉 많음·매력 발산`);
  }

  // 홍염살 (일간 기준 지지 체크)
  const hyBranch = HONGYEOM_MAP[fs.dayMaster.stem];
  if (hyBranch && fs.pillars.some(p => p.branch === hyBranch)) {
    signals.push(`홍염살(${hyBranch}): 강한 이성 매력·관능적 분위기`);
  }

  // 식상 — 매력·어필 무기
  const sikSang = (fs.tenGodCounts['식신'] ?? 0) + (fs.tenGodCounts['상관'] ?? 0);
  if (sikSang >= 2) signals.push(`식상(식신+상관) ${sikSang}개 — 매력·표현력·개성 강함`);
  else if (sikSang === 1) signals.push(`식상 1개 — 표현력 보통`);
  else signals.push('식상 없음 — 감정 표현 서툰 경향');

  // 신강약 (연애 관계 주도권과 직결)
  signals.push(`신강약: ${fs.bodyStrength === 'strong' ? '신강 — 주도적·독립적 연애' : fs.bodyStrength === 'weak' ? '신약 — 의존적·수용적 연애' : '중화 — 유연한 연애 스타일'}`);

  // 대운 배우자성 타이밍 — 인연이 들어오는 운
  const daeunTiming: string[] = [];
  for (const d of nearDaeun(fs.daeun)) {
    const matchStem   = spouseStars.includes(d.sipshinStem   as typeof spouseStars[number]);
    const matchBranch = spouseStars.includes(d.sipshinBranch as typeof spouseStars[number]);
    if (matchStem || matchBranch) {
      const star = matchStem ? d.sipshinStem : d.sipshinBranch;
      daeunTiming.push(`${d.startAge}세(${d.startYear}년~): ${d.stem}${d.branch} — ${star} 대운 진입`);
    }
  }
  if (daeunTiming.length) {
    signals.push(`인연 대운 타이밍(지금부터 20년 안): ${daeunTiming.join(' / ')}`);
  } else {
    signals.push('지금부터 20년 안 대운에 배우자성 직접 진입 없음 — 세운으로 만남 시기 탐색 필요');
  }

  // 세운 배우자성 활성화
  for (const s of fs.seyun) {
    const matchStem   = spouseStars.includes(s.sipshinStem   as typeof spouseStars[number]);
    const matchBranch = spouseStars.includes(s.sipshinBranch as typeof spouseStars[number]);
    if (matchStem || matchBranch) {
      signals.push(`${s.year}년 세운(${s.stem}${s.branch}): 배우자성 활성화 — 인연 만남 가능 시기`);
    }
  }

  return signals;
}

export function careerFocusSignals(fs: SajuFactSheet): string[] {
  const signals: string[] = [];

  // 격국 — 직업 방향의 뼈대
  signals.push(`격국: ${fs.advanced.geokGuk.name}${fs.advanced.geokGuk.projected ? ' (투간 확인)' : ' (추정)'}`);

  // 용신/기신 — 직업 방향 + 소진 환경
  if (fs.advanced.yongSin.yongsin) {
    signals.push(`용신: ${fs.advanced.yongSin.yongsin}(${fs.advanced.yongSin.label})${fs.advanced.yongSin.present ? '' : ' — 원국 부재, 대운에서 보충 필요'}`);
    signals.push(`기신: ${fs.advanced.yongSin.gisin} — 이 오행 중심 환경에서 소진 위험`);
  } else {
    signals.push(`용신: ${fs.advanced.yongSin.label} (${fs.advanced.yongSin.reason})`);
  }

  // 신강약 — 직장 vs 사업 핵심 지표
  const bs = fs.bodyStrength;
  signals.push(`신강약: ${bs === 'strong' ? '신강 — 독립·리더·사업 구조에 강함' : bs === 'weak' ? '신약 — 조직·협업·전문직 구조에 강함' : '중화 — 직장·사업 모두 유연 적응'}`);

  // 십신 분포 — 직업군 매핑 핵심
  const gwan   = (fs.tenGodCounts['정관'] ?? 0) + (fs.tenGodCounts['편관'] ?? 0);
  const sik    = (fs.tenGodCounts['식신'] ?? 0) + (fs.tenGodCounts['상관'] ?? 0);
  const jaeJong = fs.tenGodCounts['정재'] ?? 0;
  const jaePyeon = fs.tenGodCounts['편재'] ?? 0;
  const inseong = (fs.tenGodCounts['정인'] ?? 0) + (fs.tenGodCounts['편인'] ?? 0);
  const bigyeop = (fs.tenGodCounts['비견'] ?? 0) + (fs.tenGodCounts['겁재'] ?? 0);

  signals.push(`관성 ${gwan}(조직·관리·공직) / 식상 ${sik}(기술·표현·창업) / 재성 ${jaeJong + jaePyeon}(영업·사업·투자) / 인성 ${inseong}(학문·교육·전문직) / 비겁 ${bigyeop}(독립·동업)`);

  // 재성 세분화 — 정재(안정·월급) vs 편재(사업·투자·큰돈)
  if (jaeJong + jaePyeon > 0) {
    signals.push(`재성 세분: 정재(안정·월급) ${jaeJong}개 / 편재(사업·투자·변동수입) ${jaePyeon}개`);
  } else {
    signals.push('재성 없음 — 돈보다 명예·성취 중심, 재물은 간접 경로');
  }

  // 월주(직업궁) — 직업 환경의 성격
  const wolPillar = fs.pillars.find(p => p.palace === '월');
  if (wolPillar) {
    signals.push(`직업궁(월주): ${wolPillar.stem}(${wolPillar.sipshinStem ?? '일간'}) ${wolPillar.branch}(${wolPillar.sipshinBranch})`);
  }

  // 신살 — 직업 관련
  for (const s of fs.sinsal) {
    if (['역마살', '화개살', '양인살'].includes(s.name)) {
      signals.push(`${s.name}(${s.branches.join('')}): ${s.desc}`);
    }
  }

  // 대운 직업운 타이밍 — 관성·재성·식상 들어오는 대운
  const careerStars: Sipshin[] = ['정관', '편관', '정재', '편재', '식신', '상관'];
  const daeunTiming: string[] = [];
  for (const d of nearDaeun(fs.daeun)) {
    const matchStem   = careerStars.includes(d.sipshinStem);
    const matchBranch = careerStars.includes(d.sipshinBranch);
    if (matchStem || matchBranch) {
      const star = matchStem ? d.sipshinStem : d.sipshinBranch;
      daeunTiming.push(`${d.startAge}세(${d.startYear}년~): ${d.stem}${d.branch} — ${star}`);
    }
  }
  if (daeunTiming.length) {
    signals.push(`직업運 대운 타이밍(지금부터 20년 안): ${daeunTiming.join(' / ')}`);
  }

  // 세운 관성/재성 활성화
  for (const s of fs.seyun) {
    const matchStem   = careerStars.includes(s.sipshinStem);
    const matchBranch = careerStars.includes(s.sipshinBranch);
    if (matchStem || matchBranch) {
      const star = matchStem ? s.sipshinStem : s.sipshinBranch;
      signals.push(`${s.year}년 세운(${s.stem}${s.branch}): ${star} 활성화`);
    }
  }

  return signals;
}
