/**
 * POST /api/saju/compat/invite/[token]/accept — B 가 로그인 후 수락.
 * 궁합 풀이 1회 생성(캐시 키 공유) → A·B 양쪽 saju_readings 저장 → 양쪽 +1 크레딧.
 * 초대 경유 궁합은 양쪽 모두 크레딧 소모 없음 (코멘트: "상대가 자기 정보 입력했을 때 무료로").
 * 로그인 없이 만든 열린 초대(inviter_id null)는 여러 명이 각자 수락할 수 있고, A 저장·크레딧 보상은 없다.
 */
import { NextRequest, NextResponse } from 'next/server';
import { veilSections } from '@/lib/saju/paywall/catalog';
import { inviteCompatWillOpen, readingOpenFor, recordInviteFree } from '@/lib/saju/paywall/entitle';
import { freeCount, isTwoStage, mergeRest, previewMaxTokens, previewSuffix, restSuffix } from '@/lib/saju/paywall/two-stage';
import { continueIfOwned } from '@/lib/saju/paywall/continue';
import { generationLock } from '@/lib/saju/generating';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { callSajuLLM } from '@/lib/saju/llm';
import { cacheGet, cacheSet, cacheDel } from '@/lib/saju/cache';
import { grantCredit } from '@/lib/saju/credits';
import { reserveLLMCall, releaseLLMCall, MonthlyCapError } from '@/lib/saju/spend';
import { loadInvite } from '@/lib/saju/invite-server';
import { computeCompat, saveCompatReading, PersonSchema, COMPAT_MAX_TOKENS, type CompatSectionLike } from '@/lib/saju/compat-server';
import { generateSections, parseFittedSections } from '@/lib/saju/pipeline';
import { COMPAT_FEATURE } from '@/lib/saju/features';
import type { CompatResponse } from '@/app/api/saju/compat/route';
import { SAJU_ERROR } from '@/lib/saju/error-copy';

