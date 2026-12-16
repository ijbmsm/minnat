/**
 * 저장된 풀이 하나를 "지금 프롬프트"로 다시 만들어 QA 표(saju_qa_runs)에만 넣는다.
 *   READING_ID=<uuid> npx tsx scripts/qa-regen.ts
 * 필요한 환경변수: SUPABASE_URL, SUPABASE_SERVICE_KEY, ANTHROPIC_API_KEY (GitHub Actions secret 으로만).
 *
 * - 사용자 계정·풀이 이력(saju_readings)·크레딧·월 호출 카운터는 건드리지 않는다.
 * - 출생정보와 본문은 로그에 찍지 않는다 (공개 저장소의 Actions 로그는 누구나 본다). 개수·토큰만.
 * - 생성 경로는 실서비스와 같다: calcSajuServer → buildFactSheet → buildPrompt → callSajuLLM → parseSections.
 */
import { createClient } from '@supabase/supabase-js';
import { calcSajuServer } from '../src/lib/saju/server';
import { buildFactSheet, FACTSHEET_VERSION } from '../src/lib/saju/factsheet';
import { buildPrompt, type ReadingType } from '../src/lib/saju/prompt';
import { callSajuLLM, SAJU_MODEL } from '../src/lib/saju/llm';
import { parseSections } from '../src/lib/saju/pipeline';
import { NATAL_FEATURES } from '../src/lib/saju/features/natal';

async function main(): Promise<void> {
  const id = process.env.READING_ID;
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_KEY;
  if (!id || !url || !key || !process.env.ANTHROPIC_API_KEY) throw new Error('READING_ID·SUPABASE_URL·SUPABASE_SERVICE_KEY·ANTHROPIC_API_KEY 필요');
  const db = createClient(url, key, { auth: { persistSession: false } });

  const { data: r, error } = await db.from('saju_readings')
    .select('type,birth_year,birth_month,birth_day,birth_hour,birth_minute,birth_sex,birth_longitude,birth_name,concern,cache_key')
    .eq('id', id).single();
  if (error || !r) throw new Error(`풀이를 못 읽음: ${error?.message ?? 'not found'}`);

  const type = r.type as ReadingType;
  const tier: 'free' | 'paid' = String(r.cache_key ?? '').includes(':paid:') ? 'paid' : 'free';
  const sex = r.birth_sex === 'female' ? 'female' : 'male';
  const fp = calcSajuServer(r.birth_year, r.birth_month, r.birth_day, r.birth_hour, sex, r.birth_longitude ?? 127.0, r.birth_minute ?? 0, 'midnight');
  const fs = buildFactSheet(fp, tier, type, { name: r.birth_name ?? undefined, concern: r.concern ?? undefined, applyHapHwa: false });
  const { system, user } = buildPrompt(fs, { tier, type, sex });
  const maxTokens = Math.round(NATAL_FEATURES[type].tokenBudget[tier] * 1.45);
  const { text, usage } = await callSajuLLM({ label: `qa-regen:${type}`, system, user, maxTokens });
  const sections = parseSections(text);

  const { error: insErr } = await db.from('saju_qa_runs').insert({
    source_reading_id: id, engine_version: FACTSHEET_VERSION, model: SAJU_MODEL, sections, usage,
  });
  if (insErr) throw new Error(`저장 실패: ${insErr.message}`);
  console.log(`ok — ${sections.length}개 섹션, version ${FACTSHEET_VERSION}, out ${usage.output} tokens`);
}

main().catch(e => { console.error(e instanceof Error ? e.message : String(e)); process.exit(1); });
