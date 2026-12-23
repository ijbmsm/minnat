/**
 * POST   /api/saju/group/[token] — 방에 들어가기 (이름 + 생일). 8명까지.
 * DELETE /api/saju/group/[token] — 내 자리 빼기 (들어올 때 받은 열쇠로만).
 * 로그인 없음. LLM 없음. 생년월일은 저장하지 않는다.
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createServiceClient } from '@/lib/supabase/service';
import { checkRateLimit, createLimiter } from '@/lib/ratelimit';
import { ipHashFrom } from '@/lib/saju/credits';
import { PersonSchema } from '@/lib/saju/compat-server';
import { cleanName } from '@/lib/saju/chemi';
import { GROUP_MAX } from '@/lib/saju/group';
import { computeMember, hashKey, insertMember, newMemberKey } from '@/lib/saju/group-server';
import { SAJU_ERROR } from '@/lib/saju/error-copy';

const JoinBody = z.object({ name: z.string().min(1).max(30), person: PersonSchema });
const LeaveBody = z.object({ memberId: z.string().uuid(), memberKey: z.string().min(16).max(64) });

const joinLimiter = createLimiter('saju-group-join', 40, '1 d');

export interface GroupJoinResponse { memberId: string; memberKey: string }

async function findGroup(token: string) {
  if (!/^[A-Za-z0-9]{8,32}$/.test(token)) return null;
  const { data } = await createServiceClient().from('saju_groups').select('id,expires_at').eq('token', token).maybeSingle();
  return data;
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }): Promise<NextResponse> {
  const { token } = await params;
  let body: z.infer<typeof JoinBody>;
  try { body = JoinBody.parse(await req.json()); }
  catch { return NextResponse.json({ error: SAJU_ERROR.badRequest }, { status: 400 }); }
  if (!cleanName(body.name)) return NextResponse.json({ error: '이름을 적어 주세요.' }, { status: 400 });

  const g = await findGroup(token);
  if (!g) return NextResponse.json({ error: '없는 방이에요.' }, { status: 404 });
  if (new Date(g.expires_at).getTime() < Date.now()) return NextResponse.json({ error: '끝난 방이에요.' }, { status: 410 });

  const ipHash = await ipHashFrom(req.headers);
  if (!(await checkRateLimit(joinLimiter, ipHash ?? 'noip')).allowed) {
    return NextResponse.json({ error: '오늘은 더 못 들어가요. 내일 다시 열려요.' }, { status: 429 });
  }

  const svc = createServiceClient();
  const { count } = await svc.from('saju_group_members').select('id', { count: 'exact', head: true }).eq('group_id', g.id);
  if ((count ?? 0) >= GROUP_MAX) return NextResponse.json({ error: `방이 꽉 찼어요 (${GROUP_MAX}명).` }, { status: 409 });

  let row;
  try { row = computeMember(body.person, body.name); }
  catch { return NextResponse.json({ error: '생일을 다시 확인해 주세요.' }, { status: 400 }); }

  const memberKey = newMemberKey();
  const { data: m, error } = await insertMember(svc, { ...row, group_id: g.id, member_key: await hashKey(memberKey) });
  if (error || !m) return NextResponse.json({ error: '못 들어갔어요. 다시 눌러 주세요.' }, { status: 500 });

  const res: GroupJoinResponse = { memberId: m.id, memberKey };
  return NextResponse.json(res);
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ token: string }> }): Promise<NextResponse> {
  const { token } = await params;
  let body: z.infer<typeof LeaveBody>;
  try { body = LeaveBody.parse(await req.json()); }
  catch { return NextResponse.json({ error: SAJU_ERROR.badRequest }, { status: 400 }); }
  const g = await findGroup(token);
  if (!g) return NextResponse.json({ error: '없는 방이에요.' }, { status: 404 });
  const svc = createServiceClient();
  const { data, error } = await svc.from('saju_group_members')
    .delete().eq('group_id', g.id).eq('id', body.memberId).eq('member_key', await hashKey(body.memberKey)).select('id');
  if (error) return NextResponse.json({ error: '다시 눌러 주세요.' }, { status: 500 });
  if (!data?.length) return NextResponse.json({ error: '내 자리만 뺄 수 있어요.' }, { status: 403 });
  // 마지막 사람이 나가면 방도 지운다 (빈 방을 30일 들고 있을 이유가 없다)
  const { count } = await svc.from('saju_group_members').select('id', { count: 'exact', head: true }).eq('group_id', g.id);
  if (count === 0) await svc.from('saju_groups').delete().eq('id', g.id);
  return NextResponse.json({ ok: true, closed: count === 0 });
}
