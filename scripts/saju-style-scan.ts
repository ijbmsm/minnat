/**
 * 사주 화면 문구가 docs/saju-style.md 기준(해요체·AI 티 낱말)에 맞는지 파일별로 본다.
 *   npx tsx scripts/saju-style-scan.ts              ← 사주 화면 전체
 *   npx tsx scripts/saju-style-scan.ts src/lib/saju/hooks.ts …   ← 이 파일만
 * 테스트(copy-rules.test.ts)와 같은 검사기·같은 허용 목록을 쓴다.
 */
import { join } from 'node:path';
import { sajuSourceFiles, koreanPieces } from '../src/lib/saju/__tests__/copy-scan';
import { STYLE_EXCLUDE, styleIssuesOf } from '../src/lib/saju/__tests__/style-scan';

const ROOT = join(__dirname, '..');
const only = process.argv.slice(2).map(a => join(ROOT, a));
const files = only.length ? only : sajuSourceFiles(ROOT, STYLE_EXCLUDE);
let n = 0;
for (const f of files) for (const p of koreanPieces(f)) for (const i of styleIssuesOf(p.text)) {
  n++; console.log(`${f.replace(ROOT + '/', '')}:${p.line}\t${i}\t${p.text.slice(0, 90)}`);
}
console.log(`\n${n} issues`);
process.exit(n ? 1 : 0);
