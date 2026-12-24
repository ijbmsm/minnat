/**
 * POST /api/saju/compat/invite — 궁합 초대 링크 생성 (SAJU_PLAN_V2 P2-5)
 * A 가 자기 정보만 입력 → 토큰 → /saju/compat/i/[token]
 * 로그인 안 해도 만들 수 있다 (inviter_id = null, IP 기준 하루 한도). 이런 열린 초대는
 * 여러 친구가 각자 열어볼 수 있고, A 쪽에는 풀이가 저장되지 않는다.
 * 상대에게는 A 의 일주·오행·후킹 문장만 보이고 생년월일시는 절대 나가지 않는다.
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { checkRateLimit, createLimiter } from '@/lib/ratelimit';
import { ipHashFrom } from '@/lib/saju/credits';
import { calcSajuServer } from '@/lib/saju/server';
import { PersonSchema, RelationSchema, newInviteToken, type CompatPerson } from '@/lib/saju/compat-server';
import { buildInviteHook, type InviteHook } from '@/lib/saju/hooks';
import { DAY_MASTER_PROFILE } from '@/lib/saju/interpret';
import { BRANCH_DATA } from '@/lib/saju/constants';
import type { FourPillars } from '@/lib/saju/engine';
import type { CompatRelation } from '@/lib/saju/compat';
import { SAJU_ERROR } from '@/lib/saju/error-copy';

const RequestSchema = z.object({ person: PersonSchema, relation: RelationSchema });

export const INVITE_TTL_DAYS = 7;
const DAILY_INVITE_LIMIT = 10;
const anonInviteLimiter = createLimiter('saju-invite-anon', DAILY_INVITE_LIMIT, '1 d');

export interface InvitePersonStored extends CompatPerson {
  chart: FourPillars;
}

export interface InviteCreateResponse {
  token:     string;
  path:      string;
  expiresAt: string;
  relation:  CompatRelation;
  hook:      InviteHook;
  /** 로그인 없이 만든 열린 초대 (A 쪽엔 결과가 저장되지 않음) */
  open:      boolean;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  let body: z.infer<typeof RequestSchema>;
  try { body = RequestSchema.parse(await req.json()); }
  catch { return NextResponse.json({ error: SAJU_ERROR.badRequest }, { status: 400 }); }
  const { person, relation } = body;

  const svc = createServiceClient();

  // 하루 생성 한도 — 로그인: 계정 기준(KST 하루), 비로그인: IP 해시 기준(24시간)
  let overLimit = false;
  if (user) {
    const kst = new Date(Date.now() + 9 * 3600 * 1000);
    const dayStart = new Date(Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate()) - 9 * 3600 * 1000).toISOString();
    const { count } = await svc.from('saju_invites').select('id', { count: 'exact', head: true })
      .eq('inviter_id', user.id).gte('created_at', dayStart);
    overLimit = (count ?? 0) >= DAILY_INVITE_LIMIT;
  } else {
    const ipHash = await ipHashFrom(req.headers);
    overLimit = !(await checkRateLimit(anonInviteLimiter, ipHash ?? 'noip')).allowed;
  }
  if (overLimit) {
    return NextResponse.json({ error: SAJU_ERROR.inviteLimit(DAILY_INVITE_LIMIT) }, { status: 429 });
  }

  let chart: FourPillars;
  try {
    chart = calcSajuServer(person.year, person.month, person.day, person.hour, person.sex, person.longitudeE, person.minute, person.dayBoundaryRule);
  } catch (err) {
    return NextResponse.json({ error: SAJU_ERROR.calc, detail: String(err instanceof Error ? err.message : err).slice(0, 120) }, { status: 500 });
  }

  const stored: InvitePersonStored = { ...person, chart };
  const token = newInviteToken();
  const expiresAt = new Date(Date.now() + INVITE_TTL_DAYS * 86400 * 1000).toISOString();

  // 관계에 부부(spouse)가 들어간다 — supabase/063 (2026-12-25 운영 적용)
  const { error } = await svc.from('saju_invites').insert({
    token, inviter_id: user?.id ?? null, person_a: stored, relation, expires_at: expiresAt,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const hook = buildInviteHook({
    stem: chart.day.stem,
    branchHanja: BRANCH_DATA[chart.day.branch].hanja,
    sex: person.sex,
    keyword: DAY_MASTER_PROFILE[chart.day.stem].keyword[0],
  });

  const res: InviteCreateResponse = { token, path: `/saju/compat/i/${token}`, expiresAt, relation, hook, open: !user };
  return NextResponse.json(res);
}
