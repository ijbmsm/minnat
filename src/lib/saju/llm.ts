/**
 * 사주 LLM 호출 공통 — 서버 전용.
 *
 * 결정 (SAJU_PLAN_V2 §1 ⑤): 무료·유료 구분 없이 Sonnet 단일. effort medium.
 * 2026-12: Sonnet 5 → Sonnet 5.5 (같은 단가 $2/$10, 캐시 읽기 $0.10). 사주 풀이는 문장 품질이 곧 제품이라 Haiku 로 내리지 않는다.
 * Sonnet 5.5 는 드물게 안전 분류기가 응답을 거절(stop_reason=refusal)한다 — 그때는 Sonnet 5 로 한 번 다시 부른다.
 * 시스템 프롬프트(불변부)에 prompt cache 를 걸고, 사용자별 데이터는 전부 user 메시지로 보낸다.
 * 매 호출 usage 를 로그로 남겨 실제 비용을 실측한다 (STATUS.md: 지금까지 비용은 전부 추정).
 */
import Anthropic from '@anthropic-ai/sdk';

export const SAJU_MODEL = 'claude-sonnet-5-5';
/** 거절 시 한 번만 다시 부를 모델 */
export const SAJU_FALLBACK_MODEL = 'claude-sonnet-5';
export type SajuEffort = 'low' | 'medium' | 'high';
export const SAJU_EFFORT: SajuEffort = 'medium';

let _client: Anthropic | null = null;
export function getAnthropic(): Anthropic {
  if (!_client) _client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  return _client;
}

export interface SajuLLMUsage {
  input:         number;
  cacheRead:     number;
  cacheCreation: number;
  output:        number;
}

export interface SajuLLMResult {
  text:  string;
  usage: SajuLLMUsage;
}

/**
 * @param label  로그 식별자 (예: 'reading:full', 'compat')
 * @param system 불변 시스템 프롬프트 — 여기에 cache_control 이 붙는다. 사용자별 문자열을 넣지 말 것.
 */
export async function callSajuLLM(args: {
  label:     string;
  system:    string;
  user:      string;
  maxTokens: number;
  effort?:   SajuEffort;
}): Promise<SajuLLMResult> {
  const { label, system, user, maxTokens, effort = SAJU_EFFORT } = args;

  // 스트리밍으로 받아 끝난 메시지만 쓴다 — 종합 풀이(2.4.0)는 출력이 길어 한 번에 받는 요청은 끊길 수 있다
  const call = (model: string) => getAnthropic().messages.stream({
    model,
    max_tokens: maxTokens,
    output_config: { effort },
    system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: user }],
  }).finalMessage();

  let model = SAJU_MODEL;
  let msg = await call(model);
  if ((msg.stop_reason as string) === 'refusal') {
    console.warn(`[saju usage] ${label} ${model} refusal → ${SAJU_FALLBACK_MODEL} 로 재시도`);
    model = SAJU_FALLBACK_MODEL;
    msg = await call(model);
    if ((msg.stop_reason as string) === 'refusal') throw new Error('AI 가 이 요청에 답하지 않았습니다');
  }

  const usage: SajuLLMUsage = {
    input:         msg.usage.input_tokens,
    cacheRead:     msg.usage.cache_read_input_tokens ?? 0,
    cacheCreation: msg.usage.cache_creation_input_tokens ?? 0,
    output:        msg.usage.output_tokens,
  };
  // Sonnet 5.5 기준 $2/$10 per 1M, 캐시 읽기 $0.10·쓰기 1.25배. 대략치 — 실제 청구는 콘솔 기준.
  const estUsd = (usage.input * 2 + usage.cacheRead * 0.1 + usage.cacheCreation * 2.5 + usage.output * 10) / 1_000_000;
  console.info(`[saju usage] ${label} model=${model} effort=${effort} in=${usage.input} cacheRead=${usage.cacheRead} cacheWrite=${usage.cacheCreation} out=${usage.output} est=$${estUsd.toFixed(4)} stop=${msg.stop_reason}`);
  await recordSajuSpend(model, usage, estUsd);
  if (usage.cacheRead === 0 && usage.cacheCreation === 0) {
    console.warn(`[saju usage] ${label} prompt cache 미적용 — system 이 최소 캐시 길이 미만이거나 매번 바뀜`);
  }

  // 생각(thinking) 블록이 앞에 올 수 있다 — 텍스트 블록만 모은다
  const text = msg.content.map(b => (b.type === 'text' ? b.text : '')).join('').trim();
  if (!text) throw new Error('LLM 응답 없음');
  return { text, usage };
}


// ── 예산 (2026-12-16) ─────────────────────────────────────────────────────────
// 크롤러와 같은 장부(api_spend, supabase/046)에 쓴다. 한도 확인은 spend.ts reserveLLMCall.
async function recordSajuSpend(model: string, u: SajuLLMUsage, cost: number): Promise<void> {
  try {
    const { createServiceClient } = await import('@/lib/supabase/service');
    await createServiceClient().rpc('add_api_spend', {
      p_day: new Date().toISOString().slice(0, 10), p_feature: 'saju', p_model: model,
      p_input: u.input + u.cacheRead + u.cacheCreation, p_output: u.output, p_cost: Number(cost.toFixed(6)),
    });
  } catch (e) {
    console.warn(`[saju budget] 지출 기록 실패: ${String(e).slice(0, 120)}`);
  }
}