const RequestSchema = z.object({ person: PersonSchema });

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> },
): Promise<NextResponse> {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: SAJU_ERROR.notReady }, { status: 503 });
  }
  const { token } = await params;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: SAJU_ERROR.login }, { status: 401 });

  const invite = await loadInvite(token);
  if (!invite) return NextResponse.json({ error: 'not found' }, { status: 404 });
  if (invite.expired) return NextResponse.json({ error: 'expired', message: SAJU_ERROR.inviteExpired }, { status: 410 });
  if (invite.inviter_id === user.id) return NextResponse.json({ error: 'self', message: SAJU_ERROR.inviteSelf }, { status: 400 });
  const open = invite.inviter_id === null;
  if (!open && invite.status === 'accepted' && invite.invitee_id !== user.id) {
    return NextResponse.json({ error: 'taken', message: SAJU_ERROR.inviteTaken }, { status: 409 });
  }

  let body: z.infer<typeof RequestSchema>;
  try { body = RequestSchema.parse(await req.json()); }
  catch { return NextResponse.json({ error: SAJU_ERROR.badRequest }, { status: 400 }); }
  const personB = body.person;

  let computed: ReturnType<typeof computeCompat>;
  try { computed = computeCompat(invite.person_a, personB, invite.relation); }
  catch (err) { return NextResponse.json({ error: SAJU_ERROR.calc, detail: String(err instanceof Error ? err.message : err).slice(0, 120) }, { status: 500 }); }
  const { fpA, fpB, analysis, cacheKey, system, user: userMsg } = computed;
  // 글의 A 가 누구인지 — 받는 사람(나)은 personB, 보낸 사람은 person_a
  const textAForInvitee: 'self' | 'partner' = computed.textA === 'b' ? 'self' : 'partner';
  const textAForInviter: 'self' | 'partner' = computed.textA === 'a' ? 'self' : 'partner';

  // 두 단계 쓰기 — 두 사람 중 한 명에게라도 전부 열릴 궁합이면(첫 초대 궁합·산 사람) 전체를 쓰고, 아니면 첫 편만.
  // 한쪽만 열리는 경우에도 전체를 쓴다: 저장분은 같은 글이고, 볼 때 사람마다 잠근다.
  const selfB = { ...personB, minute: personB.minute ?? 0 };
  const selfA = { ...invite.person_a, minute: invite.person_a.minute ?? 0 };
  const writeFull = !isTwoStage('compat')
    || await inviteCompatWillOpen(user.id, selfB, invite.person_a)
    || (!!invite.inviter_id && await inviteCompatWillOpen(invite.inviter_id, selfA, personB));
  const labels = COMPAT_FEATURE.sections.map(x => x.label);

  // 풀이 원문: 캐시 → LLM (pipeline 의 ③④ 와 같은 단계. 초대 경유는 크레딧을 쓰지 않아 되돌릴 것도 없다)
  const gen = await generateSections<CompatSectionLike>({
    cacheKey, useCache: true,
    cacheGet, cacheSet, cacheDel,
    reserveLLM: async () => {
      try { await reserveLLMCall(user.id); return 'ok'; }
      catch (err) { if (err instanceof MonthlyCapError) return 'cap'; throw err; }
    },
    releaseLLM: () => releaseLLMCall(user.id),
    callLLM: async () => (await callSajuLLM({
      label: `compat:invite:${invite.relation}${writeFull ? '' : ':preview'}`, system,
      user: userMsg + (writeFull ? '' : previewSuffix('compat', labels)),
      maxTokens: writeFull ? COMPAT_MAX_TOKENS : previewMaxTokens(COMPAT_MAX_TOKENS, labels.length, freeCount('compat', labels)),
    })).text,
    parse: parseFittedSections(COMPAT_FEATURE.sections.map(s => s.label), `compat:invite:${invite.relation}`),
  });
  if (!gen.ok) return NextResponse.json(gen.body, { status: gen.status });
  const { cached } = gen;
  // 캐시에 맛보기만 있던 궁합(보낸 사람이 먼저 같은 두 생일로 봤을 때)도, 전부 열릴 사람이 있으면 나머지를 이어 쓴다.
  // 예전에는 맛보기를 그대로 돌려줘서 "첫 초대 궁합은 전체 무료" 인데 잠겨 나왔고, 초대 화면에서 결제해도 안 열렸다 (2026-12-27 플랜 5 W2)
  const cont = await continueIfOwned<CompatSectionLike>({
    reading: 'compat', open: writeFull, sections: gen.sections, lock: generationLock(supabase, cacheKey),
    writeRest: async (secs) => {
      await reserveLLMCall(user.id, { paid: true });
      const todo = secs.filter(x => !x.body.trim()).map(x => x.label ?? '');
      const raw = (await callSajuLLM({ label: `compat:invite:${invite.relation}:rest`, system, user: userMsg + restSuffix(secs), maxTokens: COMPAT_MAX_TOKENS })).text;
      return mergeRest(secs, parseFittedSections(todo, `compat:invite:${invite.relation}:rest`)(raw));
    },
    persist: async (secs) => { await cacheSet(cacheKey, JSON.stringify(secs)); },
  });
  if (cont.state === 'failed') {
    if (cont.error instanceof MonthlyCapError) return NextResponse.json({ error: 'monthly_cap', message: '지금 풀이를 쓸 수 없어요. 잠시 뒤 다시 열어 주세요.' }, { status: 503 });
    console.error(`[saju] 초대 궁합 이어 쓰기 실패 ${cacheKey}: ${cont.error instanceof Error ? cont.error.message : cont.error}`);
    return NextResponse.json({ error: SAJU_ERROR.aiFailed, message: '나머지 풀이를 쓰다 멈췄어요. 다시 열어 주세요.' }, { status: 502 });
  }
  const sections = cont.sections;

  // 양쪽 저장 — B 는 세션 클라이언트, A 는 service 클라이언트 (RLS 상 남의 행)
  const svc = createServiceClient();
  const inviteeReadingId = await saveCompatReading({
    client: supabase, userId: user.id, self: personB, fpSelf: fpB, partner: invite.person_a, fpPartner: fpA,
    relation: invite.relation, cacheKey, sections, invite: token, textA: textAForInvitee, score: analysis.score,
  });
  if (invite.inviter_id) await saveCompatReading({
    client: svc, userId: invite.inviter_id, self: invite.person_a, fpSelf: fpA, partner: personB, fpPartner: fpB,
    relation: invite.relation, cacheKey, sections, invite: token, textA: textAForInviter, score: analysis.score,
  });
  // 초대 무료 1회를 주문으로 적어 둔다 — 풀이 줄을 지워도 무료가 되살아나지 않게 (받은 사람·보낸 사람 각자)
  await Promise.all([recordInviteFree(user.id), recordInviteFree(invite.inviter_id)]);

  // 최초 수락일 때만 보상·상태 갱신 (같은 B 가 다시 열면 그냥 결과)
  if (invite.inviter_id && invite.status === 'pending') {
    await svc.from('saju_invites').update({
      status: 'accepted', invitee_id: user.id, reading_id: inviteeReadingId, accepted_at: new Date().toISOString(),
    }).eq('token', token).eq('status', 'pending');
    await Promise.all([
      grantCredit(user.id, 1, 'invite_accept', token),
      grantCredit(invite.inviter_id, 1, 'invite_accept', token),
    ]);
  }

  const response: CompatResponse = {
    cacheKey, cached, analysis, tier: 'free', textA: textAForInvitee,
    // 계정마다 첫 초대 궁합 하나는 풀이 전체가 무료 (2026-12-24 사용자 결정). 그다음부터는 첫 편까지 — 위에서 저장한 뒤라 지금 이 궁합이 첫 번째인지 판정된다
    sections: veilSections('compat', sections, await readingOpenFor(user.id, 'compat', { ...personB, minute: personB.minute ?? 0 }, invite.person_a)),
    ...(inviteeReadingId ? { readingId: inviteeReadingId } : {}),
    credit: { via: 'invite', balance: -1 },
  };
  return NextResponse.json(response);
}
