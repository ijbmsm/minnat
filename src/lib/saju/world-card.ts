/**
 * 세계 운세 공유 카드 — 생년월일 대신 계산이 끝난 숫자 몇 개만 짧은 코드로 담는다 (2026-12-21).
 * 카드 문구는 전부 world.ts 표에서 나온다. 링크로 받은 아무 글자도 이미지에 찍히지 않는다.
 */
import { BRANCHES, STEMS, type Branch, type Stem } from './constants';
import {
  SIGNS, MAYA_SIGN, ANIMAL_KR, ANIMAL_JP, ANIMAL_VN, LIFE_PATH_LINE,
} from './world';
import { WORLD_CITIES } from './world-birth';

export interface WorldCardData {
  stem: Stem;
  branch: Branch;
  sun: number;
  vedicSun: number;
  /** 0~26, 시간을 몰라 애매하면 null */
  nakshatra: number | null;
  mayaNumber: number;
  mayaSign: number;
  lifePath: number;
  kr: number;
  cn: number;
  jp: number;
  /** 가장 많이 달라진 도시 (없으면 null) */
  twist: { city: number; stem: Stem; branch: Branch; count: number } | null;
  mode: 'clock' | 'instant';
}

function gzNo(stem: Stem, branch: Branch): number {
  const s = STEMS.indexOf(stem), b = BRANCHES.indexOf(branch);
  for (let n = 0; n < 60; n++) if (n % 10 === s && n % 12 === b) return n + 1;
  return 0;
}
const fromGz = (gz: number) => ({ stem: STEMS[(gz - 1) % 10], branch: BRANCHES[(gz - 1) % 12] });

// 일주_태양_베딕태양_낙샤트라_마야숫자_마야날_생명수_한국띠_중국띠_일본띠_도시_도시일주_바뀐글자_모드
export function worldCode(d: WorldCardData): string {
  return [
    gzNo(d.stem, d.branch), d.sun, d.vedicSun, d.nakshatra ?? 27, d.mayaNumber, d.mayaSign, d.lifePath,
    d.kr, d.cn, d.jp,
    d.twist ? d.twist.city : 99, d.twist ? gzNo(d.twist.stem, d.twist.branch) : 0, d.twist ? d.twist.count : 0,
    d.mode === 'instant' ? 1 : 0,
  ].join('_');
}

const CODE_RE = /^(\d{1,2})_(\d{1,2})_(\d{1,2})_(\d{1,2})_(\d{1,2})_(\d{1,2})_(\d{1,2})_(\d{1,2})_(\d{1,2})_(\d{1,2})_(\d{1,2})_(\d{1,2})_(\d)_([01])$/;
const LIFE_PATHS = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 22, 33]);

export function parseWorldCode(code: string | null | undefined): WorldCardData | null {
  const m = CODE_RE.exec((code ?? '').trim());
  if (!m) return null;
  const [gz, sun, vs, nak, mn, ms, lp, kr, cn, jp, city, tgz, cnt, mode] = m.slice(1).map(Number);
  const sign = (x: number) => x >= 0 && x <= 11;
  if (gz < 1 || gz > 60 || !sign(sun) || !sign(vs) || nak > 27) return null;
  if (mn < 1 || mn > 13 || ms > 19 || !LIFE_PATHS.has(lp)) return null;
  if (!sign(kr) || !sign(cn) || !sign(jp)) return null;
  let twist: WorldCardData['twist'] = null;
  if (city !== 99) {
    if (city >= WORLD_CITIES.length || tgz < 1 || tgz > 60 || cnt < 1 || cnt > 8) return null;
    twist = { city, ...fromGz(tgz), count: cnt };
  }
  return {
    ...fromGz(gz), sun, vedicSun: vs, nakshatra: nak === 27 ? null : nak,
    mayaNumber: mn, mayaSign: ms, lifePath: lp, kr, cn, jp, twist,
    mode: mode === 1 ? 'instant' : 'clock',
  };
}

export interface WorldCardRow { label: string; value: string; sub?: string }

/** 카드·화면 공용 줄 */
export function worldCardLines(d: WorldCardData): { rows: WorldCardRow[]; zodiacTwist: string | null; cityLine: string | null } {
  const rows: WorldCardRow[] = [
    { label: '한국 사주', value: `${d.stem}${d.branch}일주`, sub: `${ANIMAL_KR[d.kr]}띠` },
    { label: '서양 별자리', value: SIGNS[d.sun] },
    { label: '인도 베딕', value: SIGNS[d.vedicSun], sub: d.vedicSun !== d.sun ? '별 기준이라 한 칸 밀려요' : '서양과 같은 자리예요' },
    { label: '마야 달력', value: `${MAYA_SIGN[d.mayaSign]} · ${d.mayaNumber}` },
    { label: '수비학', value: `생명수 ${d.lifePath}`, sub: LIFE_PATH_LINE[d.lifePath] },
  ];
  let zodiacTwist: string | null = null;
  if (ANIMAL_VN[d.cn] !== ANIMAL_KR[d.kr]) zodiacTwist = `베트남에선 ${ANIMAL_VN[d.cn]}띠`;
  else if (ANIMAL_KR[d.cn] !== ANIMAL_KR[d.kr]) zodiacTwist = `중국에선 ${ANIMAL_KR[d.cn]}띠`;
  else if (ANIMAL_JP[d.jp] !== ANIMAL_KR[d.kr]) zodiacTwist = `일본에선 ${ANIMAL_JP[d.jp]}띠`;
  const cityLine = d.twist
    ? `${WORLD_CITIES[d.twist.city].name}에서 태어났다면 ${d.twist.stem}${d.twist.branch}일주`
    : null;
  return { rows, zodiacTwist, cityLine };
}

/** 이미지 글꼴 서브셋에 넣을 글자 */
export function worldCardText(d: WorldCardData): string {
  const l = worldCardLines(d);
  return [
    ...l.rows.flatMap(r => [r.label, r.value, r.sub ?? '']),
    l.zodiacTwist ?? '', l.cityLine ?? '', d.twist ? `${d.twist.count}글자 바뀜` : '',
    '나라마다 다른 나 같은 생일 다른 나라 방식으로 세계 운세 drinkplace.kr/saju/world 0123456789 ·',
  ].join(' ');
}
