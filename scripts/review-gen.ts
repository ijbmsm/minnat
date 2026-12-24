/**
 * 검토용 결과물 뽑기 — 한 사람(가짜 생일)으로 풀이 여섯 가지를 지금 지시문 그대로 새로 쓴다.
 *   npx tsx scripts/review-gen.ts <outDir> [--only=full,today,love,career,compat,report]
 * 운영 경로(api/saju/reading·compat·2027-report)와 같은 함수를 같은 순서로 부른다. DB·캐시에는 쓰지 않는다.
 *   --love=dating 처럼 붙이면 연애운을 그 상황으로 쓴다.
 *   --two-stage 를 붙이면 파는 풀이(종합·연애·직업·궁합)를 맛보기 → 이어 쓰기 두 단계로 쓴다 (paywall/two-stage.ts). 한 번에 쓴 것과 견줄 때.
 */
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { loadEnvLocal } from './kasi';

loadEnvLocal();
delete process.env.SUPABASE_SERVICE_KEY; // 지출 장부(api_spend)에도 쓰지 않는다

const ME = { year: 2004, month: 3, day: 8, hour: 15, minute: 0, sex: 'female' as const, longitudeE: 127.0, dayBoundaryRule: 'midnight' as const, name: '하늘' };
const YOU = { year: 2002, month: 7, day: 19, hour: 9, minute: 0, sex: 'male' as const, longitudeE: 127.0, dayBoundaryRule: 'midnight' as const, name: '바다' };

