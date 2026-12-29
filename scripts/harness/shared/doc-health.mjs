// 문서 건강 검사 — 여러 프로젝트가 같이 쓴다. 기준은 ~/harness/docs/doc-standard.md.
//
// 프로젝트를 모른다. 한도와 예외는 부르는 쪽(<프로젝트>/scripts/harness/checks/doc-health.mjs)이 넘긴다.
//
//   1) CLAUDE.md 줄 수·바이트가 한도 이하인가
//   2) 규칙 문서가 백틱으로 적은 파일 경로가 실제로 있는가
//   3) rules 의 paths 패턴마다 맞는 파일이 하나 이상 있는가. 0개면 그 규칙은 영영 안 읽힌다
//   4) 제목에 날짜가 든 이력 절이 다시 쌓이지 않는가
//   5) 적힌 프레임워크 버전이 package.json 과 맞는가

import { readFile, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { finding } from '../lib/findings.mjs';

export const DEFAULTS = {
  /** CLAUDE.md 한도 */
  maxLines: 120,
  maxBytes: 10_240,
  /** 늘 읽히는 문서. rules 는 rulesDir 에서 더한다 */
  docs: ['CLAUDE.md', 'AGENTS.md'],
  rulesDir: '.claude/rules',
  /** 경로 검사 예외: { 'CLAUDE.md': ['없어도 되는/경로'] } */
  allowMissing: {},
  /** 날짜가 있어도 되는 제목 (정확히 일치) */
  allowDatedHeadings: [],
  /** 문서에 적힌 이름 → package.json 의 이름 */
  frameworks: { 'Next.js': 'next', React: 'react', 'Tailwind CSS': 'tailwindcss', TypeScript: 'typescript', Expo: 'expo', NestJS: '@nestjs/core', Prisma: 'prisma' },
  packageJson: 'package.json',
  /** 훑지 않는 폴더 */
  skipDirs: ['node_modules', '.git', '.next', 'dist', 'build', 'out', 'coverage'],
};

/** 편집 훅용. 파일이 지워지거나 옮겨져도 깨지지만, 매 편집마다 돌면 느리므로 문서와 package.json 만 본다 */
export function interested(rel) {
  return /(^|\/)(CLAUDE|AGENTS)\.md$/.test(rel) || rel.includes('.claude/rules/') || rel === 'package.json';
}

async function 있나(p) { try { await stat(p); return true; } catch { return false; } }

async function 파일목록(root, skip) {
  const out = [];
  async function go(sub) {
    let es;
    try { es = await readdir(join(root, sub), { withFileTypes: true }); } catch { return; }
    for (const e of es) {
      if (e.isDirectory() && skip.has(e.name)) continue;
      const rel = sub ? `${sub}/${e.name}` : e.name;
      if (e.isDirectory()) await go(rel); else out.push(rel);
    }
  }
  await go('');
  return out;
}

/** `a/{b,c}/d` → [a/b/d, a/c/d]. 이스케이프한 괄호는 건드리지 않는다 */
export function expandBraces(p) {
  let depth = 0, start = -1;
  for (let i = 0; i < p.length; i++) {
    if (p[i] === '\\') { i++; continue; }
    if (p[i] === '{') { if (depth++ === 0) start = i; }
    else if (p[i] === '}' && depth > 0 && --depth === 0) {
      const parts = []; let d = 0, s = start + 1;
      for (let j = s; j <= i; j++) {
        if (p[j] === '\\') { j++; continue; }
        if (p[j] === '{') d++;
        else if (p[j] === '}' && j < i) d--;
        else if ((p[j] === ',' && d === 0) || j === i) { parts.push(p.slice(s, j)); s = j + 1; }
      }
      if (parts.length < 2) continue;
      return parts.flatMap((x) => expandBraces(p.slice(0, start) + x + p.slice(i + 1)));
    }
  }
  return [p];
}

/** 글롭 → 정규식. 닫히지 않은 `[` 는 null (아무것도 맞지 않는다) */
export function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '\\') { i++; if (i < glob.length) re += glob[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
    else if (c === '*') {
      if (glob[i + 1] === '*') {
        if (glob[i + 2] === '/' && (i === 0 || glob[i - 1] === '/')) { re += '(?:.*/)?'; i += 2; }
        else { re += '.*'; i += 1; }
      } else re += '[^/]*';
    } else if (c === '?') re += '[^/]';
    else if (c === '[') {
      const end = glob.indexOf(']', i + 2);
      if (end < 0) return null;
      re += `[${glob.slice(i + 1, end).replace(/^!/, '^').replace(/\\/g, '\\\\')}]`;
      i = end;
    } else re += c.replace(/[.+^${}()|\]]/g, '\\$&');
  }
  try { return new RegExp(`^${re}$`); } catch { return null; }
}

/** 이스케이프하지 않은 `[id]` 꼴 폴더 이름 — Next.js 동적 경로를 글자 그대로 적은 실수 */
export function unescapedBracket(glob) {
  return glob.match(/(?:^|[^\\])(\[{1,2}(?:\.\.\.)?[A-Za-z_]\w+\]{1,2})(?=\/|$|\.)/)?.[1] ?? null;
}

