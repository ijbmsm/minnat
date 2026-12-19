/**
 * 일주 페이지 "이 일주로 태어난 사람들".
 * 데이터는 Wikidata(CC0)에서 빌드 전에 한 번 받아 둔 정적 JSON(data/ilju-celebs.json, scripts/wikidata-celebs.mjs).
 * 일주는 생년월일만으로 나오므로(태어난 시간 불필요) 공개된 생일만 있으면 된다. 실행 중 API·LLM 호출 없음.
 *
 * 원칙: 정치인·공직자는 데이터 단계에서 뺀다(정치 쪽 '점수·평가 금지'와 사주를 섞지 않기).
 */
import raw from './data/ilju-celebs.json';
import { dayPillarOf } from './flow';

export interface CelebRow {
  id: string;     // Wikidata Q-id
  name: string;
  born: string;   // YYYY-MM-DD (양력)
  job: string;
  links: number;  // 위키 문서 수 — 얼마나 알려졌나
}

export interface IljuCeleb extends CelebRow {
  pillar: string;
}

interface CelebFile {
  source: string;
  fetchedAt: string;
  rule: string;
  people: CelebRow[];
}

const FILE = raw as CelebFile;

/** 'YYYY-MM-DD' → 일주 두 글자. 형식이 틀리면 null */
export function iljuOfDate(born: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(born);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const p = dayPillarOf(y, mo, d);
  return `${p.stem}${p.branch}`;
}

let byPillar: Map<string, IljuCeleb[]> | null = null;

function index(): Map<string, IljuCeleb[]> {
  if (byPillar) return byPillar;
  const map = new Map<string, IljuCeleb[]>();
  for (const r of FILE.people) {
    const pillar = iljuOfDate(r.born);
    if (!pillar) continue;
    const list = map.get(pillar) ?? [];
    list.push({ ...r, pillar });
    map.set(pillar, list);
  }
  for (const list of map.values()) list.sort((a, b) => b.links - a.links || a.name.localeCompare(b.name, 'ko'));
  byPillar = map;
  return map;
}

/** 이 일주로 태어난 사람, 잘 알려진 순. */
export function celebsOfIlju(pillar: string, limit = 12): IljuCeleb[] {
  return (index().get(pillar) ?? []).slice(0, limit);
}

export function celebCount(pillar: string): number {
  return index().get(pillar)?.length ?? 0;
}

export const CELEB_SOURCE = { source: FILE.source, fetchedAt: FILE.fetchedAt, rule: FILE.rule };
