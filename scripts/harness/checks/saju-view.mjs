// M-05 — 사주 화면은 결과와 로그인 이동을 한 곳(src/lib/saju/viewing.ts)으로만 다룬다.
//
// 화면마다 sessionStorage 키를 만들고 로그인 주소를 직접 짜서, 나가는 길이 늘 때마다
// 보던 결과가 사라지거나 다른 화면이 저절로 열렸다 (2026-12-30 재현).
// 주석은 걷어내고 본다. 공유 링크를 잠깐 담는 SHARE_INVITE_KEY 는 결과가 아니라서 뺀다.

import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { finding } from '../lib/findings.mjs';
import { withoutJsComments } from '../lib/source.mjs';
import { ROOT } from '../harness.config.mjs';

export const name = 'saju-view';
export const constraint = 'M-05';
export const scope = 'repo';

const DIR = 'src/components';
const IS_SCREEN = /^(saju-.*|today-button)\.tsx$/;

export function interested(rel) {
  return rel.startsWith(`${DIR}/`) && IS_SCREEN.test(rel.slice(DIR.length + 1));
}

const RULES = [
  { id: 'storage', re: /sessionStorage\s*\.\s*(?:get|set|remove)Item\(\s*(?!SHARE_INVITE_KEY\b)/g, message: 'sessionStorage 를 직접 쓴다 — src/lib/saju/viewing.ts 의 함수를 쓸 것' },
  { id: 'login', re: /\/auth\/login\?next=/g, message: '로그인 주소를 직접 짠다 — loginToView 나 lib/login.ts 의 loginHref 를 쓸 것' },
  { id: 'write', re: /fetch\(\s*['"`]\/api\/saju\//g, message: '서버를 직접 부른다 — src/lib/saju/call.ts 의 call, AI 글은 write-client.ts 의 writeReading 을 쓸 것' },
  { id: 'dialog', re: /(?<![\w.])(?:window\.)?(?:confirm|alert)\(/g, message: '브라우저 기본 창을 띄운다 — src/components/saju-confirm.tsx 의 useConfirm 을 쓸 것' },
];

export async function run(ctx) {
  if (ctx.label !== 'minnat') return { findings: [], scanned: 0 };
  let files = [];
  try { files = (await readdir(join(ROOT, DIR))).filter((f) => IS_SCREEN.test(f)); } catch { /* 표본에 없을 수 있다 */ }
  const findings = [];
  for (const f of files) {
    const file = `${DIR}/${f}`;
    const code = withoutJsComments(await readFile(join(ROOT, file), 'utf8'));
    for (const { id, re, message } of RULES) {
      let seen = 0;
      for (const m of code.matchAll(re)) {
        seen++;
        const line = code.slice(0, m.index).split('\n').length;
        findings.push(finding({ check: name, id: `minnat:saju-view#${file}#${id}#${seen}`, file, line, severity: 'high', message, evidence: code.split('\n')[line - 1]?.trim().slice(0, 80) }));
      }
    }
  }
  return { findings, scanned: files.length };
}
