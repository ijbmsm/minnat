/** 말투 기준(docs/saju-style.md) 검사 — 테스트·스크립트 공용. */
import { findSpeechIssues } from '../speech';
import { findAiTells } from '../humanize-ko';

/**
 * 검사하지 않는 파일.
 * - AI 지시문: 금지어·예시 반말을 "쓰지 마" 로 일부러 담고 있다.
 * - mcp.ts: 외부 AI 도구용 입력 설명(화면 아님). flow.ts: 운 흐름 표를 AI 입력으로 만드는 머리말이 섞여 있고 PR #229 가 고치는 중.
 * - 2027 정밀 풀이 파일: 다른 작업(PR #229)이 고치는 중이라 그쪽이 같은 기준으로 맞춘다.
 */
export const STYLE_EXCLUDE: readonly string[] = [
  'src/lib/saju/voice.ts', 'src/lib/saju/prompt.ts', 'src/lib/saju/copy-rules.ts', 'src/lib/saju/barnum.ts',
  'src/lib/saju/report2027-prompt.ts', 'src/lib/saju/compat.ts', 'src/lib/saju/factsheet.ts',
  'src/lib/saju/features/natal.ts', 'src/lib/saju/features/compat.ts', 'src/lib/saju/features/focus.ts',
  'src/lib/saju/features/index.ts', 'src/lib/saju/features/types.ts', 'src/lib/saju/speech.ts', 'src/lib/saju/humanize-ko.ts', 'src/lib/saju/mcp.ts', 'src/lib/saju/flow.ts',
  'src/lib/saju/report2027.ts', 'src/lib/saju/report2027-sample.ts', 'src/lib/saju/report2027-server.ts',
  'src/lib/saju/report2027-percentile.ts', 'src/components/saju-2027-report.tsx', 'src/components/saju-2027-report-page.tsx',
  'src/app/saju/ui-demo/demo.tsx', 'src/app/saju/paywall-demo/demo.tsx',
];

/** 일부러 반말인 문장 — 친구에게 보내는 카톡 공유 문구 */
export const SHARE_BANMAL: readonly RegExp[] = [
  /너도 생일 넣어 봐/, /같이 나와/, /케미 보러 와/, /보러 와/,
];

/** 사주에서 용어로 쓰는 말 — im-not-ai 낱말 목록에 있어도 여기선 바꾸지 않는다 */
export const DOMAIN_TERMS: readonly string[] = ['X-14'];

export function styleIssuesOf(text: string): string[] {
  const out: string[] = [];
  if (!SHARE_BANMAL.some(r => r.test(text))) {
    for (const i of findSpeechIssues(text)) out.push(`말투:${i.kind} "${i.sentence.slice(0, 50)}"`);
  }
  for (const t of findAiTells(text)) if (!DOMAIN_TERMS.includes(t.id)) out.push(`AI티:${t.id} ${t.word} [${t.hit}]`);
  return out;
}