async function main() {
  const out = process.argv[2]; if (!out) throw new Error('outDir');
  mkdirSync(out, { recursive: true });
  const only = process.argv.find(a => a.startsWith('--only='))?.slice(7).split(',') ?? ['full', 'today', 'love', 'career', 'compat', 'report'];

  const { calcSajuServer, getSeolgiIndex } = await import('../src/lib/saju/server');
  const { buildFactSheet } = await import('../src/lib/saju/factsheet');
  const { buildPrompt } = await import('../src/lib/saju/prompt');
  const { NATAL_FEATURES, COMPAT_FEATURE } = await import('../src/lib/saju/features');
  const { callSajuLLM } = await import('../src/lib/saju/llm');
  const { parseFittedSections } = await import('../src/lib/saju/pipeline');
  const { dayPillarOn } = await import('../src/lib/saju/chart');
  const { kstDate } = await import('../src/lib/saju/time');
  const { getSipshin, getBranchSipshin } = await import('../src/lib/saju/sipshin');

  // --love=single|some|dating|married — 연애운의 지금 상황 (features/love-status.ts)
  const loveArg = process.argv.find(a => a.startsWith('--love='))?.slice(7);
  const loveStatus = loveArg === 'single' || loveArg === 'some' || loveArg === 'dating' || loveArg === 'married' ? loveArg : undefined;
  const twoStage = process.argv.includes('--two-stage');
  const ts = await import('../src/lib/saju/paywall/two-stage');
  const { veilSections } = await import('../src/lib/saju/paywall/catalog');
  /** 운영 라우트와 같은 순서: 맛보기 → (결제 확인) → 이어 쓰기 */
  const writeTwoStage = async (reading: string, labels: string[], system: string, user: string, fullMax: number) => {
    const t0 = Date.now();
    const a = await callSajuLLM({ label: `review:${reading}:preview`, system, user: user + ts.previewSuffix(reading, labels), maxTokens: ts.previewMaxTokens(fullMax, labels.length, ts.freeCount(reading, labels)) });
    const preview = parseFittedSections(labels, `review:${reading}:preview`)(a.text);
    const t1 = Date.now();
    const todo = preview.filter(x => !x.body.trim()).map(x => x.label ?? '');
    const b = await callSajuLLM({ label: `review:${reading}:rest`, system, user: user + ts.restSuffix(preview), maxTokens: fullMax });
    const merged = ts.mergeRest(preview, parseFittedSections(todo, `review:${reading}:rest`)(b.text));
    if (!merged) throw new Error(`${reading}: 이어 쓴 편이 모자람`);
    return { preview: veilSections(reading, preview, false), sections: merged, usagePreview: a.usage, usageRest: b.usage, secondsPreview: Math.round((t1 - t0) / 1000), secondsRest: Math.round((Date.now() - t1) / 1000) };
  };

  const save = (name: string, v: unknown) => { writeFileSync(join(out, `${name}.json`), JSON.stringify(v, null, 2)); console.log('saved', name); };

  const jobs: Promise<void>[] = [];
  for (const type of ['full', 'today', 'love', 'career'] as const) {
    if (!only.includes(type)) continue;
    jobs.push((async () => {
      const fp = calcSajuServer(ME.year, ME.month, ME.day, ME.hour, ME.sex, ME.longitudeE, ME.minute, ME.dayBoundaryRule);
      const fs = buildFactSheet(fp, 'free', type, { name: ME.name, concern: undefined, loveStatus, applyHapHwa: false });
      const spec = NATAL_FEATURES[type];
      let todayPillar: { stem: string; branch: string; sipshinStem: string; sipshinBranch: string } | undefined;
      if (spec.needsTodayPillar) {
        const { year, month, day } = kstDate();
        const { stem, branch } = dayPillarOn(getSeolgiIndex(), year, month, day);
        todayPillar = { stem, branch, sipshinStem: getSipshin(fp.day.stem, stem) ?? stem, sipshinBranch: getBranchSipshin(fp.day.stem, branch) ?? branch };
      }
      const { system, user } = buildPrompt(fs, { tier: 'free', type, sex: ME.sex, todayPillar });
      if (twoStage) {
        if (!ts.isTwoStage(type)) return;
        const r = await writeTwoStage(type, spec.sections.map(x => x.label), system, user, Math.round(spec.tokenBudget.free * 1.45));
        save(type, { response: { cacheKey: `review:${type}`, cached: false, sections: r.sections, tier: 'free', cautions: fs.cautions, credit: { via: 'seen', balance: -1, free: true } }, ...r });
        return;
      }
      const t0 = Date.now();
      const { text, usage } = await callSajuLLM({ label: `review:${type}`, system, user, maxTokens: Math.round(spec.tokenBudget.free * 1.45) });
      const sections = parseFittedSections(spec.sections.map(s => s.label), `review:${type}`)(text);
      save(type, {
        response: { cacheKey: `review:${type}`, cached: false, sections, tier: 'free', cautions: fs.cautions, ...(todayPillar ? { todayPillar } : {}), credit: { via: 'seen', balance: -1, free: true } },
        prompt: { system, user }, usage, seconds: Math.round((Date.now() - t0) / 1000),
      });
    })());
  }

  if (only.includes('compat')) jobs.push((async () => {
    const { computeCompat, COMPAT_MAX_TOKENS } = await import('../src/lib/saju/compat-server');
    const c = computeCompat(ME, YOU, 'lover', 'free');
    if (twoStage) {
      const r = await writeTwoStage('compat', COMPAT_FEATURE.sections.map(x => x.label), c.system, c.user, COMPAT_MAX_TOKENS);
      save('compat', { response: { cacheKey: 'review:compat', cached: false, sections: r.sections, analysis: c.analysis, tier: 'free', textA: c.textA === 'a' ? 'self' : 'partner', credit: { via: 'seen', balance: -1, free: true } }, ...r });
      return;
    }
    const t0 = Date.now();
    const { text, usage } = await callSajuLLM({ label: 'review:compat', system: c.system, user: c.user, maxTokens: COMPAT_MAX_TOKENS });
    const sections = parseFittedSections(COMPAT_FEATURE.sections.map(s => s.label), 'review:compat')(text);
    save('compat', {
      response: { cacheKey: 'review:compat', cached: false, sections, analysis: c.analysis, tier: 'free', textA: c.textA === 'a' ? 'self' : 'partner', credit: { via: 'seen', balance: -1, free: true } },
      prompt: { system: c.system, user: c.user }, usage, seconds: Math.round((Date.now() - t0) / 1000),
    });
  })());

  if (only.includes('report') && !twoStage) jobs.push((async () => {
    const { reportDataFor, reportCanonFor, report2027Chart, parseReportJson } = await import('../src/lib/saju/report2027-server');
    const { REPORT_SYSTEM, REPORT_MAX_TOKENS, reportUserMessage, validateReport, reportQuality } = await import('../src/lib/saju/report2027-prompt');
    // --love 를 주면 새해 운세도 그 상황으로 (기혼이면 연애 재료가 부부 사이의 말로 바뀐다)
    const data = reportDataFor(ME, loveStatus ?? null);
    const user = reportUserMessage(data, 'office', reportCanonFor(ME, loveStatus ?? null));
    const t0 = Date.now();
    const res = await callSajuLLM({ label: 'review:report2027', system: REPORT_SYSTEM, user, maxTokens: REPORT_MAX_TOKENS });
    let raw: unknown;
    try { raw = parseReportJson(res.text); } catch (e) { writeFileSync(join(out, 'report-raw.txt'), res.text); throw e; }
    const { text, dropped } = validateReport(raw, data);
    save('report', { person: ME, situation: 'office', data, text, raw, chart: report2027Chart(ME, loveStatus ?? null), dropped, quality: reportQuality(text, dropped), prompt: { system: REPORT_SYSTEM, user }, usage: res.usage, seconds: Math.round((Date.now() - t0) / 1000) });
  })());

  const r = await Promise.allSettled(jobs);
  r.forEach(x => { if (x.status === 'rejected') console.error('FAILED', x.reason instanceof Error ? x.reason.stack : x.reason); });
  if (r.some(x => x.status === 'rejected')) process.exit(2);
}
main().catch(e => { console.error(e); process.exit(2); });
