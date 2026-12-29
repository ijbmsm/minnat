// M-04 — 문서 기준. 본체는 shared/doc-health.mjs, 여기는 minnat 의 범위만 넘긴다.
//
// 본체는 ~/harness/shared/doc-health.mjs 의 **사본**이다. CI 에는 ~/harness 가 없다 (run.mjs 와 같은 이유).
// 로컬도 사본을 쓴다 — 로컬과 CI 의 판정이 갈리지 않는다. 원본과 달라지면 selftest 가 알린다.
// 사본을 직접 고치지 않는다. 원본을 고치고 다시 복사한다.

import { interested, runDocHealth } from '../shared/doc-health.mjs';

export const name = 'doc-health';
export const constraint = 'M-04';
export const scope = 'repo';
export { interested };

export async function run(ctx) {
  // 크롤러는 CLAUDE.md 를 두지 않는다
  if (ctx.label !== 'minnat') return { findings: [], scanned: 0 };
  return runDocHealth({ ...ctx, name }, { docs: ['CLAUDE.md', 'AGENTS.md', 'docs/known-issues.md'] });
}
