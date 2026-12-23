/** 테스트·스크립트 공용 — 사주 화면 소스에서 한국어 문자열 조각을 뽑는다 (주석 제외). */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

export interface Piece { file: string; line: number; text: string }

function walk(dir: string, out: string[]) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) { if (f !== '__tests__') walk(p, out); }
    else if (/\.(ts|tsx)$/.test(f)) out.push(p);
  }
}

export function sajuSourceFiles(root: string, exclude: readonly string[]): string[] {
  const out: string[] = [];
  walk(join(root, 'src/lib/saju'), out);
  walk(join(root, 'src/app/saju'), out);
  for (const f of readdirSync(join(root, 'src/components'))) {
    const p = join(root, 'src/components', f);
    if (statSync(p).isDirectory()) { if (f.includes('saju')) walk(p, out); }
    else if (/^saju-.*\.tsx$/.test(f) || f === 'site-footer.tsx') out.push(p);
  }
  // 허브 FAQ·소개 문구 (2026-12-23 말투 기준 추가 때 빠져 있던 것)
  out.push(join(root, 'src/lib/saju-pages.ts'));
  return out.filter(p => !exclude.some(e => p.replace(/\\/g, '/').endsWith(e)));
}

const STR = /(['"`])((?:\\.|(?!\1)[^\\])*?)\1/g;
const JSX = />([^<>{}]*[가-힣][^<>{}]*)</g;

export function koreanPieces(file: string): Piece[] {
  const src = readFileSync(file, 'utf-8');
  const out: Piece[] = [];
  let inBlock = false;
  src.split('\n').forEach((raw, i) => {
    let line = raw;
    if (inBlock) { const e = line.indexOf('*/'); if (e < 0) return; line = line.slice(e + 2); inBlock = false; }
    line = line.replace(/\/\*.*?\*\//g, '').replace(/\{\s*\/\*.*?\*\/\s*\}/g, '');
    const s = line.indexOf('/*');
    if (s >= 0) { line = line.slice(0, s); inBlock = true; }
    if (/^\s*(\/\/|\*)/.test(line)) return;
    line = line.replace(/(^|[^:'"`])\/\/.*$/, '$1');
    for (const m of line.matchAll(STR)) if (/[가-힣]/.test(m[2])) out.push({ file, line: i + 1, text: m[2] });
    for (const m of line.matchAll(JSX)) out.push({ file, line: i + 1, text: m[1].trim() });
  });
  return out;
}