/**
 * 규칙 파일의 머리말에서 paths 를 읽는다. YAML 전부가 아니라 쓰는 모양만 안다.
 * @returns {{paths: string[]|null, line: number, error: string|null}} paths null = 머리말이나 paths 가 없다 (항상 읽힌다)
 */
export function readPaths(src) {
  const L = src.split(/\r?\n/);
  if (L[0] !== '---') return { paths: null, line: 1, error: null };
  const end = L.indexOf('---', 1);
  if (end < 0) return { paths: null, line: 1, error: '머리말이 닫히지 않았다' };
  const at = L.findIndex((x, i) => i > 0 && i < end && /^paths\s*:/.test(x));
  if (at < 0) return { paths: null, line: 1, error: null };

  const 값 = (raw) => {
    const s = raw.trim();
    const single = s.match(/^'((?:[^']|'')*)'\s*(?:#.*)?$/);
    if (single) return single[1].replace(/''/g, "'");
    const dbl = s.match(/^"((?:[^"\\]|\\.)*)"\s*(?:#.*)?$/);
    if (dbl) {
      // 큰따옴표 안의 `\[` 는 YAML 에서 잘못된 이스케이프라 머리말 전체가 무시된다
      if (/\\[^\\"/abefnrtv0xuU N_LP]/.test(dbl[1])) return null;
      return dbl[1].replace(/\\(["\\/])/g, '$1');
    }
    if (/^['"*&!%@`{[]/.test(s)) return null; // 따옴표 없는 * · { · [ 로 시작하면 YAML 이 다르게 읽는다
    return s.replace(/\s+#.*$/, '');
  };

  const inline = L[at].replace(/^paths\s*:/, '').trim();
  const raws = [];
  if (inline.startsWith('[')) {
    if (!inline.endsWith(']')) return { paths: [], line: at + 1, error: 'paths 를 읽을 수 없다' };
    raws.push(...inline.slice(1, -1).split(/,(?=(?:[^'"]|'[^']*'|"[^"]*")*$)/));
  } else if (inline) {
    const v = 값(inline);
    if (v === null) return { paths: [], line: at + 1, error: `paths 값을 읽을 수 없다: ${inline}` };
    // 쉼표로 나눈 문자열도 받는다. 중괄호 안의 쉼표는 나누지 않는다
    raws.push(...v.split(/,(?![^{]*\})/).map((x) => `'${x.trim().replace(/'/g, "''")}'`));
  } else {
    for (let i = at + 1; i < end; i++) {
      const m = L[i].match(/^\s*-\s+(.+)$/);
      if (m) raws.push(m[1]);
      else if (L[i].trim() && !/^\s*#/.test(L[i])) break;
    }
  }
  const paths = [];
  for (const r of raws.filter((x) => x.trim())) {
    const v = 값(r);
    if (v === null) return { paths, line: at + 1, error: `따옴표나 이스케이프가 틀렸다: ${r.trim()} — 작은따옴표로 감싼다` };
    paths.push(v);
  }
  return { paths, line: at + 1, error: paths.length ? null : 'paths 가 비어 있다' };
}

/** 코드 블록을 빈 줄로 바꾼다. 줄 번호는 그대로다 */
function 코드블록지움(src) {
  let fence = null;
  return src.split(/\r?\n/).map((l) => {
    const m = l.match(/^\s*(`{3,}|~{3,})/);
    if (fence) { if (m && m[1][0] === fence[0] && m[1].length >= fence.length) fence = null; return ''; }
    if (m) { fence = m[1]; return ''; }
    return l;
  });
}

const 확장자 = /\.(?:[cm]?[jt]sx?|json|md|mdx|css|scss|sql|ya?ml|toml|py|sh|html|prisma|txt|svg|png)$/;

/**
 * 백틱 안의 글이 리포 안의 파일 경로인가. 확실한 것만 본다 — 오탐이 나면 검사가 꺼진다.
 * @returns {string|null} 확인할 경로
 */
export function asRepoPath(code, topDirs) {
  let s = code.trim();
  if (!s.includes('/') || /\s/.test(s)) return null;            // 명령어 · 맨 파일 이름
  if (/^[a-z][a-z0-9+.-]*:/i.test(s) || /^[~/@$#]/.test(s)) return null; // URL · 홈 · 화면 주소 · 별칭
  if (/[*?<>{}|…]|\.\.\.(?!\w+\])|YYYY|XXX/.test(s)) return null; // 글롭 · 자리표시자
  s = s.replace(/^\.\//, '').replace(/(?::\d+(?:-\d+)?|#.*)$/, '');
  if (s.startsWith('../')) return null;
  // 맨 위 폴더가 실제로 있거나, 파일 확장자가 있어야 경로로 본다 (`A/B` 같은 표기는 뺀다)
  const top = s.split('/')[0];
  if (!topDirs.has(top)) return null;
  if (!확장자.test(s) && !s.endsWith('/') && s.split('/').length < 3) return null;
  return s.replace(/\/$/, '');
}

/** 제목에 날짜(2026-12-24 · 2026.12 · 2026년 12월)가 있나 */
export const DATED = /(?:19|20)\d{2}\s*(?:[-./]\s*\d{1,2}(?!\d)|년\s*\d{1,2}\s*월)/;

export async function runDocHealth({ root, label, name = 'doc-health' }, options = {}) {
  const o = { ...DEFAULTS, ...options };
  const findings = [];
  const add = (file, key, message, line = null, severity = 'medium') =>
    findings.push(finding({ check: name, id: `${label}:${file}#${key}`, file, line, severity, message }));

  const topDirs = new Set((await readdir(root, { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name));
  let ruleNames = [];
  try { ruleNames = (await readdir(join(root, o.rulesDir), { recursive: true })).filter((n) => n.endsWith('.md')).sort(); } catch { /* rules 가 없는 프로젝트 */ }
  const rules = ruleNames.map((n) => `${o.rulesDir}/${n}`);
  const pkg = await readFile(join(root, o.packageJson), 'utf8').then(JSON.parse).catch(() => null);
  const deps = pkg ? { ...pkg.devDependencies, ...pkg.dependencies } : {};
  let files = null;
  let scanned = 0;

  for (const file of [...o.docs, ...rules]) {
    let src;
    try { src = await readFile(join(root, file), 'utf8'); } catch {
      if (file === 'CLAUDE.md') add(file, 'missing', 'CLAUDE.md 가 없다', null, 'high');
      continue;
    }
    scanned++;

    if (file === 'CLAUDE.md') {
      const n = src.split('\n').length - (src.endsWith('\n') ? 1 : 0);
      const b = Buffer.byteLength(src);
      if (n > o.maxLines) add(file, 'lines', `${n}줄이다 (한도 ${o.maxLines}). 특정 파일용 규칙은 ${o.rulesDir}/, 배경은 docs/ 로 옮긴다`);
      if (b > o.maxBytes) add(file, 'bytes', `${b}바이트다 (한도 ${o.maxBytes}). 특정 파일용 규칙은 ${o.rulesDir}/, 배경은 docs/ 로 옮긴다`);
    }

    const lines = 코드블록지움(src);
    const seen = new Set();
    for (const [i, line] of lines.entries()) {
      for (const m of line.matchAll(/(?<!`)`([^`]+)`(?!`)/g)) {
        const p = asRepoPath(m[1], topDirs);
        if (!p || seen.has(p) || (o.allowMissing[file] ?? []).includes(p)) continue;
        seen.add(p);
        if (!(await 있나(join(root, p)))) add(file, `path:${p}`, `적힌 경로가 없다: ${p}`, i + 1);
      }
      const h = line.match(/^#{1,6}\s+(.+?)\s*$/)?.[1];
      if (h && DATED.test(h) && !o.allowDatedHeadings.includes(h))
        add(file, `dated:${h}`, `제목에 날짜가 있다: "${h}" — 이력을 덧붙이지 말고 지금 내용으로 고쳐 쓴다`, i + 1);

      for (const [label2, dep] of Object.entries(o.frameworks)) {
        const have = deps[dep]?.match(/\d+/)?.[0];
        if (!have) continue;
        const esc = label2.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        for (const m of line.matchAll(new RegExp(`(?<![\\w.])${esc} v?(\\d+)(?=[\\s.,)·(]|$)`, 'g')))
          if (m[1] !== have) add(file, `version:${dep}`, `${label2} ${m[1]} 이라고 적혀 있는데 ${o.packageJson} 은 ${deps[dep]} 이다`, i + 1);
      }
    }

    if (!rules.includes(file)) continue;
    const { paths, line, error } = readPaths(src);
    if (error) add(file, 'frontmatter', error, line, 'high');
    for (const raw of paths ?? []) {
      const bad = unescapedBracket(raw);
      if (bad) { add(file, `bracket:${raw}`, `paths 의 ${bad} 는 글롭에서 "글자 하나"로 읽힌다. '\\${bad}' 로 적는다: ${raw}`, line, 'high'); continue; }
      files ??= await 파일목록(root, new Set(o.skipDirs));
      // 폴더 묶음 `{a,b}` 는 하나씩 본다 — 하나가 옮겨져도 알아야 한다.
      // 확장자 묶음 `*.{ts,tsx}` 는 하나라도 맞으면 된다
      const 확장자가림 = raw.replace(/\.\{([^{}]*)\}/g, '.\u0001$1\u0002');
      for (const q of expandBraces(확장자가림)) {
        const p = q.replace(/\u0001/g, '{').replace(/\u0002/g, '}');
        const res = expandBraces(p).map(globToRegExp);
        if (res.includes(null)) add(file, `glob:${p}`, `paths 패턴을 읽을 수 없다: ${p}`, line, 'high');
        else if (!files.some((f) => res.some((re) => re.test(f)))) add(file, `glob:${p}`, `paths 패턴에 맞는 파일이 없다 — 이 규칙은 안 읽힌다: ${p}`, line, 'high');
      }
    }
  }
  return { findings, scanned };
}
