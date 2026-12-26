/**
 * POST /api/saju/compat
 *
 * 두 사람 생년월일시 입력 → 궁합 분석 → AI 해석 반환
 * 입구: 두 사람 출생정보 → 공통 엔진(compat-server.computeCompat)
 * 처리: pipeline.runPaidReading — 원국 풀이와 같은 순서(이미 본 풀이 → 크레딧 → 캐시 → LLM → 저장)
 * 저장은 본인 행만 (상대는 초대 경로에서만 저장)
 */

import { NextRequest, NextResponse } from 'next/server';
import { veilSections } from '@/lib/saju/paywall/catalog';
import { legacyReadingFor, readingOpenFor } from '@/lib/saju/paywall/entitle';
import { continueIfOwned } from '@/lib/saju/paywall/continue';
import { freeCount, isIncomplete, isTwoStage, mergeRest, previewMaxTokens, previewSuffix, restSuffix } from '@/lib/saju/paywall/two-stage';
import { z } from 'zod';
import type { CompatAnalysis } from '@/lib/saju/compat';
import { createClient } from '@/lib/supabase/server';
import { callSajuLLM } from '@/lib/saju/llm';
import { cacheGet, cacheSet, cacheDel } from '@/lib/saju/cache';
import { chargeForReading, refundCredit, maybeRewardReferrer, isSajuFree } from '@/lib/saju/credits';
import { reserveLLMCall, releaseLLMCall, MonthlyCapError } from '@/lib/saju/spend';
import { computeCompat, saveCompatReading, findSeenCompat, PersonSchema, RelationSchema, COMPAT_MAX_TOKENS, type CompatPerson } from '@/lib/saju/compat-server';
import { parseFittedSections, runPaidReading } from '@/lib/saju/pipeline';
import { COMPAT_FEATURE } from '@/lib/saju/features';
import { generationLock } from '@/lib/saju/generating';

export const maxDuration = 120;
import type { ReadingCredit } from '@/app/api/saju/reading/route';
import { SAJU_ERROR } from '@/lib/saju/error-copy';

// ── 요청 스키마 ──

const RequestSchema = z.object({
  personA:  PersonSchema,
  personB:  PersonSchema,
  relation: RelationSchema,
  tier:     z.enum(['free', 'paid']).default('free'),
  refresh:  z.boolean().default(false),
  // 유료 전환 전에 받아 둔 궁합을 두고 지금 기준으로 새로 받는다 (새 글은 손님과 같이 잠긴다) — 풀이 라우트와 같다
  fresh:    z.boolean().default(false),
});

// ── 응답 타입 ──

export interface CompatSection {
  /** 고정 카테고리 라벨 (케미·속도·갈등…). 구버전 저장분에는 없을 수 있다. */
  label?: string;
  title: string;
  body:  string;
  /** 문단을 읽는 법 — 'lmr'(결론·더 들여다보기·근거) · 'todos'(풀이 끝 해볼 것 세 줄). 없으면 예전 모양 (writing-standard.ts) */
  shape?: 'lmr' | 'todos';
  /** 사지 않아 잠긴 편 — 본문 없이 라벨과 제목만 */
  locked?: boolean;
  /** 열려 있지만 아직 안 쓰인 편 (산 직후 이어 쓰는 중) */
  pending?: boolean;
}

export interface CompatResponse {
  cacheKey:   string;
  cached:     boolean;
  sections:   CompatSection[];
  analysis:   CompatAnalysis;
  tier:       'free' | 'paid';
  /** 풀이 글의 'A' 가 나(personA·self)인지 상대인지 — 화면이 이름으로 바꾼다 (compat-names.ts). 예전 저장분에는 없다 */
  textA?:     'self' | 'partner';
  readingId?: string;
  credit?:    ReadingCredit;
  /** 유료 전환 전에 받아 둔 궁합을 그대로 돌려준 것 */
  legacy?:    boolean;
}


