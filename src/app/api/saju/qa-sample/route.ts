/**
 * 임시 QA 라우트 — 프리뷰 배포에서만, 토큰이 맞을 때만. 이 브랜치는 머지하지 않는다.
 */
import { NextRequest, NextResponse } from 'next/server';
import { calcSajuServer } from '@/lib/saju/server';
import { buildFactSheet } from '@/lib/saju/factsheet';
import { buildPrompt, TOKEN_BUDGET, type ReadingType } from '@/lib/saju/prompt';
import { callSajuLLM } from '@/lib/saju/llm';
import { parseSections } from '@/lib/saju/pipeline';

export const maxDuration = 300;

export async function GET(req: NextRequest): Promise<NextResponse> {
  const q = req.nextUrl.searchParams;
  if (process.env.VERCEL_ENV !== 'preview' || q.get('token') !== 'b5Vau3QkpcAU5mYx78UWhsHG') {
    return NextResponse.json({ error: 'not found' }, { status: 404 });
  }
  if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json({ error: 'no key' }, { status: 503 });
  const type = (q.get('type') ?? 'full') as ReadingType;
  const sex = q.get('sex') === 'female' ? 'female' : 'male';
  const h = q.get('h');
  const fp = calcSajuServer(Number(q.get('y')), Number(q.get('m')), Number(q.get('d')), h === null || h === '' ? null : Number(h), sex, 127, Number(q.get('min') ?? 0), 'midnight');
  const fs = buildFactSheet(fp, 'free', type, { concern: q.get('concern') ?? undefined });
  const { system, user } = buildPrompt(fs, { tier: 'free', type, sex });
  const t0 = Date.now();
  const { text, usage } = await callSajuLLM({ label: 'qa:' + type, system, user, maxTokens: Math.round(TOKEN_BUDGET[type].free * 1.45) });
  let sections: unknown = null;
  try { sections = parseSections(text); } catch (e) { sections = { parseError: String(e), raw: text }; }
  return NextResponse.json({ ms: Date.now() - t0, usage, sections });
}
