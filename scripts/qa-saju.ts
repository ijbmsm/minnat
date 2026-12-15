/**
 * 임시 QA 스크립트 — 새 말투로 실제 풀이를 몇 개 뽑아 본다. 이 브랜치는 머지하지 않는다.
 * 실행: ANTHROPIC_API_KEY=… npx tsx scripts/qa-saju.ts > out.json
 */
import { calcSajuServer, getSeolgiIndex } from '@/lib/saju/server';
import { buildFactSheet } from '@/lib/saju/factsheet';
import { buildPrompt, type ReadingType } from '@/lib/saju/prompt';
import { NATAL_FEATURES } from '@/lib/saju/features/natal';
import { callSajuLLM } from '@/lib/saju/llm';
import { parseSections } from '@/lib/saju/pipeline';
import { computeCompat, COMPAT_MAX_TOKENS } from '@/lib/saju/compat-server';
import { dayPillarOn } from '@/lib/saju/chart';
import { kstDate } from '@/lib/saju/time';
import { getSipshin, getBranchSipshin } from '@/lib/saju/sipshin';

interface Natal { kind: 'natal'; type: ReadingType; y: number; m: number; d: number; h: number | null; min: number; sex: 'male' | 'female'; lng: number; concern?: string }

const CASES: Natal[] = [
  { kind: 'natal', type: 'love', y: 1999, m: 4, d: 4, h: 5, min: 0, sex: 'male', lng: 127, concern: '나는 대체 언제 여자친구가 생기고 언제 결혼할까...하...' },
  { kind: 'natal', type: 'full', y: 1997, m: 3, d: 9, h: 3, min: 40, sex: 'male', lng: 127, concern: '사업 잘 될까?' },
  { kind: 'natal', type: 'career', y: 1992, m: 11, d: 21, h: 14, min: 0, sex: 'female', lng: 127 },
  { kind: 'natal', type: 'today', y: 1999, m: 4, d: 4, h: 5, min: 0, sex: 'male', lng: 127 },
];

async function natal(c: Natal) {
  const fp = calcSajuServer(c.y, c.m, c.d, c.h, c.sex, c.lng, c.min, 'midnight');
  const fs = buildFactSheet(fp, 'free', c.type, { concern: c.concern });
  const spec = NATAL_FEATURES[c.type];
  let todayPillar;
  if (spec.needsTodayPillar) {
    const { year, month, day } = kstDate();
    const { stem, branch } = dayPillarOn(getSeolgiIndex(), year, month, day);
    todayPillar = { stem, branch, sipshinStem: getSipshin(fp.day.stem, stem) ?? stem, sipshinBranch: getBranchSipshin(fp.day.stem, branch) ?? branch };
  }
  const { system, user } = buildPrompt(fs, { tier: 'free', type: c.type, sex: c.sex, todayPillar });
  const t0 = Date.now();
  const { text, usage } = await callSajuLLM({ label: 'qa:' + c.type, system, user, maxTokens: Math.round(spec.tokenBudget.free * 1.45) });
  let sections: unknown;
  try { sections = parseSections(text); } catch (e) { sections = { parseError: String(e), raw: text }; }
  return { case: c, ms: Date.now() - t0, usage, sections };
}

async function compat() {
  const a = { year: 1999, month: 4, day: 4, hour: 5, minute: 0, dayBoundaryRule: 'midnight' as const, sex: 'male' as const, longitudeE: 127 };
  const b = { year: 2000, month: 8, day: 17, hour: 21, minute: 0, dayBoundaryRule: 'midnight' as const, sex: 'female' as const, longitudeE: 127 };
  const { system, user } = computeCompat(a, b, 'lover');
  const t0 = Date.now();
  const { text, usage } = await callSajuLLM({ label: 'qa:compat', system, user, maxTokens: COMPAT_MAX_TOKENS });
  let sections: unknown;
  try { sections = parseSections(text); } catch (e) { sections = { parseError: String(e), raw: text }; }
  return { case: { kind: 'compat', relation: 'lover' }, ms: Date.now() - t0, usage, sections };
}

async function main() {
  const jobs = [...CASES.map(c => natal(c).catch(e => ({ case: c, error: String(e) }))), compat().catch(e => ({ case: 'compat', error: String(e) }))];
  const out = await Promise.all(jobs);
  console.log(JSON.stringify(out, null, 1));
}

main();
