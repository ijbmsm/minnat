/**
 * POST /api/saju/wrapped — 생일 → 2027 카드 코드.
 * 로그인 없음. LLM 없음. 아무것도 저장하지 않는다 (생일은 계산에만 쓰고 버린다).
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit, createLimiter } from '@/lib/ratelimit';
import { ipHashFrom } from '@/lib/saju/credits';
import { PersonSchema } from '@/lib/saju/compat-server';
import { calcSajuServer } from '@/lib/saju/server';
import { analyzeChart } from '@/lib/saju/chart';
import { flowInputFromChart } from '@/lib/saju/flow';
import { wrappedCode, wrappedOf } from '@/lib/saju/wrapped';
import { SAJU_ERROR } from '@/lib/saju/error-copy';

const Body = z.object({ person: PersonSchema });
const limiter = createLimiter('saju-wrapped', 120, '1 d');

export interface WrappedResponse { code: string }

export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: z.infer<typeof Body>;
  try { body = Body.parse(await req.json()); }
  catch { return NextResponse.json({ error: SAJU_ERROR.badRequest }, { status: 400 }); }

  const ipHash = await ipHashFrom(req.headers);
  if (!(await checkRateLimit(limiter, ipHash ?? 'noip')).allowed) {
    return NextResponse.json({ error: '오늘은 여기까지예요. 내일 다시 열려요.' }, { status: 429 });
  }

  const p = body.person;
  let code: string;
  try {
    const fp = calcSajuServer(p.year, p.month, p.day, p.hour, p.sex, p.longitudeE, p.minute, p.dayBoundaryRule);
    code = wrappedCode(wrappedOf(flowInputFromChart(analyzeChart(fp), p.sex), fp.day.branch));
  } catch {
    return NextResponse.json({ error: '생일을 다시 확인해 주세요.' }, { status: 400 });
  }
  const res: WrappedResponse = { code };
  return NextResponse.json(res);
}