// ── Route Handler ──

export async function POST(req: NextRequest): Promise<NextResponse> {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: SAJU_ERROR.notReady }, { status: 503 });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: SAJU_ERROR.login }, { status: 401 });

  let body: z.infer<typeof RequestSchema>;
  try {
    body = RequestSchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: SAJU_ERROR.badRequest }, { status: 400 });
  }
  const { personA, personB, relation, tier, refresh, fresh } = body;
  const a: CompatPerson = personA;
  const b: CompatPerson = personB;

  let computed: ReturnType<typeof computeCompat>;
  try {
    computed = computeCompat(a, b, relation, tier);
  } catch (err) {
    return NextResponse.json({ error: SAJU_ERROR.calc, detail: String(err instanceof Error ? err.message : err).slice(0, 120) }, { status: 500 });
  }
  const { fpA, fpB, analysis, seenPattern, system, user: userMsg } = computed;
  const textA: 'self' | 'partner' = computed.textA === 'a' ? 'self' : 'partner';
  // 같은 두 사람·같은 관계는 해가 바뀌어도, 점수 기준이 바뀌어도 다시 무료 (예전 키로 본 것도 포함)
  const seen = refresh || fresh ? null : await findSeenCompat(supabase, user.id, computed.cacheKey, seenPattern, analysis.score);
  // 저장된 글이 먼저다 — 지시문 버전만 다른 내 저장분(점수가 같은 것)이 있으면 그 줄로 이어 간다
  const cacheKey = seen?.exact?.key ?? computed.cacheKey;

  // 두 단계 쓰기 — 궁합 풀이를 사지 않은 사람에게는 첫 편 본문 + 나머지 제목만 (paywall/two-stage.ts)
  const twoStage = isTwoStage('compat');
  const open = await readingOpenFor(user.id, 'compat', { ...a, minute: a.minute ?? 0 }, b);
  const labels = COMPAT_FEATURE.sections.map(x => x.label);
  const preview = twoStage && !open;
  // 유료 전환 전에 같은 상대와 본 궁합은 그 글을 바로 돌려준다 — 새로 쓰지 않는다 (reading 라우트와 같은 규칙)
  if (!open && !refresh && !fresh) {
    const legacy = await legacyReadingFor<CompatSection>(user.id, 'compat', { ...a, minute: a.minute ?? 0 }, cacheKey, b);
    if (legacy) {
      // 예전 저장분에는 글의 A 가 누구인지(textA)가 없다 — 화면이 없는 경우를 따로 그린다
      const response: CompatResponse = {
        cacheKey, cached: true, analysis, tier, sections: legacy.sections, readingId: legacy.id, legacy: true,
        credit: { via: 'seen', balance: -1, free: isSajuFree() },
      };
      return NextResponse.json(response);
    }
  }

  const save = (sections: CompatSection[]) => saveCompatReading({
    client: supabase, userId: user.id, self: a, fpSelf: fpA, partner: b, fpPartner: fpB, relation, cacheKey, sections, textA, score: analysis.score,
  });

  const result = await runPaidReading<CompatSection, ReadingCredit>({
    refresh, cacheKey,
    ...generationLock(supabase, cacheKey),
    cacheGet, cacheSet, cacheDel,
    loadSeen: async () => (seen?.exact ? { id: seen.exact.id, sections: seen.exact.sections as CompatSection[] } : null),
    // 궁합은 이미 본 풀이를 다시 저장하지 않는다 (상대 정보가 같은 행에 이미 있다)
    onSeen: async (sections) => { await cacheSet(cacheKey, JSON.stringify(sections)); },
    seenCredit: () => ({ via: 'seen', balance: -1, free: isSajuFree() }),
    charge: async () => {
      // 예전 키로 이미 본 두 사람 — 새 기준으로 다시 쓰지만 차감·하루 한도 없이
      if (seen?.earlier) return { ok: true, credit: { via: 'seen', balance: -1, free: isSajuFree() }, refundable: false };
      // 산 풀이는 하루 새 풀이 상한에 세지 않는다
      if (twoStage && open) return { ok: true, credit: { via: 'free', balance: -1, free: isSajuFree() }, refundable: false };
      const c = await chargeForReading({ supabase, userId: user.id, type: 'compat', cacheKey, refresh });
      if (!c.ok) return c;
      return { ok: true, credit: { via: c.via, balance: c.balance, free: isSajuFree() }, refundable: c.via === 'credit', settle: c.settle };
    },
    creditMessage: SAJU_ERROR.creditCompat,
    refund: () => refundCredit(user.id, cacheKey),
    reserveLLM: async () => {
      try { await reserveLLMCall(user.id, { paid: twoStage && open }); return 'ok'; }
      catch (err) { if (err instanceof MonthlyCapError) return 'cap'; throw err; }
    },
    releaseLLM: () => releaseLLMCall(user.id),
    callLLM: async () => (await callSajuLLM({
      label: `compat:${relation}${preview ? ':preview' : ''}`, system,
      user: userMsg + (preview ? previewSuffix('compat', labels) : ''),
      maxTokens: preview ? previewMaxTokens(COMPAT_MAX_TOKENS, labels.length, freeCount('compat', labels)) : COMPAT_MAX_TOKENS,
    })).text,
    parse: parseFittedSections(COMPAT_FEATURE.sections.map(s => s.label), `compat:${relation}`),
    save,
    rewardReferrer: () => { void maybeRewardReferrer(user.id); },
  });

  if (!result.ok) return NextResponse.json(result.body, { status: result.status });
  // 산 사람인데 맛보기만 쓰여 있으면 나머지를 이어 쓴다 — 풀이 라우트·초대 수락과 같은 함수 (paywall/continue.ts)
  let readingId = result.readingId;
  const cont = await continueIfOwned<CompatSection>({
    reading: 'compat', open, sections: result.sections, lock: generationLock(supabase, cacheKey),
    writeRest: async (secs) => {
      await reserveLLMCall(user.id, { paid: true });
      const todo = secs.filter(x => !x.body.trim()).map(x => x.label ?? '');
      const raw = (await callSajuLLM({ label: `compat:${relation}:rest`, system, user: userMsg + restSuffix(secs), maxTokens: COMPAT_MAX_TOKENS })).text;
      return mergeRest(secs, parseFittedSections(todo, `compat:${relation}:rest`)(raw));
    },
    persist: async (secs) => {
      await cacheSet(cacheKey, JSON.stringify(secs));
      readingId = (await save(secs)) ?? readingId;
    },
  });
  if (cont.state === 'failed') {
    if (cont.error instanceof MonthlyCapError) return NextResponse.json({ error: 'monthly_cap', message: '지금 풀이를 쓸 수 없어요. 결제는 그대로 남아 있으니 잠시 뒤 다시 열어 주세요.' }, { status: 503 });
    console.error(`[saju] 궁합 이어 쓰기 실패 ${cacheKey}: ${cont.error instanceof Error ? cont.error.message : cont.error}`);
    return NextResponse.json({ error: SAJU_ERROR.aiFailed, message: '나머지 풀이를 쓰다 멈췄어요. 결제는 그대로 남아 있으니 다시 열어 주세요.' }, { status: 502 });
  }
  const sections = cont.sections;

  const response: CompatResponse = {
    cacheKey, cached: result.cached, analysis, tier, textA,
    // 궁합은 '나'(A) 쪽 생일로 산 궁합 풀이가 연다. 유료 전환 전에 같은 상대와 본 궁합, 첫 초대 궁합은 열려 있다
    sections: veilSections('compat', sections, open),
    ...(readingId ? { readingId } : {}),
    credit: result.credit,
  };
  return NextResponse.json(response);
}
