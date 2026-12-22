/**
 * 2027 정밀 풀이 QA — 숫자로 본다 (프롬프트 체크리스트 6번).
 *   npx tsx scripts/report2027-qa.ts
 * 1) 개인화: 생일 600개에서 무료 카드(총운 좋은 달·조심할 달)와 정밀 풀이(일·돈·연애 각각의 좋은 달·조심할 달)가
 *    몇 가지로 갈리는지, 가장 흔한 패턴이 몇 %인지.
 * 2) 샘플 풀이 근거 검사: 지운 문장 수, 보편 문장 평균, 용어 수.
 */
import { calcSajuServer } from '../src/lib/saju/server';
import { analyzeChart } from '../src/lib/saju/chart';
import { flowInputFromChart } from '../src/lib/saju/flow';
import { wrappedOf } from '../src/lib/saju/wrapped';
import { report2027Of } from '../src/lib/saju/report2027';
import { validateReport, reportQuality } from '../src/lib/saju/report2027-prompt';
import { SAMPLE_BIRTH as B, SAMPLE_TEXT } from '../src/lib/saju/report2027-sample';

let seed = 7;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const free = new Map<string, number>(), paid = new Map<string, number>();
const N = 600;
for (let i = 0; i < N; i++) {
  const y = 1970 + Math.floor(rnd() * 36), m = 1 + Math.floor(rnd() * 12), d = 1 + Math.floor(rnd() * 28);
  const s = rnd() < 0.5 ? 'male' : 'female' as const;
  const h = Math.floor(rnd() * 24);
  const fp0 = calcSajuServer(y, m, d, null, s, 127, 0, 'midnight');
  const w = wrappedOf(flowInputFromChart(analyzeChart(fp0), s), fp0.day.branch);
  const fk = `${w.best.join('·')}/${w.worst}`;
  free.set(fk, (free.get(fk) ?? 0) + 1);
  const fp = calcSajuServer(y, m, d, h, s, 127, 0, 'midnight');
  const r = report2027Of(flowInputFromChart(analyzeChart(fp), s), { hourKnown: true });
  const pk = (['career', 'money', 'love'] as const).map(k => `${r.domains[k].best.join('·')}/${r.domains[k].worst}`).join('|');
  paid.set(pk, (paid.get(pk) ?? 0) + 1);
}
const top = (mp: Map<string, number>) => Math.max(...mp.values()) / N * 100;
console.log(`무료 카드 달 패턴: ${free.size}가지, 가장 흔한 것 ${top(free).toFixed(1)}%`);
console.log(`정밀 풀이 달 패턴(일·돈·연애): ${paid.size}가지, 가장 흔한 것 ${top(paid).toFixed(1)}%`);

const fp = calcSajuServer(B.year, B.month, B.day, B.hour, B.sex, 127, 0, 'midnight');
const data = report2027Of(flowInputFromChart(analyzeChart(fp), B.sex), { hourKnown: true });
const { text, dropped } = validateReport(SAMPLE_TEXT, data);
console.log('샘플 품질', reportQuality(text, dropped));
