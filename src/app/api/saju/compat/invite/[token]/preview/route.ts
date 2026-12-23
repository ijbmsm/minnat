/**
 * POST /api/saju/compat/invite/[token]/preview — B 가 로그인 없이 보는 엔진 분석 (점수·요약).
 * A 의 chart 는 서버에만 있고 응답에는 분석 결과만 나간다. LLM 없음.
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { loadInvite } from '@/lib/saju/invite-server';
import { computeCompat, PersonSchema } from '@/lib/saju/compat-server';
import type { CompatAnalysis } from '@/lib/saju/compat';
import { memberFacts } from '@/lib/saju/group';
import { situationsOf, drinkRoleTitle, type Situation } from '@/lib/saju/situations';
import { SAJU_ERROR } from '@/lib/saju/error-copy';

const RequestSchema = z.object({ person: PersonSchema });

export interface InviteRole { nickname: string; label: string; line: string }
export interface InvitePreviewResponse {
  analysis: CompatAnalysis;
  /** 술자리·같이 일하면·같이 살면 — 규칙 엔진만 */
  situations: Situation[];
  /** 술자리 역할 — a 는 보낸 사람, b 는 받은 사람 */
  roles: { a: InviteRole; b: InviteRole };
}

function role(f: ReturnType<typeof memberFacts>): InviteRole {
  const t = drinkRoleTitle(f);
  return { nickname: t.nickname, label: t.label, line: t.line };
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> },
): Promise<NextResponse> {
  const { token } = await params;
  const invite = await loadInvite(token);
  if (!invite) return NextResponse.json({ error: 'not found' }, { status: 404 });
  if (invite.expired) return NextResponse.json({ error: 'expired' }, { status: 410 });

  let body: z.infer<typeof RequestSchema>;
  try { body = RequestSchema.parse(await req.json()); }
  catch { return NextResponse.json({ error: SAJU_ERROR.badRequest }, { status: 400 }); }

  try {
    const { analysis, chartA, chartB } = computeCompat(invite.person_a, body.person, invite.relation);
    const fa = memberFacts(chartA), fb = memberFacts(chartB);
    const res: InvitePreviewResponse = { analysis, situations: situationsOf(fa, fb), roles: { a: role(fa), b: role(fb) } };
    return NextResponse.json(res);
  } catch (err) {
    return NextResponse.json({ error: SAJU_ERROR.calc, detail: String(err instanceof Error ? err.message : err).slice(0, 120) }, { status: 500 });
  }
}
