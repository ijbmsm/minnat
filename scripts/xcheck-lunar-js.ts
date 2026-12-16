/* eslint-disable */
// 사주 엔진 ↔ lunar-javascript(6tail) 교차 검증. 무작위 출생 N건.
import { readFileSync } from 'fs';
import { join } from 'path';
// @ts-ignore
import { Solar } from 'lunar-javascript';
import { buildSeolgiIndex } from '../src/lib/saju/seolgi-loader';
import { computeFourPillars, fromKST } from '../src/lib/saju/engine';
import { STEM_DATA, BRANCH_DATA } from '../src/lib/saju/constants';

const idx = buildSeolgiIndex(JSON.parse(readFileSync(join(process.cwd(), 'public', 'seolgi.json'), 'utf-8')));
const hz = (p: any) => p ? STEM_DATA[p.stem as keyof typeof STEM_DATA].hanja + BRANCH_DATA[p.branch as keyof typeof BRANCH_DATA].hanja : '-';
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const N = Number(process.argv[2] ?? 3000);
const mism: Record<string, number> = { year: 0, month: 0, day: 0, hour: 0, dir: 0, daeunGz: 0, daeunYear: 0 };
const samples: Record<string, string[]> = {};
for (let i = 0; i < N; i++) {
  const y = 1930 + Math.floor(rnd() * 110), m = 1 + Math.floor(rnd() * 12), d = 1 + Math.floor(rnd() * 28);
  const h = Math.floor(rnd() * 24), mi = Math.floor(rnd() * 60); const sex = rnd() < 0.5 ? 'male' : 'female';
  const b = fromKST(y, m, d, h, mi, 127.0, 'midnight');
  const fp = computeFourPillars(idx, b, sex as any);
  // 연·월: 같은 UTC 인스턴트를 베이징시(+8)로
  const bj = new Date(b.birthUTC.getTime() + 8 * 3600_000);
  const s1 = Solar.fromYmdHms(bj.getUTCFullYear(), bj.getUTCMonth() + 1, bj.getUTCDate(), bj.getUTCHours(), bj.getUTCMinutes(), bj.getUTCSeconds());
  const e1 = s1.getLunar().getEightChar();
  // 일·시: 진태양시 날짜·시각, 夜子時는 당일(sect 2)
  const s2 = Solar.fromYmdHms(b.solarDate.year, b.solarDate.month, b.solarDate.day, b.solarTime!.hour, b.solarTime!.minute, 0);
  const e2 = s2.getLunar().getEightChar(); e2.setSect(2);
  const ours = { year: hz(fp.year), month: hz(fp.month), day: hz(fp.day), hour: hz(fp.hour) };
  const ref = { year: e1.getYear(), month: e1.getMonth(), day: e2.getDay(), hour: e2.getTime() };
  for (const k of ['year', 'month', 'day', 'hour'] as const) {
    if ((ours as any)[k] !== (ref as any)[k]) { mism[k]++; (samples[k] ??= []).length < 4 && samples[k].push(`${y}-${m}-${d} ${h}:${mi} solar ${b.solarTime!.hour}:${b.solarTime!.minute} ours=${(ours as any)[k]} ref=${(ref as any)[k]}`); }
  }
  const yun = e1.getYun(sex === 'male' ? 1 : 0);
  const fwd = fp.daeun[0].pillar.gz === (fp.month.gz + 1) % 60;
  if (fwd !== yun.isForward()) mism.dir++;
  const dy = yun.getDaYun().slice(1, 9);
  const refGz = dy.map((x: any) => x.getGanZhi()).join(',');
  if (fp.daeun.map((x: any) => hz(x.pillar)).join(',') !== refGz) mism.daeunGz++;
  if (fp.daeun[0].startYear !== dy[0].getStartYear()) { mism.daeunYear++; (samples.daeunYear ??= []).length < 6 && samples.daeunYear.push(`${y}-${m}-${d} ${sex} ours ${fp.daeun[0].startAge}/${fp.daeun[0].startYear} ref ${dy[0].getStartAge()}/${dy[0].getStartYear()} (${yun.getStartYear()}y${yun.getStartMonth()}m${yun.getStartDay()}d)`); }
}
console.log('N', N, mism); console.log(JSON.stringify(samples, null, 1));
