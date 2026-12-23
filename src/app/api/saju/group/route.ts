/**
 * POST /api/saju/group — 단톡방 궁합 방 만들기 (만든 사람이 첫 멤버).
 * 로그인 없음. LLM 없음. 생년월일은 계산에만 쓰고 저장하지 않는다.
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createServiceClient } from '@/lib/supabase/service';
import { checkRateLimit, createLimiter } from '@/lib/ratelimit';
import { ipHashFrom } from '@/lib/saju/credits';
import { PersonSchema, newInviteToken } from '@/lib/saju/compat-server';
import { cleanName } from '@/lib/saju/chemi';
import { GROUP_TTL_DAYS } from '@/lib/saju/group';
import { computeMember, hashKey, insertMember, newMemberKey } from '@/lib/saju/group-server';
import { SAJU_ERROR } from '@/lib/saju/error-copy';

const Body = z.object({
  title: z.string().max(40).optional(),
  name: z.string().min(1).max(30),
  person: PersonSchema,
});

const createLimiterAnon = createLimiter('saju-group-create', 10, '1 d');

export interface GroupCreateResponse {
  token: string;
  path: string;
  memberId: string;
  memberKey: string;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: z.infer<typeof Body>;
  try { body = Body.parse(await req.json()); }
  catch { return NextResponse.json({ error: SAJU_ERROR.badRequest }, { status: 400 }); }
  if (!cleanName(body.name)) return NextResponse.json({ error: '이름을 적어 주세요.' }, { status: 400 });

  const ipHash = await ipHashFrom(req.headers);
  if (!(await checkRateLimit(createLimiterAnon, ipHash ?? 'noip')).allowed) {
    return NextResponse.json({ error: '방은 하루 10개까지 만들 수 있어요.' }, { status: 429 });
  }

  let row;
  try { row = computeMember(body.person, body.name); }
  catch { return NextResponse.json({ error: '생일을 다시 확인해 주세요.' }, { status: 400 }); }

  const svc = createServiceClient();
  // 보관 기간 — 끝난 지 하루 지난 방은 여기서 지운다 (멤버는 CASCADE). 실패해도 방 만들기는 계속
  await svc.from('saju_groups').delete().lt('expires_at', new Date(Date.now() - 86400 * 1000).toISOString());
  const token = newInviteToken();
  const expiresAt = new Date(Date.now() + GROUP_TTL_DAYS * 86400 * 1000).toISOString();
  const title = cleanName(body.title) || null;
  const { data: g, error } = await svc.from('saju_groups').insert({ token, title, expires_at: expiresAt }).select('id').single();
  if (error || !g) return NextResponse.json({ error: '방을 못 만들었어요. 다시 눌러 주세요.' }, { status: 500 });

  const memberKey = newMemberKey();
  const { data: m, error: mErr } = await insertMember(svc, { ...row, group_id: g.id, member_key: await hashKey(memberKey) });
  if (mErr || !m) {
    await svc.from('saju_groups').delete().eq('id', g.id);
    return NextResponse.json({ error: '방을 못 만들었어요. 다시 눌러 주세요.' }, { status: 500 });
  }

  const res: GroupCreateResponse = { token, path: `/saju/group/${token}`, memberId: m.id, memberKey };
  return NextResponse.json(res);
}
