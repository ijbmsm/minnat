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
import { readingOpenFor } from '@/lib/saju/paywall/entitle';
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
});

// ── 응답 타입 ──

export interface CompatSection {
  /** 고정 카테고리 라벨 (케미·속도·갈등…). 구버전 저장분에는 없을 수 있다. */
  label?: string;
  title: string;
  body:  string;
  /** 사지 않아 잠긴 편 — 본문 없이 라벨과 제목만 */
  locked?: boolean;
}

export interface CompatResponse {
  cacheKey:   string;
  cached:     boolean;
  sections:   CompatSection[];
  analysis:   CompatAnalysis;
  tier:       'free' | 'paid';
  readingId?: string;
  credit?:    ReadingCredit;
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
  const { personA, personB, relation, tier, refresh } = body;
  const a: CompatPerson = personA;
  const b: CompatPerson = personB;

  let computed: ReturnType<typeof computeCompat>;
  try {
    computed = computeCompat(a, b, relation, tier);
  } catch (err) {
    return NextResponse.json({ error: SAJU_ERROR.calc, detail: String(err instanceof Error ? err.message : err).slice(0, 120) }, { status: 500 });
  }
  const { fpA, fpB, analysis, cacheKey, seenPattern, system, user: userMsg } = computed;
  // 같은 두 사람·같은 관계는 해가 바뀌어도, 점수 기준이 바뀌어도 다시 무료 (예전 키로 본 것도 포함)
  const seen = refresh ? null : await findSeenCompat(supabase, user.id, cacheKey, seenPattern);

  const save = (sections: CompatSection[]) => saveCompatReading({
    client: supabase, userId: user.id, self: a, fpSelf: fpA, partner: b, fpPartner: fpB, relation, cacheKey, sections,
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
      const c = await chargeForReading({ supabase, userId: user.id, type: 'compat', cacheKey, refresh });
      if (!c.ok) return c;
      return { ok: true, credit: { via: c.via, balance: c.balance, free: isSajuFree() }, refundable: c.via === 'credit' };
    },
    creditMessage: SAJU_ERROR.creditCompat,
    refund: () => refundCredit(user.id, cacheKey),
    reserveLLM: async () => {
      try { await reserveLLMCall(user.id); return 'ok'; }
      catch (err) { if (err instanceof MonthlyCapError) return 'cap'; throw err; }
    },
    releaseLLM: () => releaseLLMCall(user.id),
    callLLM: async () => (await callSajuLLM({ label: `compat:${relation}`, system, user: userMsg, maxTokens: COMPAT_MAX_TOKENS })).text,
    parse: parseFittedSections(COMPAT_FEATURE.sections.map(s => s.label), `compat:${relation}`),
    save,
    rewardReferrer: () => { void maybeRewardReferrer(user.id); },
  });

  if (!result.ok) return NextResponse.json(result.body, { status: result.status });
  const response: CompatResponse = {
    cacheKey, cached: result.cached, analysis, tier,
    // 궁합은 '나'(A) 쪽 생일로 산 묶음이 연다. 유료 전환 전에 같은 상대와 본 궁합은 계속 열려 있다
    sections: veilSections('compat', result.sections, await readingOpenFor(user.id, 'compat', { ...a, minute: a.minute ?? 0 }, b)),
    ...(result.readingId ? { readingId: result.readingId } : {}),
    credit: result.credit,
  };
  return NextResponse.json(response);
}
